/*
 * File upload control.
 * Extracted from zidan-form.js.
 */
import { FIELD_MESSAGES, addClass, clamp, doc, el, fieldBool, fieldNumber, fieldOption, fillTemplate, global, iconNode, isThenable, pickList, toArray, warnInvalid } from '../core/shared.mjs';
import { FILE_VARIANTS, ZidanFieldBase } from '../core/fields.mjs';
import { register } from '../core/registry.mjs';

/* ---------------- file upload ---------------- */

  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(bytes < 10240 ? 1 : 0) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function fileExtension(name) {
    var match = /\.([a-z0-9]+)$/i.exec(String(name || ''));
    return match ? '.' + match[1].toLowerCase() : '';
  }

  function matchesAccept(file, accept) {
    if (!accept) return true;
    return String(accept).split(',').some(function (raw) {
      var token = raw.trim().toLowerCase();
      if (!token) return false;
      if (token.indexOf('.') === 0) return fileExtension(file.name) === token;
      if (token.indexOf('/*') !== -1) return String(file.type).toLowerCase().indexOf(token.split('/')[0] + '/') === 0;
      return String(file.type).toLowerCase() === token;
    });
  }

  function fileKey(file) {
    /* a downscaled upload keeps the key of the file it replaced, so its
       progress row and state stay attached to the original pick */
    if (file && file.__zidanKey) return file.__zidanKey;
    /* webkitRelativePath keeps two files from different dropped folders apart
       when name/size/lastModified/type happen to match */
    return [file.name, file.size, file.lastModified || 0, file.type || '', file.webkitRelativePath || ''].join('|');
  }

  function uploadErrorText(err, fallback) {
    if (err && typeof err === 'string') return err;
    if (err && err.message) return err.message;
    if (err && err.status) return 'Upload failed (HTTP ' + err.status + ').';
    return fallback || 'Upload failed.';
  }

  /* Resize an image File before upload: returns a Promise resolving to the
     original file when no work is needed (or when the browser cannot draw). */
  function downscaleImage(file, options) {
    return new Promise(function (resolve) {
      if (!file || typeof file.type !== 'string' || file.type.indexOf('image/') !== 0) return resolve(file);
      if (typeof document === 'undefined' || typeof Image === 'undefined' ||
        typeof URL === 'undefined' || !URL.createObjectURL) return resolve(file);
      var cfg = options && typeof options === 'object' ? options : {};
      var maxWidth = cfg.maxWidth > 0 ? cfg.maxWidth : 1920;
      var maxHeight = cfg.maxHeight > 0 ? cfg.maxHeight : 1920;
      var quality = cfg.quality === undefined || cfg.quality === null
        ? 0.85 : Math.max(0.1, Math.min(1, Number(cfg.quality) || 0.85));
      var maxBytes = cfg.maxBytes > 0 ? cfg.maxBytes : 0;
      var mime = cfg.mime || (file.type === 'image/png' ? 'image/png' : 'image/jpeg');
      if (maxBytes && file.size && file.size <= maxBytes) return resolve(file);
      var url = URL.createObjectURL(file);
      var done = function (result) {
        try { URL.revokeObjectURL(url); } catch (err) { /* already revoked */ }
        resolve(result);
      };
      var image = new Image();
      image.onload = function () {
        var width = image.naturalWidth || image.width;
        var height = image.naturalHeight || image.height;
        if (!width || !height) return done(file);
        var scale = Math.min(1, maxWidth / width, maxHeight / height);
        if (scale >= 1 && (!cfg.mime || file.type === mime)) return done(file);
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        var context = canvas.getContext ? canvas.getContext('2d') : null;
        if (!context || !canvas.toBlob) return done(file);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) {
          if (!blob) return done(file);
          if (file.size && blob.size >= file.size && !cfg.force) return done(file);
          var output;
          try {
            output = new File([blob], file.name, {
              type: blob.type || mime,
              lastModified: file.lastModified || Date.now()
            });
          } catch (err) {
            return done(file);
          }
          done(output);
        }, mime, quality);
      };
      image.onerror = function () { done(file); };
      image.src = url;
    });
  }

  function fileReadPath(source, path) {
    if (!path) return source;
    return String(path).split('.').reduce(function (node, key) {
      return node === null || node === undefined ? undefined : node[key];
    }, source);
  }

  function fileQueryString(params) {
    if (!params) return '';
    if (typeof params === 'string') return params.replace(/^[?&]/, '');
    if (typeof URLSearchParams !== 'undefined' && params instanceof URLSearchParams) return params.toString();
    var parts = [];
    Object.keys(params).forEach(function (key) {
      var value = params[key];
      if (value === undefined || value === null) return;
      if (Array.isArray(value)) {
        value.forEach(function (item) {
          if (item !== undefined && item !== null) parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(item));
        });
        return;
      }
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
    });
    return parts.join('&');
  }

  function fileWithQuery(url, params) {
    var query = fileQueryString(params);
    if (!query) return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + query;
  }

  function fileAppendData(data, key, value) {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) {
      value.forEach(function (item) { fileAppendData(data, key, item); });
      return;
    }
    data.append(key, value);
  }

  function fileErrorText(body, fallback) {
    if (body && typeof body === 'object') {
      var keys = ['message', 'error', 'detail', 'reason', 'title'];
      for (var i = 0; i < keys.length; i += 1) {
        var value = body[keys[i]];
        if (typeof value === 'string' && value) return value;
        if (value && typeof value.message === 'string' && value.message) return value.message;
      }
    }
    if (typeof body === 'string' && body.trim() && body.length < 240) return body.trim();
    return fallback;
  }

  function ZidanFileUpload(target, options) {
    if (!(this instanceof ZidanFileUpload)) return new ZidanFileUpload(target, options);
    if (!/^file$/i.test(target.type)) {
      throw new Error('ZidanFileUpload: expected an <input type="file">.');
    }
    ZidanFieldBase.call(this, target, options, 'file');
    var self = this;
    var input = target;
    var opts = this.opts;

    var variant = pickList(
      fieldOption(input, opts, 'fileVariant', 'file-variant',
        fieldOption(input, opts, 'variant', 'variant', 'dropzone')),
      FILE_VARIANTS, 'dropzone');

    var originalParent = input.parentNode;
    var root = this._scope('file');
    root.setAttribute('data-zs-file-variant', variant);
    originalParent.insertBefore(root, input);

    var drop = el('label', 'zs-file-drop zs-file-drop--' + variant);
    drop.setAttribute('for', this.id);

    var avatar = el('span', 'zs-file-avatar', { hidden: true });
    var avatarImg = doc.createElement('img');
    avatarImg.alt = '';
    avatar.appendChild(avatarImg);

    var icon = el('span', 'zs-file-icon', { 'aria-hidden': 'true' });
    var iconSpec = fieldOption(input, opts, 'uploadIcon', 'upload-icon',
      fieldOption(input, opts, 'icon', 'icon', 'upload'));
    var glyph = iconNode(iconSpec, 'zs-file-icon-svg');
    if (glyph) icon.appendChild(glyph);

    var fallbackTitle = opts.title || input.getAttribute('data-zidan-title') ||
      (variant === 'avatar' ? 'Upload an image' : (variant === 'gallery' ? 'Add images' : 'Choose a file'));
    var title = el('span', 'zs-file-drop-title', null, fallbackTitle);
    var hint = el('span', 'zs-file-drop-hint', null,
      opts.dropHint || input.getAttribute('data-zidan-drop-hint') ||
      (input.multiple ? 'or drop files here — multiple allowed' : 'or drop it here'));
    drop.appendChild(avatar);
    drop.appendChild(icon);
    drop.appendChild(title);
    drop.appendChild(hint);
    drop.appendChild(input);
    root.appendChild(drop);

    var list = el('ul', 'zs-file-list');
    root.appendChild(list);

    var footer = el('div', 'zs-file-meta-row');
    var status = el('span', 'zs-file-status', { 'role': 'status', 'aria-live': 'polite' });
    var clearBtn = el('button', 'zs-file-clear', { type: 'button' });
    clearBtn.textContent = opts.clearLabel || 'Clear all';
    clearBtn.hidden = true;
    footer.appendChild(status);
    footer.appendChild(clearBtn);
    root.appendChild(footer);

    var acceptHint = opts.accept || input.accept;
    if (acceptHint) hint.textContent = hint.textContent + ' · ' + acceptHint;

    this.variant = variant;
    this.drop = drop;
    this.list = list;
    this.status = status;
    this.clearBtn = clearBtn;
    this.titleEl = title;
    this.hintEl = hint;
    this._fallbackTitle = fallbackTitle;
    this.avatarEl = avatar;
    this.avatarImg = avatarImg;

    this.uploadHandler = typeof opts.upload === 'function' ? opts.upload :
      (typeof opts.uploadHandler === 'function' ? opts.uploadHandler : null);
    this.uploadUrl = fieldOption(input, opts, 'uploadUrl', 'upload-url', '');
    this.uploadField = fieldOption(input, opts, 'uploadField', 'upload-field', 'file');
    this.uploadMethod = fieldOption(input, opts, 'uploadMethod', 'upload-method', 'POST');
    this.uploadParams = fieldOption(input, opts, 'uploadParams', 'upload-params', null);
    this.uploadResponsePath = fieldOption(input, opts, 'uploadResponsePath', 'upload-response-path', '');
    this.uploadErrorPath = fieldOption(input, opts, 'uploadErrorPath', 'upload-error-path', '');
    this.uploadTimeout = Math.max(0, fieldNumber(input, opts, 'uploadTimeout', 'upload-timeout', 0));
    this.uploadRetries = Math.max(0, parseInt(fieldOption(input, opts, 'uploadRetries', 'upload-retries', 0), 10) || 0);
    this.uploadRetryDelay = Math.max(0, fieldNumber(input, opts, 'uploadRetryDelay', 'upload-retry-delay', 700));
    this.uploadConcurrency = Math.max(0, parseInt(fieldOption(input, opts, 'uploadConcurrency', 'upload-concurrency', 0), 10) || 0);
    this.withCredentials = fieldBool(input, opts, 'withCredentials', 'with-credentials',
      fieldBool(input, opts, 'uploadWithCredentials', 'upload-with-credentials', false));
    this.uploadHeaders = opts.uploadHeaders || opts.headers || null;
    this.simulateUpload = fieldBool(input, opts, 'simulateUpload', 'simulate-upload', false);
    this.simulateDuration = Math.max(120, fieldNumber(input, opts, 'simulateDuration', 'simulate-duration', 900));
    this.autoUpload = fieldBool(input, opts, 'autoUpload', 'auto-upload', true);
    this.allowPaste = fieldBool(input, opts, 'allowPaste', 'allow-paste', false);
    this.showClear = fieldBool(input, opts, 'showClear', 'show-clear', true);
    this.showRemove = fieldBool(input, opts, 'showRemove', 'show-remove', true);
    this.showCancel = fieldBool(input, opts, 'showCancel', 'show-cancel', true);
    this.showRetry = fieldBool(input, opts, 'showRetry', 'show-retry', true);
    this.showStatus = fieldBool(input, opts, 'showStatus', 'show-status', true);
    if (this.showStatus === false) status.hidden = true;
    if (this.showClear === false) clearBtn.hidden = true;
    var downscaleValue = opts.downscale !== undefined
      ? opts.downscale
      : fieldOption(input, opts, 'downscale', 'downscale', null);
    var downscaleConfig = null;
    if (downscaleValue === true || downscaleValue === '' || downscaleValue === 'true' || downscaleValue === 'on') {
      downscaleConfig = {};
    } else if (downscaleValue && typeof downscaleValue === 'object') {
      downscaleConfig = downscaleValue;
    } else if (typeof downscaleValue === 'string' && downscaleValue !== 'false' && downscaleValue !== 'off') {
      try { downscaleConfig = JSON.parse(downscaleValue); } catch (err) { downscaleConfig = {}; }
    }
    if (downscaleConfig) {
      this.downscale = {
        maxWidth: fieldNumber(input, opts, 'downscaleMaxWidth', 'downscale-max-width',
          downscaleConfig.maxWidth > 0 ? downscaleConfig.maxWidth : 1920),
        maxHeight: fieldNumber(input, opts, 'downscaleMaxHeight', 'downscale-max-height',
          downscaleConfig.maxHeight > 0 ? downscaleConfig.maxHeight : 1920),
        quality: fieldNumber(input, opts, 'downscaleQuality', 'downscale-quality',
          downscaleConfig.quality > 0 ? downscaleConfig.quality : 0.85),
        maxBytes: fieldNumber(input, opts, 'downscaleMaxBytes', 'downscale-max-bytes',
          downscaleConfig.maxBytes > 0 ? downscaleConfig.maxBytes : 0),
        mime: fieldOption(input, opts, 'downscaleMime', 'downscale-mime', downscaleConfig.mime || ''),
        force: fieldBool(input, opts, 'downscaleForce', 'downscale-force', !!downscaleConfig.force)
      };
    } else {
      this.downscale = null;
    }
    root.setAttribute('data-zs-downscale', this.downscale ? 'true' : 'false');
    this.showFileMeta = fieldBool(input, opts, 'showFileMeta', 'show-file-meta', true);
    this.showPreview = fieldBool(input, opts, 'showPreview', 'preview', true);
    this.hasUploader = !!(this.uploadHandler || this.uploadUrl || this.simulateUpload);
    root.setAttribute('data-zs-upload', this.hasUploader ? 'true' : 'false');

    this._uploads = Object.create(null);
    this._active = Object.create(null);
    this._queue = [];
    this._retryTimers = Object.create(null);
    this._waiters = [];
    this._pendingStarts = 0;
    this._uploadEpoch = 0;
    this._batch = 0;
    this._urls = [];
    this._renderQueued = false;
    this.fileError = '';
    this._restoreInput = function () {
      var parent = root.parentNode || originalParent;
      parent.insertBefore(input, root.parentNode ? root : null);
      input.classList.remove('zs-native-input', 'zs-file-input');
    };

    addClass(input, 'zs-native-input');
    addClass(input, 'zs-file-input');

    this.on(input, 'change', function () {
      var ok = self._validate();
      self._render();
      self.emit('change', { files: self.getFiles() });
      self.call('onChange', { files: self.getFiles(), instance: self });
      if (ok && self.autoUpload && self.hasUploader) self.uploadAll();
    });

    var dragDepth = 0;
    ['dragenter', 'dragover'].forEach(function (type) {
      self.on(drop, type, function (event) {
        event.preventDefault();
        if (type === 'dragenter') dragDepth += 1;
        drop.classList.add('zs-file-drop--over');
      });
    });
    self.on(drop, 'dragleave', function () {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) drop.classList.remove('zs-file-drop--over');
    });
    self.on(drop, 'drop', function (event) {
      event.preventDefault();
      dragDepth = 0;
      drop.classList.remove('zs-file-drop--over');
      if (!event.dataTransfer || !event.dataTransfer.files || !event.dataTransfer.files.length) return;
      var incoming = Array.prototype.slice.call(event.dataTransfer.files);
      if (!input.multiple) incoming = incoming.slice(0, 1);
      self.addFiles(incoming);
    });

    if (self.allowPaste) {
      drop.setAttribute('tabindex', '0');
      self.on(drop, 'paste', function (event) {
        var data = event.clipboardData || global.clipboardData;
        if (!data || !data.files || !data.files.length) return;
        event.preventDefault();
        var incoming = Array.prototype.slice.call(data.files);
        if (!input.multiple) incoming = incoming.slice(0, 1);
        self.addFiles(incoming);
      });
    }

    self.on(clearBtn, 'click', function () { self.clear(); });

    /* Delegated once: the list is rebuilt on every upload progress tick, so
       per-item listeners would grow without bound. */
    self.on(list, 'click', function (event) {
      var button = event.target && event.target.closest ? event.target.closest('button') : null;
      if (!button || !list.contains(button)) return;
      var item = button.closest('.zs-file-item');
      var index = item ? parseInt(item.getAttribute('data-zs-file-index'), 10) : -1;
      var file = index >= 0 ? self.getFiles()[index] : null;
      if (!file) return;
      event.preventDefault();
      event.stopPropagation();
      if (button.classList.contains('zs-file-cancel')) self.cancelUpload(file);
      else if (button.classList.contains('zs-file-retry')) self.retryUpload(file);
      else if (button.classList.contains('zs-file-remove')) self.removeFile(file);
    });

    this._bindValidity();
    this.on(this.formEl, 'reset', function () {
      global.setTimeout(function () {
        if (self.destroyed) return;
        self.cancelAll();
        self._uploads = Object.create(null);
        self.fileError = '';
        if (input.setCustomValidity) input.setCustomValidity('');
        self._render();
      }, 0);
    });

    input.__zidanField = this;
    this.setFramework(this.framework);
    this._render();
    this.emit('init', {});
    register(this);
  }

  ZidanFileUpload.prototype = Object.create(ZidanFieldBase.prototype);
  ZidanFileUpload.prototype.constructor = ZidanFileUpload;

  ZidanFileUpload.prototype._adapterButton = function (button, tone) {
    if (!button || this.framework !== 'bootstrap') return button;
    button.classList.add('btn', 'btn-sm', 'zs-bootstrap-btn');
    button.classList.add('btn-outline-' + (tone || 'secondary'));
    return button;
  };

  ZidanFileUpload.prototype.setFramework = function (name) {
    ZidanFieldBase.prototype.setFramework.call(this, name);
    if (!this.drop) return this;
    var bootstrap = this.framework === 'bootstrap';
    this.root.classList.toggle('zs-file--bootstrap', bootstrap);
    this.drop.classList.toggle('form-control', bootstrap);
    this.drop.classList.toggle('zs-bootstrap-drop', bootstrap);
    this.clearBtn.classList.toggle('btn', bootstrap);
    this.clearBtn.classList.toggle('btn-sm', bootstrap);
    this.clearBtn.classList.toggle('btn-outline-secondary', bootstrap);
    this.clearBtn.classList.toggle('zs-bootstrap-btn', bootstrap);
    return this;
  };

  ZidanFileUpload.prototype.getFiles = function () {
    return this.el.files ? Array.prototype.slice.call(this.el.files) : [];
  };

  ZidanFileUpload.prototype.getUploadState = function () {
    var self = this;
    return this.getFiles().map(function (file) {
      var state = self._stateFor(file, false) || { status: 'idle', progress: 0, error: '', result: null, attempts: 0 };
      return {
        file: file,
        name: file.name,
        size: file.size,
        status: state.status,
        progress: state.progress,
        error: state.error,
        result: state.result,
        attempts: state.attempts || 0
      };
    });
  };

  ZidanFileUpload.prototype._fileIndex = function (target) {
    var files = this.getFiles();
    if (typeof target === 'number') return target;
    if (typeof target === 'string') {
      for (var i = 0; i < files.length; i += 1) {
        if (files[i].name === target) return i;
      }
      return -1;
    }
    return files.indexOf(target);
  };

  ZidanFileUpload.prototype.getFileState = function (target) {
    var index = this._fileIndex(target);
    if (index < 0) return null;
    return this.getUploadState()[index] || null;
  };

  ZidanFileUpload.prototype._stateFor = function (file, create) {
    var key = fileKey(file);
    var state = this._uploads[key];
    if (!state && create) {
      state = this._uploads[key] = {
        status: 'idle', progress: 0, error: '', result: null, attempts: 0
      };
    }
    return state;
  };

  ZidanFileUpload.prototype._setFiles = function (files) {
    try {
      var Ctor = typeof DataTransfer !== 'undefined' ? DataTransfer : global.DataTransfer;
      if (!Ctor) return false;
      var dt = new Ctor();
      files.forEach(function (file) { dt.items.add(file); });
      this.el.files = dt.files;
      return true;
    } catch (err) {
      return false;
    }
  };

  /* keeps native input.files authoritative; `source: 'user'` mirrors a pick/drop */
  ZidanFileUpload.prototype._applyFiles = function (files, fromDrop) {
    if (!this._setFiles(files)) {
      this.emit('error', { error: new Error('This browser cannot assign files programmatically.'), action: 'setFiles' });
      return this;
    }
    if (fromDrop) {
      try { this.el.dispatchEvent(new Event('change', { bubbles: true })); } catch (err) { /* old browsers */ }
    } else {
      this._validate();
      this._render();
    }
    return this;
  };

  ZidanFileUpload.prototype.addFiles = function (files) {
    var incoming = files && files.length !== undefined ? Array.prototype.slice.call(files) : toArray(files);
    if (!incoming.length) return this;
    var current = this.el.multiple ? this.getFiles() : [];
    var seen = Object.create(null);
    var next = current.concat(incoming).filter(function (file) {
      var key = fileKey(file);
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
    if (!this.el.multiple) next = next.slice(0, 1);
    if (!this._setFiles(next)) {
      this.emit('error', { error: new Error('This browser cannot assign files programmatically.'), action: 'addFiles' });
      return this;
    }
    try { this.el.dispatchEvent(new Event('change', { bubbles: true })); } catch (err) { /* old browsers */ }
    return this;
  };

  ZidanFileUpload.prototype.replaceFiles = function (files) {
    return this._applyFiles(files && files.length !== undefined ? Array.prototype.slice.call(files) : toArray(files), true);
  };

  ZidanFileUpload.prototype.removeFile = function (target) {
    var files = this.getFiles();
    var index = this._fileIndex(target);
    if (index === -1 || !files[index]) return this;
    var file = files[index];
    this.cancelUpload(file);
    delete this._uploads[fileKey(file)];
    var next = files.slice();
    next.splice(index, 1);
    this._setFiles(next);
    this._validate();
    this._render();
    this.emit('change', { files: next });
    this.emit('remove', { file: file, index: index });
    this.call('onChange', { files: next, instance: this });
    this.call('onRemove', { file: file, index: index, instance: this });
    this._flushWaiters();
    return this;
  };

  ZidanFileUpload.prototype.removeFiles = function (targets) {
    var list = targets && targets.length !== undefined ? Array.prototype.slice.call(targets) : [targets];
    var files = this.getFiles();
    var self = this;
    var indexes = list.map(function (target) {
      return self._fileIndex(target);
    }).filter(function (index, position, all) {
      return index >= 0 && index < files.length && all.indexOf(index) === position;
    }).sort(function (a, b) { return b - a; });
    indexes.forEach(function (index) { self.removeFile(index); });
    return this;
  };

  ZidanFileUpload.prototype.clear = function () {
    var waiters = this._waiters;
    this._uploadEpoch += 1;
    this._pendingStarts = 0;
    this._batch = 0;
    this._waiters = [];
    this.cancelAll();
    this._uploads = Object.create(null);
    this.fileError = '';
    if (!this._setFiles([])) this.el.value = '';
    if (this.el.setCustomValidity) this.el.setCustomValidity('');
    this._validate();
    this._render();
    this.emit('change', { files: [] });
    this.emit('clear', {});
    this.call('onChange', { files: [], instance: this });
    this._flushWaiters();
    // a clear ends the current upload session: settle anyone waiting for it
    // instead of leaving their whenUploaded() promise pending forever
    if (waiters.length) {
      var states = this.getUploadState();
      waiters.forEach(function (resolve) { resolve(states); });
    }
    return this;
  };

  ZidanFileUpload.prototype._limits = function () {
    var input = this.el;
    var opts = this.opts;
    var maxFiles = parseInt(opts.maxFiles || input.getAttribute('data-zidan-max-files'), 10);
    var minFiles = parseInt(opts.minFiles || input.getAttribute('data-zidan-min-files'), 10);
    var maxSize = parseInt(opts.maxSize || input.getAttribute('data-zidan-max-size'), 10);
    var maxTotalSize = parseInt(opts.maxTotalSize || input.getAttribute('data-zidan-max-total-size'), 10);
    if (!(maxSize > 0)) {
      var sizeMb = opts.maxSizeMB;
      if (sizeMb === undefined || sizeMb === null || sizeMb === '') sizeMb = input.getAttribute('data-zidan-max-size-mb');
      if (sizeMb !== null && sizeMb !== undefined && sizeMb !== '') {
        var sizeMbValue = parseFloat(sizeMb);
        if (sizeMbValue > 0) maxSize = Math.round(sizeMbValue * 1024 * 1024);
      }
    }
    if (!(maxTotalSize > 0)) {
      var totalMb = opts.maxTotalSizeMB;
      if (totalMb === undefined || totalMb === null || totalMb === '') totalMb = input.getAttribute('data-zidan-max-total-size-mb');
      if (totalMb !== null && totalMb !== undefined && totalMb !== '') {
        var totalMbValue = parseFloat(totalMb);
        if (totalMbValue > 0) maxTotalSize = Math.round(totalMbValue * 1024 * 1024);
      }
    }
    return {
      minFiles: minFiles > 0 ? minFiles : 0,
      maxFiles: maxFiles > 0 ? maxFiles : 0,
      maxSize: maxSize > 0 ? maxSize : 0,
      maxTotalSize: maxTotalSize > 0 ? maxTotalSize : 0,
      accept: opts.accept || input.accept || ''
    };
  };

  ZidanFileUpload.prototype._setCustomValidity = function (message) {
    if (this.el && this.el.setCustomValidity) this.el.setCustomValidity(message || '');
  };

  ZidanFileUpload.prototype._customError = function () {
    if (this.fileError) return this.fileError;
    if (typeof this.opts.validate === 'function') {
      var result = this.opts.validate(this.getFiles(), this, this._asyncContext());
      if (result === false) return this.opts.messages.generic;
      if (typeof result === 'string' && result) return result;
      if (isThenable(result)) return result;
    }
    return '';
  };

  ZidanFileUpload.prototype._validate = function () {
    var input = this.el;
    var messages = this.opts.messages;
    var limits = this._limits();
    var files = this.getFiles();
    var error = '';

    if (limits.maxFiles && files.length > limits.maxFiles) {
      error = fillTemplate(messages.fileCount, { max: limits.maxFiles });
      files = files.slice(0, limits.maxFiles);
      this._setFiles(files);
    }
    if (!error && limits.minFiles && files.length && files.length < limits.minFiles) {
      error = fillTemplate(messages.fileMin, { min: limits.minFiles });
    }
    if (!error && limits.maxTotalSize) {
      var totalSize = files.reduce(function (sum, file) { return sum + file.size; }, 0);
      if (totalSize > limits.maxTotalSize) {
        error = fillTemplate(messages.fileTotalSize, { limit: formatBytes(limits.maxTotalSize) });
      }
    }
    if (!error && limits.maxSize) {
      for (var i = 0; i < files.length; i += 1) {
        if (files[i].size > limits.maxSize) {
          error = fillTemplate(messages.fileSize, {
            name: files[i].name,
            size: formatBytes(files[i].size),
            limit: formatBytes(limits.maxSize)
          });
          break;
        }
      }
    }
    if (!error && limits.accept) {
      for (var j = 0; j < files.length; j += 1) {
        if (!matchesAccept(files[j], limits.accept)) {
          error = fillTemplate(messages.fileType, { name: files[j].name, accept: limits.accept });
          break;
        }
      }
    }

    this.fileError = error;
    if (input.setCustomValidity) {
      input.setCustomValidity(this.pending ? (messages.pending || FIELD_MESSAGES.pending) : (error || ''));
    }
    var shown = error || this._nativeError();
    if (shown) this.setError(shown);
    else if (this.errorMessage) this.setError(null);
    this.root.classList.toggle('zs-field--filled', files.length > 0);
    this.drop.classList.toggle('zs-file-drop--invalid', !!shown);
    this._renderStatus();
    return !shown;
  };

  ZidanFileUpload.prototype._sync = function () {
    this._render();
  };

  ZidanFileUpload.prototype._queueRender = function () {
    var self = this;
    if (this._renderQueued || this.destroyed) return;
    this._renderQueued = true;
    var run = function () {
      self._renderQueued = false;
      if (!self.destroyed) self._render();
    };
    if (global.requestAnimationFrame) global.requestAnimationFrame(run);
    else global.setTimeout(run, 32);
  };

  ZidanFileUpload.prototype._renderStatus = function () {
    var files = this.getFiles();
    var states = this.getUploadState();
    var total = files.reduce(function (sum, file) { return sum + file.size; }, 0);
    var uploading = states.filter(function (state) { return state.status === 'uploading'; });
    var failed = states.filter(function (state) { return state.status === 'error'; });
    var done = states.filter(function (state) { return state.status === 'done'; });
    var text = '';

    if (this.fileError) {
      text = this.fileError;
    } else if (files.length) {
      text = files.length + (files.length === 1 ? ' file selected' : ' files selected') + ' · ' + formatBytes(total);
      if (uploading.length) {
        var percent = Math.round(uploading.reduce(function (sum, state) { return sum + state.progress; }, 0) / uploading.length);
        text += ' · Uploading ' + percent + '%';
      } else if (failed.length) {
        text += ' · ' + failed.length + ' failed';
      } else if (done.length === files.length && this.hasUploader) {
        text += ' · Uploaded';
      }
    }

    if (typeof this.opts.statusFormat === 'function') {
      try {
        var custom = this.opts.statusFormat({
          files: files,
          states: states,
          total: total,
          uploading: uploading.length,
          failed: failed.length,
          done: done.length,
          error: this.fileError,
          field: this
        });
        if (custom !== undefined && custom !== null) text = String(custom);
      } catch (err) {
        this.emit('error', { error: err, callback: 'statusFormat' });
      }
    }

    this.status.textContent = text;
    this.status.classList.toggle('zs-file-status--error', !!this.fileError);
    this.status.classList.toggle('zs-file-status--success', !this.fileError && files.length > 0 && done.length === files.length && this.hasUploader);
  };

  ZidanFileUpload.prototype._render = function () {
    var self = this;
    var files = this.getFiles();
    var opts = this.opts;
    // detach first, then revoke a tick later: revoking a blob that a live
    // <img> still points at (or that is mid-decode) makes the browser raise a
    // failed-resource error
    this.list.textContent = '';
    this._revokeLater(this._urls);
    this._urls = [];
    this.list.hidden = files.length === 0;
    this.clearBtn.hidden = files.length === 0 || !this.showClear;
    this.root.classList.toggle('zs-field--filled', files.length > 0);
    this.drop.classList.toggle('zs-file-drop--has-files', files.length > 0);

    var previewFile = this.showPreview ? files.filter(function (file) { return /^image\//.test(file.type); })[0] : null;
    var previewUrl = previewFile && typeof URL !== 'undefined' && URL.createObjectURL
      ? URL.createObjectURL(previewFile) : '';
    if (previewUrl) {
      this._urls.push(previewUrl);
      this.avatarImg.src = previewUrl;
      this.avatarEl.hidden = false;
      this.drop.classList.add('zs-file-drop--has-preview');
      this.titleEl.textContent = opts.replaceTitle || 'Change image';
    } else {
      this.avatarImg.removeAttribute('src');
      this.avatarEl.hidden = true;
      this.drop.classList.remove('zs-file-drop--has-preview');
      this.titleEl.textContent = this._fallbackTitle;
    }

    files.forEach(function (file, index) {
      var state = self._stateFor(file, false) || { status: 'idle', progress: 0, error: '', result: null, attempts: 0 };
      var item = el('li', 'zs-file-item');
      item.setAttribute('data-zs-upload-state', state.status);
      item.setAttribute('data-zs-file-index', String(index));

      var thumb = el('span', 'zs-file-thumb');
      var url = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : '';
      if (/^image\//.test(file.type) && url) {
        self._urls.push(url);
        var img = doc.createElement('img');
        img.src = url;
        img.alt = '';
        thumb.appendChild(img);
      } else {
        thumb.textContent = (fileExtension(file.name) || 'file').replace('.', '').slice(0, 4).toUpperCase();
      }

      var meta = el('span', 'zs-file-info');
      var name = el('span', 'zs-file-name', null, file.name);
      meta.appendChild(name);
      if (self.showFileMeta) {
        var sizeText = formatBytes(file.size) + (file.type ? ' · ' + file.type : '');
        meta.appendChild(el('span', 'zs-file-size', null, sizeText));
      }

      if (self.hasUploader) {
        var stateLine = el('span', 'zs-file-upload-state');
        if (state.status === 'uploading') {
          stateLine.textContent = fillTemplate(opts.progressTemplate || 'Uploading {percent}%', { percent: state.progress });
          var bar = el('span', 'zs-file-progress');
          bar.setAttribute('role', 'progressbar');
          bar.setAttribute('aria-valuemin', '0');
          bar.setAttribute('aria-valuemax', '100');
          bar.setAttribute('aria-valuenow', String(state.progress));
          bar.setAttribute('aria-label', 'Upload progress for ' + file.name);
          var fill = el('span', 'zs-file-progress-bar');
          fill.style.width = state.progress + '%';
          bar.appendChild(fill);
          stateLine.appendChild(bar);
        } else if (state.status === 'done') {
          stateLine.textContent = opts.uploadedLabel || 'Uploaded';
        } else if (state.status === 'error') {
          stateLine.textContent = (opts.failedLabel || 'Upload failed') + (state.error ? ' — ' + state.error : '');
        } else if (state.status === 'canceled') {
          stateLine.textContent = opts.canceledLabel || 'Upload canceled';
        } else if (state.status === 'queued') {
          stateLine.textContent = opts.queuedLabel || 'Queued';
        } else if (state.status === 'retrying') {
          stateLine.textContent = fillTemplate(opts.retryingLabel || 'Retrying attempt {attempt}…', { attempt: state.attempts });
        }
        if (stateLine.textContent) meta.appendChild(stateLine);
      }

      var actions = el('span', 'zs-file-actions');
      if (self.showCancel && (state.status === 'uploading' || state.status === 'queued' || state.status === 'retrying')) {
        var cancel = el('button', 'zs-file-cancel', { type: 'button', 'aria-label': 'Cancel upload of ' + file.name });
        cancel.textContent = opts.cancelLabel || 'Cancel';
        self._adapterButton(cancel, 'danger');
        actions.appendChild(cancel);
      } else if (self.showRetry && (state.status === 'error' || state.status === 'canceled')) {
        var retry = el('button', 'zs-file-retry', { type: 'button', 'aria-label': 'Retry upload of ' + file.name });
        retry.textContent = opts.retryLabel || 'Retry';
        self._adapterButton(retry, 'primary');
        actions.appendChild(retry);
      }

      if (self.showRemove) {
        var remove = el('button', 'zs-file-remove', { type: 'button', 'aria-label': 'Remove ' + file.name });
        remove.textContent = '\u00d7';
        self._adapterButton(remove, 'secondary');
        actions.appendChild(remove);
      }

      item.appendChild(thumb);
      item.appendChild(meta);
      item.appendChild(actions);
      self.list.appendChild(item);

      if (typeof opts.renderFile === 'function') {
        try {
          opts.renderFile(item, {
            file: file,
            index: index,
            state: state,
            field: self
          });
        } catch (err) {
          self.emit('error', { error: err, callback: 'renderFile' });
        }
      }
    });

    this._renderStatus();
  };

  ZidanFileUpload.prototype.setVariant = function (name) {
    var next = String(name || '').toLowerCase();
    if (FILE_VARIANTS.indexOf(next) === -1) {
      warnInvalid('file variant', name, FILE_VARIANTS);
      return this;
    }
    if (next === this.variant) return this;
    this.variant = next;
    FILE_VARIANTS.forEach(function (variant) { this.drop.classList.remove('zs-file-drop--' + variant); }, this);
    this.drop.classList.add('zs-file-drop--' + next);
    this.root.setAttribute('data-zs-file-variant', next);
    this._render();
    return this;
  };

  ZidanFileUpload.prototype.setUploader = function (source) {
    if (typeof source === 'function') {
      this.uploadHandler = source;
      this.uploadUrl = '';
    } else {
      this.uploadHandler = null;
      this.uploadUrl = source ? String(source) : '';
    }
    this.hasUploader = !!(this.uploadHandler || this.uploadUrl || this.simulateUpload);
    this.root.setAttribute('data-zs-upload', this.hasUploader ? 'true' : 'false');
    this._render();
    return this;
  };

  ZidanFileUpload.prototype._formData = function (file) {
    var data = new FormData();
    data.append(this.uploadField, file, file.name);
    var extra = typeof this.opts.uploadData === 'function' ? this.opts.uploadData(file, this) : this.opts.uploadData;
    if (extra && typeof extra === 'object') {
      Object.keys(extra).forEach(function (key) {
        fileAppendData(data, key, extra[key]);
      });
    }
    return data;
  };

  ZidanFileUpload.prototype.setUploadUrl = function (url) {
    this.uploadHandler = null;
    this.uploadUrl = url ? String(url) : '';
    this.hasUploader = !!(this.uploadHandler || this.uploadUrl || this.simulateUpload);
    this.root.setAttribute('data-zs-upload', this.hasUploader ? 'true' : 'false');
    this._render();
    return this;
  };

  ZidanFileUpload.prototype.setUploadOptions = function (options) {
    var opts = options || {};
    if ('upload' in opts) this.uploadHandler = typeof opts.upload === 'function' ? opts.upload : null;
    if ('uploadHandler' in opts) this.uploadHandler = typeof opts.uploadHandler === 'function' ? opts.uploadHandler : null;
    if ('uploadUrl' in opts) {
      this.uploadUrl = typeof opts.uploadUrl === 'function'
        ? opts.uploadUrl
        : (opts.uploadUrl ? String(opts.uploadUrl) : '');
    }
    if ('uploadField' in opts && opts.uploadField) this.uploadField = String(opts.uploadField);
    if ('uploadMethod' in opts && opts.uploadMethod) this.uploadMethod = opts.uploadMethod;
    if ('uploadParams' in opts) this.uploadParams = opts.uploadParams;
    if ('uploadData' in opts) this.opts.uploadData = opts.uploadData;
    if ('uploadHeaders' in opts) this.uploadHeaders = opts.uploadHeaders;
    if ('headers' in opts) this.uploadHeaders = opts.headers;
    if ('withCredentials' in opts) this.withCredentials = !!opts.withCredentials;
    if ('uploadWithCredentials' in opts) this.withCredentials = !!opts.uploadWithCredentials;
    if ('uploadResponsePath' in opts) this.uploadResponsePath = opts.uploadResponsePath || '';
    if ('uploadErrorPath' in opts) this.uploadErrorPath = opts.uploadErrorPath || '';
    if ('uploadTimeout' in opts) this.uploadTimeout = Math.max(0, Number(opts.uploadTimeout) || 0);
    if ('uploadRetries' in opts) this.uploadRetries = Math.max(0, parseInt(opts.uploadRetries, 10) || 0);
    if ('uploadRetryDelay' in opts) this.uploadRetryDelay = Math.max(0, Number(opts.uploadRetryDelay) || 0);
    if ('uploadConcurrency' in opts) this.uploadConcurrency = Math.max(0, parseInt(opts.uploadConcurrency, 10) || 0);
    this.hasUploader = !!(this.uploadHandler || this.uploadUrl || this.simulateUpload);
    this.root.setAttribute('data-zs-upload', this.hasUploader ? 'true' : 'false');
    this._render();
    return this;
  };

  ZidanFileUpload.prototype.uploadAll = function () {
    var self = this;
    if (!this.hasUploader) return this;
    if (!this._validate()) return this;
    var check = this.validate();
    var epoch = this._uploadEpoch;
    var release = function () {
      self._batch = Math.max(0, self._batch - 1);
      self._drainQueue();
      self._flushWaiters();
    };
    var run = function (valid) {
      try {
        if (valid && !self.destroyed && epoch === self._uploadEpoch) {
          self.getFiles().forEach(function (file) { self.uploadFile(file); });
        }
      } finally {
        release();
      }
      return valid;
    };
    if (isThenable(check)) {
      this._batch += 1;
      return check.then(run, function (err) {
        release();
        throw err;
      });
    }
    if (!check) return this;
    this._batch += 1;
    try {
      run(true);
    } finally {
      /* run() releases on its own; only release when it never ran */
      if (this._batch > 0) release();
    }
    return this;
  };

  ZidanFileUpload.prototype._isBusy = function () {
    return this._batch > 0 || this._pendingStarts > 0 || this._queue.length > 0 ||
      Object.keys(this._active).length > 0 || Object.keys(this._retryTimers).length > 0;
  };

  ZidanFileUpload.prototype.isUploading = function () { return this._isBusy(); };

  ZidanFileUpload.prototype.whenUploaded = function () {
    var self = this;
    if (!this._isBusy()) return Promise.resolve(this.getUploadState());
    return new Promise(function (resolve) { self._waiters.push(resolve); });
  };

  ZidanFileUpload.prototype._flushWaiters = function () {
    if (this._cancelingAll || !this._waiters.length || this._isBusy()) return;
    var waiters = this._waiters;
    this._waiters = [];
    var states = this.getUploadState();
    waiters.forEach(function (resolve) { resolve(states); });
  };

  ZidanFileUpload.prototype._drainQueue = function () {
    if (this.destroyed) return this;
    var limit = this.uploadConcurrency;
    while (this._queue.length && (!limit || Object.keys(this._active).length < limit)) {
      var file = this._queue.shift();
      var state = this._stateFor(file, false);
      if (!state || state.status !== 'queued') continue;
      this._startUpload(file);
    }
    this._flushWaiters();
    return this;
  };

  ZidanFileUpload.prototype._enqueueUpload = function (file) {
    var state = this._stateFor(file, true);
    if (state.status === 'uploading' || state.status === 'queued' ||
        state.status === 'done' || state.status === 'retrying') return this;
    if (this.uploadConcurrency > 0 && Object.keys(this._active).length >= this.uploadConcurrency) {
      state.status = 'queued';
      state.progress = 0;
      state.error = '';
      this._queue.push(file);
      this._queueRender();
      this.emit('upload-queued', { file: file, name: file.name, size: file.size, position: this._queue.length });
      this.call('onUploadQueued', { file: file, name: file.name, size: file.size, position: this._queue.length, instance: this });
      this._flushWaiters();
      return this;
    }
    return this._startUpload(file);
  };

  ZidanFileUpload.prototype.uploadFile = function (file) {
    var self = this;
    var key = fileKey(file);
    var epoch = this._uploadEpoch;
    if (this.downscale && file && file.type && file.type.indexOf('image/') === 0 && !file.__zidanKey) {
      this._pendingStarts += 1;
      var ready = function (output) {
        self._pendingStarts = Math.max(0, self._pendingStarts - 1);
        if (self.destroyed || epoch !== self._uploadEpoch) {
          self._flushWaiters();
          return;
        }
        var stillSelected = self.getFiles().some(function (item) { return item === file || fileKey(item) === key; });
        if (!stillSelected) {
          self._flushWaiters();
          return;
        }
        if (!output) output = file;
        try {
          Object.defineProperty(output, '__zidanKey', { value: key, configurable: true });
        } catch (err) {
          output.__zidanKey = key;
        }
        self._enqueueUpload(output);
      };
      downscaleImage(file, this.downscale).then(ready, function () { ready(file); });
      return this;
    }
    return this._enqueueUpload(file);
  };

  ZidanFileUpload.prototype._startUpload = function (file) {
    var self = this;
    var key = fileKey(file);
    var state = this._stateFor(file, true);
    if (state.status === 'uploading' || state.status === 'done') return this;

    state.status = 'uploading';
    state.progress = 0;
    state.error = '';
    state.result = null;
    state.attempts = (state.attempts || 0) + 1;
    this._queueRender();
    this.emit('upload-start', {
      file: file, name: file.name, size: file.size, attempt: state.attempts
    });
    this.call('onUploadStart', {
      file: file, name: file.name, size: file.size, attempt: state.attempts, instance: this
    });

    if (this.uploadHandler) {
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      this._active[key] = {
        type: 'handler',
        abort: function () { if (controller) controller.abort(); }
      };
      var formData;
      try {
        formData = this._formData(file);
      } catch (err) {
        this._fail(file, err);
        return this;
      }
      var context = {
        file: file,
        field: this,
        formData: formData,
        signal: controller ? controller.signal : null,
        onProgress: function (percent) { self._setProgress(file, percent); },
        complete: function (value) { self._finish(file, value); },
        fail: function (err) { self._fail(file, err); }
      };
      var result;
      try {
        result = this.uploadHandler(file, context);
      } catch (err) {
        this._fail(file, err);
        return this;
      }
      if (result && typeof result.then === 'function') {
        result.then(function (value) {
          self._finish(file, value);
        }, function (err) {
          if (err && (err.name === 'AbortError' || err.aborted)) self._canceledUpload(file);
          else self._fail(file, err);
        });
      } else if (result !== undefined) {
        this._finish(file, result);
      }
      // returning nothing means the handler will call context.complete/fail
      return this;
    }

    if (this.uploadUrl) {
      var xhr;
      try {
        xhr = new global.XMLHttpRequest();
        var url = typeof this.uploadUrl === 'function' ? this.uploadUrl(file, this) : this.uploadUrl;
        var method = typeof this.uploadMethod === 'function' ? this.uploadMethod(file, this) : this.uploadMethod;
        var params = typeof this.uploadParams === 'function' ? this.uploadParams(file, this) : this.uploadParams;
        url = fileWithQuery(String(url || ''), params);
        xhr.open(String(method || 'POST').toUpperCase(), url, true);
      } catch (err) {
        this._fail(file, err);
        return this;
      }
      this._active[key] = {
        type: 'xhr',
        abort: function () { try { xhr.abort(); } catch (err) { /* already done */ } }
      };
      if (this.withCredentials) xhr.withCredentials = true;
      if (this.uploadTimeout) xhr.timeout = this.uploadTimeout;
      try {
        var headers = typeof this.uploadHeaders === 'function' ? this.uploadHeaders(file, this) : this.uploadHeaders;
        if (headers && typeof headers === 'object') {
          Object.keys(headers).forEach(function (name) {
            var value = headers[name];
            if (Array.isArray(value)) value = value.join(', ');
            if (value !== undefined && value !== null) xhr.setRequestHeader(name, value);
          });
        }
      } catch (err) {
        this._fail(file, err);
        return this;
      }
      if (xhr.upload) {
        xhr.upload.onprogress = function (event) {
          if (!event.lengthComputable) return;
          self._setProgress(file, Math.min(99, Math.round((event.loaded / event.total) * 100)));
        };
      }
      xhr.onload = function () {
        var body = xhr.responseText;
        try { body = JSON.parse(body); } catch (err) { /* plain text response */ }
        if (xhr.status >= 200 && xhr.status < 300) {
          self._finish(file, self.uploadResponsePath ? fileReadPath(body, self.uploadResponsePath) : body);
          return;
        }
        var detail = self.uploadErrorPath ? fileReadPath(body, self.uploadErrorPath) : body;
        self._fail(file, {
          status: xhr.status,
          body: body,
          message: fileErrorText(detail, 'Upload failed (HTTP ' + xhr.status + ').'),
          retryable: xhr.status === 0 || xhr.status === 408 || xhr.status === 429 || xhr.status >= 500
        });
      };
      xhr.onerror = function () {
        self._fail(file, { message: 'Network error while uploading.', retryable: true });
      };
      xhr.ontimeout = function () {
        self._fail(file, {
          message: 'Upload timed out after ' + Math.round(self.uploadTimeout / 1000) + 's.',
          timeout: true,
          retryable: true
        });
      };
      xhr.onabort = function () { self._canceledUpload(file); };
      try {
        xhr.send(this._formData(file));
      } catch (err) {
        this._fail(file, err);
      }
      return this;
    }

    if (this.simulateUpload) {
      var started = Date.now();
      var timer = null;
      var tick = function () {
        if (!self._uploads[key] || state.status !== 'uploading') return;
        var percent = Math.min(99, Math.round(((Date.now() - started) / self.simulateDuration) * 100));
        self._setProgress(file, percent);
        if (percent >= 99) {
          delete self._active[key];
          self._finish(file, { simulated: true });
        } else {
          timer = global.setTimeout(tick, 40);
        }
      };
      this._active[key] = { type: 'simulation', abort: function () { if (timer) global.clearTimeout(timer); } };
      timer = global.setTimeout(tick, 40);
      return this;
    }

    delete this._active[key];
    state.status = 'idle';
    this._queueRender();
    this._drainQueue();
    return this;
  };

  ZidanFileUpload.prototype._setProgress = function (file, percent) {
    var state = this._stateFor(file, false);
    if (!state || state.status !== 'uploading') return;
    var value = clamp(Math.round(Number(percent) || 0), 0, 99);
    if (value === state.progress) return;
    state.progress = value;
    this._queueRender();
    this.emit('upload-progress', { file: file, progress: value, name: file.name });
    this.call('onUploadProgress', { file: file, progress: value, name: file.name, instance: this });
  };

  ZidanFileUpload.prototype._finish = function (file, result) {
    var state = this._stateFor(file, false);
    if (!state || state.status !== 'uploading') return;
    delete this._active[fileKey(file)];
    state.status = 'done';
    state.progress = 100;
    state.result = result === undefined ? null : result;
    this._queueRender();
    this.emit('upload-success', { file: file, name: file.name, result: state.result, attempts: state.attempts || 1 });
    this.call('onUploadSuccess', { file: file, name: file.name, result: state.result, attempts: state.attempts || 1, instance: this });
    this.call('onUpload', { file: file, name: file.name, result: state.result, attempts: state.attempts || 1, instance: this });
    this._drainQueue();
    this._flushWaiters();
  };

  ZidanFileUpload.prototype._scheduleRetry = function (file, err, message) {
    var state = this._stateFor(file, false);
    if (!state || !err || err.retryable !== true) return false;
    if (!this.uploadRetries || state.attempts > this.uploadRetries) return false;
    var self = this;
    var key = fileKey(file);
    var delay = this.uploadRetryDelay;
    delete this._active[key];
    state.status = 'retrying';
    state.error = message;
    this._queueRender();
    this.emit('upload-retry', {
      file: file, name: file.name, attempt: state.attempts,
      nextAttempt: state.attempts + 1, delay: delay, error: err, message: message
    });
    this.call('onUploadRetry', {
      file: file, name: file.name, attempt: state.attempts,
      nextAttempt: state.attempts + 1, delay: delay, error: err, message: message, instance: this
    });
    this._retryTimers[key] = global.setTimeout(function () {
      delete self._retryTimers[key];
      if (self.destroyed) return;
      var current = self._stateFor(file, false);
      if (!current || current.status !== 'retrying') return;
      current.status = 'idle';
      self._enqueueUpload(file);
      self._flushWaiters();
    }, delay);
    this._drainQueue();
    return true;
  };

  ZidanFileUpload.prototype._fail = function (file, err) {
    var state = this._stateFor(file, false);
    if (!state || state.status !== 'uploading') return;
    delete this._active[fileKey(file)];
    state.error = uploadErrorText(err, this.opts.messages.upload || 'Upload failed.');
    if (this._scheduleRetry(file, err, state.error)) return;
    state.status = 'error';
    this._queueRender();
    this.emit('upload-error', { file: file, name: file.name, error: err, message: state.error, attempts: state.attempts || 1 });
    this.call('onUploadError', { file: file, name: file.name, error: err, message: state.error, attempts: state.attempts || 1, instance: this });
    this._drainQueue();
    this._flushWaiters();
  };

  ZidanFileUpload.prototype._canceledUpload = function (file) {
    var state = this._stateFor(file, false);
    if (!state || (state.status !== 'uploading' && state.status !== 'retrying')) return;
    delete this._active[fileKey(file)];
    state.status = 'canceled';
    state.progress = 0;
    state.error = '';
    this._queueRender();
    this.emit('upload-cancel', { file: file, name: file.name });
    this.call('onUploadCancel', { file: file, name: file.name, instance: this });
    this._drainQueue();
    this._flushWaiters();
  };

  ZidanFileUpload.prototype.cancelUpload = function (file) {
    var key = fileKey(file);
    var state = this._stateFor(file, false);
    if (!state) return this;

    if (state.status === 'queued') {
      var index = this._queue.indexOf(file);
      if (index !== -1) this._queue.splice(index, 1);
      state.status = 'canceled';
      state.progress = 0;
      state.error = '';
      this._queueRender();
      this.emit('upload-cancel', { file: file, name: file.name });
      this.call('onUploadCancel', { file: file, name: file.name, instance: this });
      this._flushWaiters();
      return this;
    }

    if (state.status === 'retrying') {
      if (this._retryTimers[key]) global.clearTimeout(this._retryTimers[key]);
      delete this._retryTimers[key];
      state.status = 'canceled';
      state.progress = 0;
      state.error = '';
      this._queueRender();
      this.emit('upload-cancel', { file: file, name: file.name });
      this.call('onUploadCancel', { file: file, name: file.name, instance: this });
      this._drainQueue();
      this._flushWaiters();
      return this;
    }

    var active = this._active[key];
    if (active) {
      try { active.abort(); } catch (err) { /* already stopped */ }
      delete this._active[key];
      /* an abort settles through the transport's own handler; only finish the
         state here when that handler never ran (e.g. a custom uploader) */
      if (state.status === 'uploading') this._canceledUpload(file);
      this._drainQueue();
      this._flushWaiters();
      return this;
    }
    this._canceledUpload(file);
    return this;
  };

  ZidanFileUpload.prototype.cancelAll = function () {
    var self = this;
    this._cancelingAll = true;
    var files = this.getFiles();
    var queued = this._queue.slice();
    this._queue = [];
    Object.keys(this._retryTimers).forEach(function (key) {
      global.clearTimeout(self._retryTimers[key]);
      delete self._retryTimers[key];
    });
    Object.keys(this._active).forEach(function (key) {
      try { self._active[key].abort(); } catch (err) { /* already stopped */ }
      delete self._active[key];
    });
    var keys = Object.keys(this._uploads);
    keys.forEach(function (key) {
      var state = self._uploads[key];
      if (!state || (state.status !== 'uploading' && state.status !== 'retrying')) return;
      var file = files.filter(function (item) { return fileKey(item) === key; })[0];
      if (!file) return;
      state.status = 'canceled';
      state.progress = 0;
      state.error = '';
      self.emit('upload-cancel', { file: file, name: file.name });
      self.call('onUploadCancel', { file: file, name: file.name, instance: self });
    });
    queued.forEach(function (file) {
      var state = self._stateFor(file, false);
      if (state && state.status === 'queued') {
        state.status = 'canceled';
        self.emit('upload-cancel', { file: file, name: file.name });
        self.call('onUploadCancel', { file: file, name: file.name, instance: self });
      }
    });
    this._cancelingAll = false;
    this._queueRender();
    this._flushWaiters();
    return this;
  };

  ZidanFileUpload.prototype.retryAll = function () {
    var self = this;
    this.getUploadState().forEach(function (entry) {
      if (entry.status === 'error' || entry.status === 'canceled') self.retryUpload(entry.file);
    });
    return this;
  };

  ZidanFileUpload.prototype.retryUpload = function (file) {
    var state = this._stateFor(file, false);
    if (!state) return this;
    var key = fileKey(file);
    if (this._retryTimers[key]) {
      global.clearTimeout(this._retryTimers[key]);
      delete this._retryTimers[key];
    }
    state.status = 'idle';
    state.progress = 0;
    state.error = '';
    state.attempts = 0;
    return this.uploadFile(file);
  };

  ZidanFileUpload.prototype._revokeLater = function (urls) {
    if (!urls || !urls.length) return;
    global.setTimeout(function () {
      urls.forEach(function (url) {
        try { URL.revokeObjectURL(url); } catch (err) { /* already gone */ }
      });
    }, 800);
  };

  ZidanFileUpload.prototype._teardown = function () {
    this.cancelAll();
    this._uploadEpoch += 1;
    this._pendingStarts = 0;
    this._batch = 0;
    this._waiters = [];
    this._uploads = Object.create(null);
    this._revokeLater(this._urls);
    this._urls = [];
    if (this._restoreInput) this._restoreInput();
  };

export { ZidanFileUpload, downscaleImage };
