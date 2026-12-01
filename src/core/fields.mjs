/*
 * Shared opt-in field base and field-level constants.
 * Extracted from zidan-form.js.
 */
import {
  doc, global, el, uid, isElement, isThenable, isRtl, hasNativeValidityError,
  validityMessage, warnInvalid, EVENT_PREFIX, FIELD_LAYOUTS, FIELD_MESSAGES,
  FRAMEWORKS, THEMES, resolveScope, resolveThemeName, trackAutoTheme,
  untrackAutoTheme
} from './shared.mjs';
import { unregister } from './registry.mjs';

/* ================================================================== *
   * Part 2 — opt-in form fields
   *
   * The real control always stays in the DOM (1×1px, never display:none),
   * so FormData, form.reset(), constraint validation and jQuery Validation's
   * ":hidden" ignore all keep working. Wrappers only mirror its state.
   * ================================================================== */

  var VALIDATION_STATES = ['valid', 'invalid'];
  var CHECKBOX_VARIANTS = ['default', 'switch', 'card', 'button', 'minimal'];
  var SWITCH_STYLES = ['ios', 'material', 'square', 'labeled', 'icon'];
  var RADIO_VARIANTS = ['stacked', 'inline', 'card', 'button', 'tile'];
  var FILE_VARIANTS = ['dropzone', 'button', 'avatar', 'gallery', 'compact'];
  var RANGE_VARIANTS = ['default', 'gradient', 'stepped', 'minimal'];
  var RANGE_BUBBLE_MODES = ['always', 'active', 'never'];
  var RANGE_BUBBLE_POSITIONS = ['top', 'bottom'];

  function textWithout(rootNode, skip) {
    var out = '';
    Array.prototype.slice.call(rootNode.childNodes).forEach(function (node) {
      if (node === skip || node.nodeType !== 3) return;
      out += node.nodeValue;
    });
    return out.replace(/\s+/g, ' ').trim();
  }

  function moveTextInto(label, target) {
    Array.prototype.slice.call(label.childNodes).forEach(function (node) {
      if (node.nodeType === 3 && node.nodeValue.trim()) target.appendChild(node);
    });
    return target;
  }

  /* ---------------- shared base ---------------- */

  function ZidanFieldBase(target, options, kind) {
    if (!doc) throw new Error('ZidanForm requires a DOM environment.');
    if (!isElement(target)) throw new Error('ZidanForm: target element not found.');
    this.el = target;
    this.kind = kind;
    this.opts = options || {};
    this.opts.messages = Object.assign({}, FIELD_MESSAGES, this.opts.messages || {});
    this.id = target.id || (target.id = uid('zf'));
    this.root = null;
    this.touched = false;
    this.validation = null;
    this.errorMessage = null;
    this.errorEl = null;
    this.pending = false;
    this._asyncToken = 0;
    this._asyncController = null;
    this.destroyed = false;
    this._listeners = [];
    this._cleanups = [];
    this._describedByBefore = [];
    this.formEl = target.form || (target.closest ? target.closest('form') : null);
    var scope = resolveScope(target, this.opts);
    this.theme = scope.theme;
    this.framework = scope.framework;
    this.layout = this.opts.layout || scope.layout;
  }

  ZidanFieldBase.prototype.on = function (node, type, handler, config) {
    if (!node || !node.addEventListener) return this;
    node.addEventListener(type, handler, config);
    this._listeners.push([node, type, handler, config]);
    return this;
  };

  ZidanFieldBase.prototype.emit = function (name, detail) {
    if (!this.root) return this;
    var payload = detail || {};
    payload.instance = this;
    payload.kind = this.kind;
    try {
      this.root.dispatchEvent(new CustomEvent(EVENT_PREFIX + name, { detail: payload, bubbles: true }));
    } catch (err) { /* CustomEvent unsupported: events are optional */ }
    return this;
  };

  ZidanFieldBase.prototype.call = function (name, payload) {
    var fn = this.opts[name];
    if (typeof fn !== 'function') return undefined;
    try { return fn(payload); } catch (err) {
      this.emit('error', { error: err, message: (err && err.message) || String(err), callback: name });
    }
    return undefined;
  };

  ZidanFieldBase.prototype._scope = function (kind) {
    var root = el('div', 'zs-field');
    root.id = this.id + '-field';
    root.setAttribute('data-zs-kind', kind);
    root.classList.add('zs-field--' + kind);
    if (isRtl(this.el)) root.setAttribute('dir', 'rtl');
    this._applyScope(root);
    this.root = root;
    return root;
  };

  ZidanFieldBase.prototype._applyScope = function (root) {
    root.setAttribute('data-zs-theme', resolveThemeName(this.theme));
    if (this.theme === 'auto') trackAutoTheme(root);
    root.setAttribute('data-zs-framework', this.framework);
    if (this.layout) root.setAttribute('data-zs-layout', this.layout);
    return root;
  };

  ZidanFieldBase.prototype.setTheme = function (name) {
    var next = name === undefined || name === null ? '' : String(name).toLowerCase();
    if (!next) return this;
    if (THEMES.indexOf(next) === -1) {
      warnInvalid('theme', name, THEMES);
      return this;
    }
    this.theme = next;
    if (this.root) {
      if (this.theme === 'auto') trackAutoTheme(this.root);
      else {
        untrackAutoTheme(this.root);
        this.root.setAttribute('data-zs-theme', this.theme);
      }
    }
    return this;
  };

  ZidanFieldBase.prototype.setFramework = function (name) {
    var next = name === undefined || name === null ? '' : String(name).toLowerCase();
    if (!next) return this;
    if (FRAMEWORKS.indexOf(next) === -1) {
      warnInvalid('framework', name, FRAMEWORKS);
      return this;
    }
    this.framework = next;
    if (this.root) this.root.setAttribute('data-zs-framework', this.framework);
    return this;
  };

  ZidanFieldBase.prototype.setLayout = function (name) {
    var next = name === undefined || name === null ? '' : String(name).toLowerCase();
    if (!next) return this;
    if (FIELD_LAYOUTS.indexOf(next) === -1) {
      warnInvalid('layout', name, FIELD_LAYOUTS);
      return this;
    }
    this.layout = next;
    if (this.root) this.root.setAttribute('data-zs-layout', this.layout);
    return this;
  };

  ZidanFieldBase.prototype.validationTargets = function () {
    return [this.el];
  };

  /* field-specific cross-field / format checks; subclasses override */
  ZidanFieldBase.prototype._customError = function () {
    return '';
  };

  ZidanFieldBase.prototype._messageFor = function (input) {
    var message = validityMessage(input, this.opts.messages);
    if (message) return message;
    if (input && input.validationMessage) return input.validationMessage;
    return this.opts.messages.generic || FIELD_MESSAGES.generic;
  };

  ZidanFieldBase.prototype._nativeError = function () {
    var targets = this.validationTargets();
    for (var i = 0; i < targets.length; i += 1) {
      var input = targets[i];
      if (hasNativeValidityError(input)) return this._messageFor(input);
    }
    return '';
  };

  /* subclasses forward this context to async validators so they can abort */
  ZidanFieldBase.prototype._asyncSignal = function () {
    return this._asyncController ? this._asyncController.signal : undefined;
  };

  ZidanFieldBase.prototype._asyncContext = function () {
    return { signal: this._asyncSignal(), field: this, instance: this };
  };

  /* text inputs override this to block form submission while pending/invalid */
  ZidanFieldBase.prototype._setCustomValidity = function () {};

  ZidanFieldBase.prototype._abortAsync = function () {
    this._asyncToken += 1;
    if (this._asyncController) {
      try { this._asyncController.abort(); } catch (err) { /* already settled */ }
      this._asyncController = null;
    }
  };

  /* returns { pending: promise } for async checks, otherwise { error, custom } */
  ZidanFieldBase.prototype._evaluate = function () {
    this._abortAsync();
    if (typeof AbortController !== 'undefined') this._asyncController = new AbortController();
    var custom = this._customError ? this._customError() : '';
    if (isThenable(custom)) return { pending: custom };
    this._asyncController = null;
    if (custom) {
      return { error: typeof custom === 'string' ? custom : this.opts.messages.generic, custom: true };
    }
    var native = this._nativeError();
    return native ? { error: native, custom: false } : {};
  };

  ZidanFieldBase.prototype._applyValidity = function (message, show, custom) {
    this._setCustomValidity(message && custom ? message : '');
    if (message) {
      if (show) this.setError(message);
      else this.setValidation('invalid', true);
      return this;
    }
    if (this.errorMessage) this.setError(null);
    /* keep an initial or manually set invalid state until the user interacts */
    if (this.validation === 'invalid' && !this._presetValidation) this.setValidation(null, true);
    return this;
  };

  ZidanFieldBase.prototype._setPending = function (on) {
    on = !!on;
    this.pending = on;
    if (this.root) {
      this.root.classList.toggle('zs-field--pending', on);
      if (on) {
        this.root.setAttribute('data-zs-validation', 'pending');
      } else if (this.root.getAttribute('data-zs-validation') === 'pending') {
        this.root.removeAttribute('data-zs-validation');
      }
    }
    this.validationTargets().forEach(function (input) {
      if (!input || !input.setAttribute) return;
      if (on) input.setAttribute('aria-busy', 'true');
      else input.removeAttribute('aria-busy');
    }, this);
    if (on) {
      if (this.errorMessage) this.setError(null);
      this._setCustomValidity(this.opts.messages.pending || FIELD_MESSAGES.pending);
    } else {
      this._setCustomValidity('');
    }
    return this;
  };

  ZidanFieldBase.prototype._runAsync = function (promise) {
    var self = this;
    if (self.destroyed) return Promise.resolve(false);
    var token = self._asyncToken;
    self._setPending(true);
    return Promise.resolve(promise).then(function (value) {
      if (self.destroyed || token !== self._asyncToken) return false;
      self._asyncController = null;
      self._setPending(false);
      var message = '';
      if (value === false) message = self.opts.messages.generic;
      else if (typeof value === 'string') message = value;
      else if (value instanceof Error) message = value.message || self.opts.messages.generic;
      self._applyValidity(message, self.touched || self.opts.alwaysValidate || !!message, true);
      if (!message && self.opts.showValidState) self.setValidation('valid');
      self.emit('async-validation', { valid: !message, message: message });
      return !message;
    }, function (err) {
      if (self.destroyed || token !== self._asyncToken || (err && err.name === 'AbortError')) return false;
      self._asyncController = null;
      self._setPending(false);
      var message = (err && (err.message || err.error)) || self.opts.messages.generic;
      if (typeof message !== 'string') message = self.opts.messages.generic;
      self._applyValidity(message, true, true);
      self.emit('async-validation', { valid: false, message: message, error: err });
      return false;
    });
  };

  /* convenience: resolves with the async result, false when sync-invalid, true when sync-valid */
  ZidanFieldBase.prototype.checkAsync = function () {
    var result = this._evaluate();
    if (result.pending) return this._runAsync(result.pending);
    return Promise.resolve(!result.error);
  };

  ZidanFieldBase.prototype._trackDescribedBy = function (input) {
    if (!input || !input.getAttribute) return;
    for (var i = 0; i < this._describedByBefore.length; i += 1) {
      if (this._describedByBefore[i][0] === input) return;
    }
    this._describedByBefore.push([input, input.getAttribute('aria-describedby')]);
  };

  ZidanFieldBase.prototype._addDescribedBy = function (input, id) {
    if (!input || !input.getAttribute || !id) return;
    this._trackDescribedBy(input);
    var current = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (current.indexOf(id) === -1) current.push(id);
    input.setAttribute('aria-describedby', current.join(' '));
  };

  ZidanFieldBase.prototype._syncDescribedBy = function () {
    if (!this.el || !this.el.getAttribute) return;
    var errorId = this.id + '-error';
    var hint = this.root && this.root.querySelector ? this.root.querySelector('.zs-field__hint[id]') : null;
    var hintId = hint ? hint.id : '';
    var targets = this.validationTargets();
    targets.forEach(function (input) {
      if (!input || !input.getAttribute) return;
      this._trackDescribedBy(input);
      var current = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      var next = current.filter(function (id) { return id !== errorId && id !== hintId; });
      if (hintId) next.push(hintId);
      if (this.errorMessage) next.push(errorId);
      if (next.length) input.setAttribute('aria-describedby', next.join(' '));
      else input.removeAttribute('aria-describedby');
    }, this);
  };

  ZidanFieldBase.prototype._renderError = function () {
    if (!this.root) return;
    if (!this.errorEl) {
      this.errorEl = el('p', 'zs-field__error', {
        id: this.id + '-error',
        role: 'status',
        'aria-live': 'polite'
      });
      this.root.appendChild(this.errorEl);
    }
    this.errorEl.textContent = this.errorMessage || '';
    this.errorEl.hidden = !this.errorMessage;
    this._syncDescribedBy();
  };

  ZidanFieldBase.prototype.setError = function (message) {
    this.errorMessage = message || null;
    if (this.errorMessage) this.validation = 'invalid';
    else if (this.validation === 'invalid') this.validation = null;
    var invalid = !!this.errorMessage || this.validation === 'invalid';
    if (this.root) {
      this.root.classList.toggle('zs-field--invalid', invalid);
      this.root.classList.toggle('zs-field--valid', this.validation === 'valid' && !this.errorMessage);
      if (invalid || this.validation) this.root.setAttribute('data-zs-validation', invalid ? 'invalid' : this.validation);
      else this.root.removeAttribute('data-zs-validation');
    }
    this._renderError();
    this.validationTargets().forEach(function (input) {
      if (!input || !input.setAttribute) return;
      if (invalid) input.setAttribute('aria-invalid', 'true');
      else if (this.validation === 'valid') input.setAttribute('aria-invalid', 'false');
      else input.removeAttribute('aria-invalid');
    }, this);
    this.emit('validation', { state: invalid ? 'invalid' : this.validation, message: this.errorMessage });
    this.call('onValidation', { state: invalid ? 'invalid' : this.validation, message: this.errorMessage, instance: this });
    return this;
  };

  ZidanFieldBase.prototype.clearError = function () {
    return this.setError(null);
  };

  /* mirror native constraint validity + custom rules into classes and aria */
  ZidanFieldBase.prototype._bindValidity = function () {
    var self = this;
    this.validationTargets().forEach(function (input) {
      self.on(input, 'invalid', function () {
        self.touched = true;
        var result = self._evaluate();
        if (result.pending) {
          self._runAsync(result.pending);
          return;
        }
        if (result.error) self.setError(result.error);
        else self.setValidation('invalid');
      });
      self.on(input, 'blur', function () {
        self.touched = true;
        self._presetValidation = false;
        self._mirrorValidity();
      });
      self.on(input, 'input', function () {
        self._presetValidation = false;
        self._mirrorValidity();
      });
      self.on(input, 'change', function () {
        self._presetValidation = false;
        self._mirrorValidity();
      });
    });
    this.on(this.formEl, 'reset', function () {
      global.setTimeout(function () {
        if (self.destroyed) return;
        self._abortAsync();
        self.touched = false;
        self.errorMessage = null;
        self._setPending(false);
        if (self.errorEl) {
          self.errorEl.textContent = '';
          self.errorEl.hidden = true;
        }
        self.setValidation(null);
        self.update();
      }, 0);
    });
    var preset = this.opts.validation || this.el.getAttribute('data-zidan-validation') ||
      this.el.getAttribute('data-zs-validation');
    if (preset === 'valid' || preset === 'invalid') this.setValidation(preset);
    this._syncDescribedBy();
  };

  ZidanFieldBase.prototype._mirrorValidity = function () {
    var result = this._evaluate();
    if (result.pending) {
      this._runAsync(result.pending);
      return this;
    }
    if (this.pending) this._setPending(false);
    this._applyValidity(result.error || '', this.touched || this.opts.alwaysValidate, result.custom);
    return this;
  };

  /* returns a boolean for sync rules and a Promise<boolean> when an async rule runs */
  ZidanFieldBase.prototype.validate = function () {
    this.touched = true;
    var result = this._evaluate();
    if (result.pending) return this._runAsync(result.pending);
    if (this.pending) this._setPending(false);
    if (result.error) {
      this._applyValidity(result.error, true, result.custom);
      return false;
    }
    this._applyValidity('', true, false);
    if (this.opts.showValidState) this.setValidation('valid');
    return true;
  };

  ZidanFieldBase.prototype.setValidation = function (state, internal) {
    this.validation = VALIDATION_STATES.indexOf(state) === -1 ? null : state;
    /* public calls pin the state; internal mirrors may clear it again */
    if (!internal) this._presetValidation = this.validation === 'invalid';
    var invalid = this.validation === 'invalid' || !!this.errorMessage;
    if (this.root) {
      this.root.classList.toggle('zs-field--invalid', invalid);
      this.root.classList.toggle('zs-field--valid', this.validation === 'valid' && !this.errorMessage);
      if (invalid) this.root.setAttribute('data-zs-validation', 'invalid');
      else if (this.validation) this.root.setAttribute('data-zs-validation', this.validation);
      else this.root.removeAttribute('data-zs-validation');
    }
    this.validationTargets().forEach(function (input) {
      if (!input || !input.setAttribute) return;
      if (invalid) input.setAttribute('aria-invalid', 'true');
      else if (this.validation === 'valid') input.setAttribute('aria-invalid', 'false');
      else input.removeAttribute('aria-invalid');
    }, this);
    this.emit('validation', { state: invalid ? 'invalid' : this.validation, message: this.errorMessage });
    this.call('onValidation', { state: invalid ? 'invalid' : this.validation, message: this.errorMessage, instance: this });
    return this;
  };

  ZidanFieldBase.prototype.getValidation = function () {
    return this.validation;
  };

  ZidanFieldBase.prototype.isPending = function () {
    return this.pending;
  };

  ZidanFieldBase.prototype.getValue = function () {
    var el = this.el;
    if (!el) return null;
    if (this.kind === 'file') {
      return this.getFiles ? this.getFiles() : Array.prototype.slice.call(el.files || []);
    }
    if (el.type === 'checkbox') return !!el.checked;
    if (el.multiple && el.options) {
      return Array.prototype.filter.call(el.options, function (option) { return option.selected; })
        .map(function (option) { return option.value; });
    }
    return el.value;
  };

  ZidanFieldBase.prototype.setValue = function (value) {
    var el = this.el;
    if (!el) return this;
    if (this.kind === 'file') {
      var files = value === null || value === undefined ? [] : (Array.isArray(value) ? value : [value]);
      if (!files.length) return this.clear ? this.clear() : this;
      if (this.addFiles) this.addFiles(files);
      return this;
    }
    if (el.type === 'checkbox') {
      if (this.setChecked) return this.setChecked(!!value);
      el.checked = !!value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return this.update();
    }
    if (el.multiple && el.options) {
      var wanted = (Array.isArray(value) ? value : [value]).map(String);
      Array.prototype.forEach.call(el.options, function (option) {
        option.selected = wanted.indexOf(option.value) !== -1;
      });
    } else {
      el.value = value === null || value === undefined ? '' : String(value);
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return this.update();
  };

  ZidanFieldBase.prototype.update = function () {
    if (this._sync) this._sync();
    this._mirrorValidity();
    return this;
  };

  ZidanFieldBase.prototype.refresh = function () {
    return this.update();
  };

  ZidanFieldBase.prototype.destroy = function () {
    if (this.destroyed) return this;
    this.destroyed = true;
    this._abortAsync();
    this._listeners.forEach(function (entry) {
      entry[0].removeEventListener(entry[1], entry[2], entry[3]);
    });
    this._listeners.length = 0;
    if (this._teardown) this._teardown();
    this._cleanups.forEach(function (fn) { fn(); });
    this._cleanups.length = 0;
    this.emit('destroy', {});
    if (this.root) untrackAutoTheme(this.root);
    /* radio groups use the author's <fieldset> as their root: removing it would
       delete the original radios too, so only remove roots the field created. */
    if (this.root && this.root !== this.el && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this._describedByBefore.forEach(function (entry) {
      var input = entry[0];
      if (!input || !input.getAttribute) return;
      if (entry[1] === null || entry[1] === undefined) input.removeAttribute('aria-describedby');
      else input.setAttribute('aria-describedby', entry[1]);
    });
    this._describedByBefore = [];
    if (this.el.__zidanField === this) delete this.el.__zidanField;
    unregister(this);
    return this;
  };

export {
  VALIDATION_STATES,
  CHECKBOX_VARIANTS,
  SWITCH_STYLES,
  RADIO_VARIANTS,
  FILE_VARIANTS,
  RANGE_VARIANTS,
  RANGE_BUBBLE_MODES,
  RANGE_BUBBLE_POSITIONS,
  textWithout,
  moveTextInto,
  ZidanFieldBase
};
