/*
 * Select, combobox and tags control with remote data helpers.
 * Extracted from zidan-form.js.
 */
import { EVENT_PREFIX, FRAMEWORKS, LAYOUTS, LOCALES, SCROLLBARS, THEMES, addClass, clamp, debounce, doc, el, global, hasClass, inheritedAttr, isElement, isRtl, mergeOptions, parseOptionsAttr, parseVirtual, readBoolAttr, resolveScope, resolveThemeName, toArray, trackAutoTheme, uid, untrackAutoTheme, warnInvalid } from '../core/shared.mjs';

/* @zidan-build:select-defaults */
  /* ------------------------------------------------------------------ *
   * Defaults
   * ------------------------------------------------------------------ */

  var DEFAULTS = {
    /* core */
    mode: null,                // 'select' | 'combobox' | 'tags'
    layout: 'classic-clean',
    theme: 'default',
    framework: 'auto',         // 'auto' | 'none' | 'bootstrap' | 'tailwind' | 'bulma' | 'foundation'
    themeFramework: 'auto',    // deprecated alias of framework
    id: null,
    name: null,
    disabled: false,
    required: false,
    /* data */
    options: null,
    value: null,
    label: null,               // floating label text (falls back to placeholder)
    ariaLabel: null,
    placeholder: null,
    /* behaviour */
    multiple: false,
    searchable: null,
    clearable: false,
    closeOnSelect: null,
    maxDropdownHeight: 280,
    noResultsText: 'No results found',
    emptyText: 'No options',
    loadingText: 'Searching…',
    clearText: 'Clear selection',
    requiredText: 'Please select an option.',
    /* combobox / async */
    fetchOptions: null,
    debounce: 250,
    minChars: 0,
    allowFreeText: true,
    searchValues: true,
    fetchPageSize: 0,          // >0 enables paged fetchOptions({items, hasMore})
    autoLoadMore: true,
    cacheResults: true,
    loadMoreText: 'Load more',
    fetchUrl: null,            // declarative AJAX: GET this endpoint instead of writing fetchOptions
    fetchMethod: 'GET',
    fetchQueryParam: 'q',
    fetchPageParam: 'page',    // 1-based page number sent with every request
    fetchSkipParam: null,      // when set, send skip = page * pageSize instead of fetchPageParam
    fetchPageSizeParam: 'limit',
    fetchParams: null,         // extra static query parameters merged into every request
    fetchBody: null,           // POST/PUT/PATCH body; objects serialise to JSON
    fetchItemsPath: null,      // dot path to the array in the JSON body ('data.items')
    fetchTotalPath: null,      // dot path to the number of rows available
    fetchHasMorePath: null,    // dot path to a boolean
    fetchHeaders: null,
    fetchCredentials: 'same-origin',
    /* tags */
    maxTags: Infinity,
    minTagLength: 1,
    maxTagLength: Infinity,
    reorderable: false,        // drag chips (or Alt+Arrow) to reorder tags
    editable: false,           // double-click a chip to rename its label
    caseSensitive: false,
    delimiters: [','],
    commitOnTab: false,
    commitOnBlur: false,
    suggestions: null,
    valueDelimiter: ',',
    /* styling */
    customClasses: {},
    validation: null,          // null | 'valid' | 'invalid'
    scrollbar: 'default',      // 'default' | 'thin' | 'fancy' | 'hover' | 'hidden'
    /* search, scale & i18n */
    accentInsensitive: true,   // fold diacritics so "cafe" matches "Café"
    highlightMatches: false,   // wrap the matching label substring in <mark>
    virtual: 'auto',           // 'auto' | false | true | minimum row count
    virtualThreshold: 150,     // row count used by virtual: 'auto'
    itemHeight: 0,             // fixed row height for virtualization (0 = measure)
    typeAhead: true,           // jump to options by typing in a non-searchable select
    typeAheadTimeout: 600,
    locale: null,              // 'en' | 'es' | 'fr' | 'de' | 'ar' | { ... }
    /* callbacks */
    filterOption: null,
    renderOption: null,
    renderSelected: null,
    renderTag: null,
    validateTag: null,
    formatTag: null,
    onInit: null,
    onChange: null,
    onSelect: null,
    onOpen: null,
    onClose: null,
    onTagAdd: null,
    onTagRemove: null,
    onLoadMore: null,
    onError: null
  };

  /* @zidan-build:select */
  /* ------------------------------------------------------------------ *
   * ZidanSelect
   * ------------------------------------------------------------------ */

  /* ---------------- declarative AJAX (fetchUrl) ---------------- */

  function readDotPath(source, path) {
    if (!path) return undefined;
    return String(path).split('.').reduce(function (node, key) {
      return node === null || node === undefined ? undefined : node[key];
    }, source);
  }

  function firstRemoteArray(body) {
    if (Array.isArray(body)) return body;
    if (!body || typeof body !== 'object') return [];
    var keys = ['items', 'data', 'results', 'options', 'rows', 'products', 'records'];
    for (var i = 0; i < keys.length; i++) {
      if (Array.isArray(body[keys[i]])) return body[keys[i]];
    }
    return [];
  }

  /* Map common API shapes ({id,title}, {value,label}, plain strings) to select items. */
  function remoteItem(raw) {
    if (raw === null || raw === undefined) return null;
    if (typeof raw !== 'object') {
      var text = String(raw);
      return { value: text, label: text };
    }
    var value = raw.value !== undefined ? raw.value
      : raw.id !== undefined ? raw.id
        : raw.slug !== undefined ? raw.slug
          : raw.code !== undefined ? raw.code
            : raw.key !== undefined ? raw.key : undefined;
    var label = raw.label !== undefined ? raw.label
      : raw.name !== undefined ? raw.name
        : raw.title !== undefined ? raw.title
          : raw.full_name !== undefined ? raw.full_name
            : raw.text !== undefined ? raw.text : undefined;
    if (label === undefined) label = value === undefined ? '' : value;
    if (value === undefined) value = label;
    return { value: value, label: label, disabled: !!raw.disabled };
  }

  /*
   * Turns fetchUrl + fetch* options into the same promise fetchOptions would return:
   * { items, hasMore, total }. Honours AbortSignal and the paging context the
   * select passes in, so caching, debounce and "Load more" work unchanged.
   */
  function createRemoteFetcher(opts) {
    return function (query, signal, context) {
      if (typeof fetch !== 'function') {
        return Promise.reject(new Error('This environment has no fetch().'));
      }
      var page = context && context.page ? context.page : 0;
      var pageSize = opts.fetchPageSize > 0 ? opts.fetchPageSize : 0;
      var url;
      try {
        url = new URL(opts.fetchUrl, (typeof location !== 'undefined' && location.href) || undefined);
      } catch (error) {
        return Promise.reject(new Error('Invalid fetchUrl: ' + opts.fetchUrl));
      }
      if (opts.fetchParams && typeof opts.fetchParams === 'object' && !Array.isArray(opts.fetchParams)) {
        Object.keys(opts.fetchParams).forEach(function (key) {
          var value = opts.fetchParams[key];
          if (value === null || value === undefined) return;
          url.searchParams.set(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
        });
      }
      if (opts.fetchQueryParam) url.searchParams.set(opts.fetchQueryParam, query || '');
      if (pageSize > 0 && opts.fetchPageSizeParam) {
        url.searchParams.set(opts.fetchPageSizeParam, String(pageSize));
      }
      if (opts.fetchSkipParam) {
        if (pageSize > 0) url.searchParams.set(opts.fetchSkipParam, String(page * pageSize));
      } else if (opts.fetchPageParam) {
        url.searchParams.set(opts.fetchPageParam, String(page + 1));
      }

      var headers = { Accept: 'application/json' };
      if (opts.fetchHeaders && typeof opts.fetchHeaders === 'object') {
        Object.keys(opts.fetchHeaders).forEach(function (key) {
          headers[key] = opts.fetchHeaders[key];
        });
      }

      var method = String(opts.fetchMethod || 'GET').toUpperCase();
      var init = {
        method: method,
        headers: headers,
        signal: signal,
        credentials: opts.fetchCredentials || 'same-origin'
      };
      if (opts.fetchBody !== null && opts.fetchBody !== undefined && method !== 'GET' && method !== 'HEAD') {
        if (typeof opts.fetchBody === 'string') {
          init.body = opts.fetchBody;
        } else {
          try {
            init.body = JSON.stringify(opts.fetchBody);
          } catch (error) {
            return Promise.reject(new Error('fetchBody must be JSON-serialisable.'));
          }
          var hasContentType = Object.keys(headers).some(function (key) {
            return key.toLowerCase() === 'content-type';
          });
          if (!hasContentType) headers['Content-Type'] = 'application/json';
        }
      }

      return fetch(url.toString(), init).then(function (response) {
        if (!response.ok) {
          throw new Error('Request failed (' + response.status + ' ' + (response.statusText || 'error') + ')');
        }
        return response.json();
      }).then(function (body) {
        var rows = opts.fetchItemsPath ? readDotPath(body, opts.fetchItemsPath) : firstRemoteArray(body);
        if (!Array.isArray(rows)) rows = rows === undefined || rows === null ? [] : [rows];
        var items = rows.map(remoteItem).filter(Boolean);

        var hasMore;
        if (opts.fetchHasMorePath) hasMore = !!readDotPath(body, opts.fetchHasMorePath);
        var rawTotal = opts.fetchTotalPath ? readDotPath(body, opts.fetchTotalPath)
          : (body && typeof body === 'object' ? body.total : undefined);
        var total = rawTotal === undefined || rawTotal === null ? NaN : Number(rawTotal);
        if (hasMore === undefined && isFinite(total) && pageSize > 0) {
          hasMore = (page + 1) * pageSize < total;
        }
        if (hasMore === undefined) hasMore = pageSize > 0 && items.length >= pageSize;

        return { items: items, hasMore: hasMore, total: isFinite(total) ? total : undefined };
      });
    };
  }

  function ZidanSelect(target, options) {
    if (!(this instanceof ZidanSelect)) return new ZidanSelect(target, options);
    if (!doc) throw new Error('ZidanSelect requires a DOM environment.');

    var element = typeof target === 'string' ? doc.querySelector(target) : target;
    if (!isElement(element)) throw new Error('ZidanSelect: target element not found.');
    if (element.__zidanSelect instanceof ZidanSelect) {
      element.__zidanSelect.destroy();
    }

    this.el = element;
    this.opts = this._normalizeOptions(options || {});
    this.mode = this.opts.mode;
    this.layout = this.opts.layout;
    this.id = this.opts.id || uid('zs');
    this.isMount = /^(DIV|SPAN|SECTION|ARTICLE|FORM-FIELD)$/i.test(element.tagName) ||
      (element.hasAttribute('data-zidan-select') || hasClass(element, 'zidan-select')) &&
      !/^(SELECT|INPUT|TEXTAREA)$/i.test(element.tagName);
    this.native = this.isMount ? null : element;
    this.syncEl = null;

    this.items = [];
    this.value_ = [];
    this.tags = [];
    this.activeIndex = -1;
    this.opened = false;
    this.loading = false;
    this.error = null;
    this.query = '';
    this.rendered = [];
    this.listeners = new Map();
    this.asyncController = null;
    this.asyncItems = null;
    this.asyncQuery = '';
    this.asyncPage = 0;
    this.hasMore = false;
    this.fetchingMore = false;
    this.loadMoreError = null;
    this._fetchCache = Object.create(null);
    this._cacheKeys = [];
    this.timer = null;

    this.disabled_ = !!this.opts.disabled;
    this.destroyed = false;
    this.resizeObserver = null;

    this._prepareData();
    this._build();
    this._prepareSync();
    this._bind();
    this._setInitialValue();
    this._render();
    this._observeResize();

    element.__zidanSelect = this;
    this.emit('init', { instance: this, mode: this.mode, layout: this.layout, framework: this.framework });
    this.call('onInit', { instance: this, mode: this.mode, value: this.getValue() });
  }

  /* ---------------- option normalisation ---------------- */

  ZidanSelect.prototype._normalizeOptions = function (options) {
    options = mergeOptions(parseOptionsAttr(this.el), options);
    var d = this.el.dataset || {};
    var isNativeSelect = this.el.tagName === 'SELECT';
    var isTagsMount = /tags/i.test(d.zidanSelect || '') || /tags/i.test(d.zidanMode || '');

    var mode = options.mode || d.zidanMode || d.zidanSelect || (isTagsMount ? 'tags' : 'select');
    mode = String(mode).toLowerCase();
    if (mode === 'multi' || mode === 'multiselect') mode = 'select';
    if (['select', 'combobox', 'tags'].indexOf(mode) === -1) mode = 'select';

    var nativeMultiple = isNativeSelect ? this.el.multiple : false;

    var framework = options.framework || options.themeFramework || d.zidanFramework || 'auto';
    framework = String(framework).toLowerCase();
    if (FRAMEWORKS.indexOf(framework) === -1) framework = 'auto';

    var layout = options.layout || d.zidanLayout || 'classic-clean';
    layout = String(layout).toLowerCase();
    if (LAYOUTS.indexOf(layout) === -1) layout = 'classic-clean';

    var scrollbar = options.scrollbar || d.zidanScrollbar || DEFAULTS.scrollbar;
    scrollbar = String(scrollbar).toLowerCase();
    if (SCROLLBARS.indexOf(scrollbar) === -1) scrollbar = DEFAULTS.scrollbar;

    var pick = function (key, fallback) {
      return options[key] !== undefined && options[key] !== null ? options[key] : fallback;
    };

    var placeholderDefault = mode === 'tags' ? 'Add a tag…' : (mode === 'combobox' ? 'Type to search…' : 'Select an option…');
    var fetchHeaders = null;
    if (d.zidanFetchHeaders) {
      try {
        var parsedHeaders = JSON.parse(d.zidanFetchHeaders);
        if (parsedHeaders && typeof parsedHeaders === 'object' && !Array.isArray(parsedHeaders)) fetchHeaders = parsedHeaders;
      } catch (error) {
        if (typeof console !== 'undefined' && console.warn) console.warn('ZidanSelect: data-zidan-fetch-headers must be a JSON object.');
      }
    }
    var fetchParams = null;
    if (d.zidanFetchParams) {
      try {
        var parsedParams = JSON.parse(d.zidanFetchParams);
        if (parsedParams && typeof parsedParams === 'object' && !Array.isArray(parsedParams)) fetchParams = parsedParams;
      } catch (error) {
        if (typeof console !== 'undefined' && console.warn) console.warn('ZidanSelect: data-zidan-fetch-params must be a JSON object.');
      }
    }
    var fetchBody = null;
    if (d.zidanFetchBody !== undefined && d.zidanFetchBody !== '') {
      try {
        fetchBody = JSON.parse(d.zidanFetchBody);
      } catch (error) {
        fetchBody = d.zidanFetchBody;
      }
    }

    var merged = {};
    Object.keys(DEFAULTS).forEach(function (key) {
      merged[key] = DEFAULTS[key];
    });

    merged.mode = mode;
    merged.layout = layout;
    merged.themeFramework = framework;
    merged.multiple = mode === 'tags' ? true : pick('multiple', nativeMultiple || readBoolAttr(d.zidanMultiple, false));
    merged.searchable = pick('searchable', readBoolAttr(d.zidanSearchable, mode !== 'select'));
    merged.clearable = pick('clearable', readBoolAttr(d.zidanClearable, false));
    merged.closeOnSelect = pick('closeOnSelect', readBoolAttr(d.zidanCloseOnSelect, null));
    merged.disabled = pick('disabled', readBoolAttr(d.zidanDisabled, isNativeSelect ? this.el.disabled : false));
    merged.required = pick('required', readBoolAttr(d.zidanRequired, isNativeSelect ? this.el.required : false));
    merged.placeholder = pick('placeholder',
      d.zidanPlaceholder || (this.el.getAttribute && this.el.getAttribute('placeholder')) || placeholderDefault);
    merged.label = pick('label', d.zidanLabel || null);
    merged.ariaLabel = pick('ariaLabel', d.zidanAriaLabel || null);
    merged.name = pick('name', d.zidanName || (this.el.getAttribute && this.el.getAttribute('name')) || null);
    merged.allowFreeText = pick('allowFreeText', readBoolAttr(d.zidanAllowFreeText, mode === 'tags'));
    merged.maxTags = pick('maxTags', d.zidanMaxTags ? parseInt(d.zidanMaxTags, 10) || Infinity : DEFAULTS.maxTags);
    merged.minTagLength = pick('minTagLength', d.zidanMinTagLength ? parseInt(d.zidanMinTagLength, 10) || 1 : DEFAULTS.minTagLength);
    merged.maxTagLength = pick('maxTagLength', d.zidanMaxTagLength ? parseInt(d.zidanMaxTagLength, 10) || Infinity : DEFAULTS.maxTagLength);
    merged.reorderable = pick('reorderable', readBoolAttr(d.zidanReorderable, false));
    merged.editable = pick('editable', readBoolAttr(d.zidanEditable, false));
    merged.caseSensitive = pick('caseSensitive', readBoolAttr(d.zidanCaseSensitive, false));
    merged.validation = pick('validation', d.zidanValidation || null);
    merged.options = pick('options', null);
    merged.suggestions = pick('suggestions', null);
    merged.fetchPageSize = pick('fetchPageSize', d.zidanFetchPageSize ? parseInt(d.zidanFetchPageSize, 10) || 0 : DEFAULTS.fetchPageSize);
    merged.autoLoadMore = pick('autoLoadMore', readBoolAttr(d.zidanAutoLoadMore, DEFAULTS.autoLoadMore));
    merged.cacheResults = pick('cacheResults', readBoolAttr(d.zidanCacheResults, DEFAULTS.cacheResults));
    merged.loadMoreText = pick('loadMoreText', d.zidanLoadMoreText || DEFAULTS.loadMoreText);
    merged.fetchUrl = pick('fetchUrl', d.zidanFetchUrl || null);
    merged.fetchMethod = pick('fetchMethod', d.zidanFetchMethod || DEFAULTS.fetchMethod);
    merged.fetchHeaders = pick('fetchHeaders', fetchHeaders);
    merged.fetchCredentials = pick('fetchCredentials', d.zidanFetchCredentials || DEFAULTS.fetchCredentials);
    merged.fetchParams = pick('fetchParams', fetchParams);
    merged.fetchBody = pick('fetchBody', fetchBody);
    merged.fetchQueryParam = pick('fetchQueryParam', d.zidanFetchQueryParam !== undefined ? d.zidanFetchQueryParam : DEFAULTS.fetchQueryParam);
    merged.fetchPageParam = pick('fetchPageParam', d.zidanFetchPageParam !== undefined ? d.zidanFetchPageParam : DEFAULTS.fetchPageParam);
    merged.fetchSkipParam = pick('fetchSkipParam', d.zidanFetchSkipParam || null);
    merged.fetchPageSizeParam = pick('fetchPageSizeParam', d.zidanFetchPageSizeParam !== undefined ? d.zidanFetchPageSizeParam : DEFAULTS.fetchPageSizeParam);
    merged.fetchItemsPath = pick('fetchItemsPath', d.zidanFetchItemsPath || null);
    merged.fetchTotalPath = pick('fetchTotalPath', d.zidanFetchTotalPath || null);
    merged.fetchHasMorePath = pick('fetchHasMorePath', d.zidanFetchHasMorePath || null);
    merged.accentInsensitive = pick('accentInsensitive', readBoolAttr(d.zidanAccentInsensitive, DEFAULTS.accentInsensitive));
    merged.highlightMatches = pick('highlightMatches', readBoolAttr(d.zidanHighlightMatches, DEFAULTS.highlightMatches));
    merged.typeAhead = pick('typeAhead', readBoolAttr(d.zidanTypeAhead, DEFAULTS.typeAhead));
    merged.typeAheadTimeout = pick('typeAheadTimeout', d.zidanTypeAheadTimeout ? parseInt(d.zidanTypeAheadTimeout, 10) || DEFAULTS.typeAheadTimeout : DEFAULTS.typeAheadTimeout);
    var virtualAttr = parseVirtual(d.zidanVirtual);
    merged.virtual = pick('virtual', virtualAttr === undefined ? DEFAULTS.virtual : virtualAttr);
    merged.virtualThreshold = pick('virtualThreshold', d.zidanVirtualThreshold ? parseInt(d.zidanVirtualThreshold, 10) || DEFAULTS.virtualThreshold : DEFAULTS.virtualThreshold);
    merged.itemHeight = pick('itemHeight', d.zidanItemHeight ? parseInt(d.zidanItemHeight, 10) || 0 : DEFAULTS.itemHeight);
    merged.locale = pick('locale', d.zidanLocale || (doc && doc.documentElement ? doc.documentElement.lang : null) || DEFAULTS.locale);

    // carry over every explicitly-passed option (callbacks, custom classes, ...)
    Object.keys(options).forEach(function (key) {
      if (options[key] !== undefined) merged[key] = options[key];
    });

    // these three are authoritative after the merge
    merged.mode = mode;
    merged.layout = layout;
    merged.framework = framework;
    merged.themeFramework = framework; // deprecated alias, kept in sync
    merged.scrollbar = scrollbar;
    merged.theme = pick('theme', d.zidanTheme || d.zsTheme || DEFAULTS.theme);
    if (mode === 'combobox') merged.searchable = true;
    if (mode === 'tags' && merged.searchable === false) merged.searchable = true;
    if (mode === 'tags') merged.multiple = true;

    /* locale packs fill in built-in copy unless the caller overrode it */
    var localeSetting = merged.locale;
    var localeName = typeof localeSetting === 'string' ? String(localeSetting).slice(0, 2).toLowerCase() : '';
    var localePack = localeSetting && typeof localeSetting === 'object' ? localeSetting : LOCALES[localeName];
    if (localePack) {
      ['noResultsText', 'emptyText', 'loadingText', 'clearText', 'loadMoreText'].forEach(function (key) {
        if (merged[key] === DEFAULTS[key] && localePack[key]) merged[key] = localePack[key];
      });
      if (merged.requiredText === DEFAULTS.requiredText && localePack.requiredText) merged.requiredText = localePack.requiredText;
      if (merged.placeholder === placeholderDefault && localePack.placeholder) merged.placeholder = localePack.placeholder;
      merged.locale = typeof localeSetting === 'object' ? localeSetting : localeName;
    } else {
      merged.locale = null;
    }

    // declarative AJAX: one URL is enough to opt into remote loading
    if (merged.fetchUrl && typeof merged.fetchOptions !== 'function') {
      merged.fetchOptions = createRemoteFetcher(merged);
    }
    return merged;
  };

  ZidanSelect.prototype._prepareData = function () {
    var source = this.opts.options;
    if (!source && this.el.tagName === 'SELECT') source = this._optionsFromSelect(this.el);
    if (!source) source = this.opts.suggestions || [];
    this.items = this._normalizeItems(source);
    if (this.mode === 'tags') {
      var suggestionSource = this.opts.suggestions || this.opts.options;
      if (!suggestionSource && this.el.tagName === 'SELECT') suggestionSource = this._optionsFromSelect(this.el);
      this.suggestions = this._normalizeItems(suggestionSource || []);
    }
  };

  ZidanSelect.prototype._optionsFromSelect = function (select) {
    var out = [];
    Array.prototype.slice.call(select.children || []).forEach(function (node) {
      if (node.tagName === 'OPTGROUP') {
        var groupLabel = node.label || '';
        Array.prototype.slice.call(node.children).forEach(function (opt) {
          if (opt.tagName !== 'OPTION') return;
          out.push({
            value: opt.value,
            label: opt.textContent.trim(),
            group: groupLabel,
            disabled: opt.disabled
          });
        });
      } else if (node.tagName === 'OPTION') {
        out.push({
          value: node.value,
          label: node.textContent.trim(),
          disabled: node.disabled
        });
      }
    });
    return out;
  };

  ZidanSelect.prototype._normalizeItems = function (input) {
    var list = toArray(input);
    var out = [];
    var self = this;

    list.forEach(function (item, index) {
      if (item === null || item === undefined) return;
      if (typeof item === 'string' || typeof item === 'number') {
        out.push({ value: String(item), label: String(item), group: null, disabled: false });
        return;
      }
      if (typeof item === 'object' && Array.isArray(item.options)) {
        var groupName = item.label !== undefined ? String(item.label) : (item.group || '');
        self._normalizeItems(item.options).forEach(function (child) {
          child.group = groupName;
          out.push(child);
        });
        return;
      }
      if (typeof item === 'object') {
        var value = item.value !== undefined ? item.value : item.label !== undefined ? item.label : index;
        out.push({
          value: String(value),
          label: item.label !== undefined ? String(item.label) : String(value),
          group: item.group !== undefined ? String(item.group) : null,
          disabled: !!item.disabled,
          data: item.data
        });
      }
    });
    return out;
  };

  /* ---------------- DOM building ---------------- */

  ZidanSelect.prototype._resolveFramework = function () {
    var configured = this.opts.framework || this.opts.themeFramework;
    if (configured && configured !== 'auto') return configured;
    if (!doc) return 'vanilla';
    var declared = inheritedAttr(this.el, ['data-zidan-framework', 'data-zs-framework']);
    if (!declared) declared = doc.documentElement.getAttribute('data-zs-framework') || '';
    declared = declared ? String(declared).toLowerCase() : '';
    if (declared && declared !== 'auto' && FRAMEWORKS.indexOf(declared) !== -1) return declared;
    try {
      var rootStyle = global.getComputedStyle(doc.documentElement);
      var bsBg = rootStyle.getPropertyValue('--bs-body-bg');
      if (bsBg && bsBg.trim()) return 'bootstrap';
      var sheets = doc.styleSheets || [];
      for (var i = 0; i < sheets.length; i += 1) {
        var href = sheets[i].href || '';
        if (/bootstrap(\.min)?\.css/i.test(href)) return 'bootstrap';
        if (/tailwind/i.test(href)) return 'tailwind';
      }
      if (doc.body && global.getComputedStyle(doc.body).getPropertyValue('--tw-ring-offset-shadow') !== '') return 'tailwind';
      if (doc.querySelector('.btn-primary, .form-select, .form-control, .navbar')) return 'bootstrap';
    } catch (err) { /* ignore: cross-origin or no CSSOM */ }
    return 'vanilla';
  };

  ZidanSelect.prototype._applyCustomClass = function (node, key) {
    var map = this.opts.customClasses || {};
    var value = map[key];
    if (value) addClass(node, value);
    return node;
  };

  ZidanSelect.prototype._toggleCustomClass = function (node, key, on) {
    var map = this.opts.customClasses || {};
    var value = map[key];
    if (!value) return node;
    String(value).split(/\s+/).forEach(function (cls) {
      if (!cls) return;
      if (on) node.classList.add(cls);
      else node.classList.remove(cls);
    });
    return node;
  };

  ZidanSelect.prototype._build = function () {
    var self = this;
    var opts = this.opts;
    this.framework = this._resolveFramework();

    var existingWrapper = this.el.parentNode && this.el.parentNode.classList &&
      this.el.parentNode.classList.contains('zs-root--mount');

    var scope = resolveScope(this.el, { theme: opts.theme, framework: opts.framework || opts.themeFramework, layout: opts.layout });
    this.themeMode = scope.theme;
    this.theme = resolveThemeName(scope.theme);

    var rootEl = el('div', 'zs-root');
    rootEl.id = this.id + '-root';
    rootEl.setAttribute('data-zs-theme', this.theme);
    if (typeof opts.locale === 'string' && opts.locale) rootEl.setAttribute('lang', opts.locale);
    rootEl.setAttribute('data-zs-layout', this.layout);
    rootEl.setAttribute('data-zs-framework', this.framework);
    rootEl.setAttribute('data-zs-mode', this.mode);
    rootEl.setAttribute('data-zs-scrollbar', opts.scrollbar || 'default');
    if (isRtl(this.el)) rootEl.setAttribute('dir', 'rtl');
    rootEl.classList.add('zs-root--' + this.mode);
    if (this.mode === 'tags') rootEl.classList.add('zs-root--multiple');
    if (opts.multiple && this.mode === 'select') rootEl.classList.add('zs-root--multiple');
    if (this.layout === 'floating-label') rootEl.classList.add('zs-root--labeled');
    this._applyCustomClass(rootEl, 'root');

    /* control ------------------------------------------------------- */
    var control = el('div', 'zs-control');
    if (this.framework === 'bootstrap') {
      control.classList.add('form-control', 'zs-bootstrap-control');
      if (this.el.tagName === 'SELECT') control.classList.add('form-select');
    }
    this._applyCustomClass(control, 'control');

    var chips = el('div', 'zs-chips');
    chips.hidden = true;

    var input = doc.createElement('input');
    input.type = 'text';
    input.className = 'zs-input';
    input.id = this.id + '-input';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', this.id + '-listbox');
    input.setAttribute('aria-autocomplete', (opts.searchable || this.mode !== 'select') ? 'list' : 'none');
    input.setAttribute('aria-haspopup', 'listbox');
    /* a plain select is not type-to-filter: keep its text field read-only so
       typing cannot filter or hide the options */
    if (this.mode === 'select' && !opts.searchable) input.readOnly = true;
    if (opts.ariaLabel || opts.label) input.setAttribute('aria-label', opts.ariaLabel || opts.label);
    /* the native control is hidden, so carry its own accessible name over */
    if (!opts.ariaLabel && !opts.label && this.el.getAttribute) {
      var nativeAriaLabel = this.el.getAttribute('aria-label');
      if (nativeAriaLabel) input.setAttribute('aria-label', nativeAriaLabel);
    }
    /* the combobox is a new <input>, so an author <label for="select-id"> no
       longer names it; point aria-labelledby at that label instead */
    if (!input.getAttribute('aria-label') && !input.getAttribute('aria-labelledby') && this.el.labels && this.el.labels[0]) {
      var sourceLabel = this.el.labels[0];
      if (!sourceLabel.id) sourceLabel.id = this.id + '-label';
      input.setAttribute('aria-labelledby', sourceLabel.id);
    }
    if (opts.disabled) input.disabled = true;
    this._applyCustomClass(input, 'input');

    var labelEl = null;
    if (opts.label) {
      labelEl = el('label', 'zs-label', { for: input.id });
      labelEl.textContent = opts.label;
      if (this.layout !== 'floating-label') rootEl.classList.add('zs-root--has-static-label');

      // Hide the author's <label>: this label replaces it, and showing both
      // would print the same text twice above the control.
      var authorLabel = this.el.labels && this.el.labels[0] ? this.el.labels[0] : null;
      if (authorLabel && authorLabel.closest && authorLabel.closest('.zs-root')) authorLabel = null;
      this._authorLabel = authorLabel || null;
      if (authorLabel) {
        authorLabel.hidden = true;
        authorLabel.setAttribute('data-zs-hidden-label', 'true');
      }
    }

    var clearBtn = el('button', 'zs-clear', {
      type: 'button',
      tabindex: '-1',
      'aria-label': opts.clearText,
      title: opts.clearText
    });
    clearBtn.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    clearBtn.hidden = true;

    var arrow = el('span', 'zs-arrow', { 'aria-hidden': 'true' });
    arrow.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    control.appendChild(chips);
    control.appendChild(input);
    control.appendChild(clearBtn);
    control.appendChild(arrow);

    if (labelEl) {
      if (this.layout === 'floating-label') control.insertBefore(labelEl, chips);
      else rootEl.appendChild(labelEl);
    }

    /* dropdown ------------------------------------------------------ */
    var dropdown = el('div', 'zs-dropdown');
    dropdown.id = this.id + '-listbox';
    dropdown.setAttribute('role', 'listbox');
    dropdown.setAttribute('aria-multiselectable', String(!!(opts.multiple || this.mode === 'tags')));
    this._applyCustomClass(dropdown, 'dropdown');

    var live = el('div', 'zs-live', { 'aria-live': 'polite', 'aria-atomic': 'true' });

    rootEl.appendChild(control);
    rootEl.appendChild(dropdown);
    rootEl.appendChild(live);

    if (this.framework === 'bootstrap') {
      if (opts.validation === 'invalid') control.classList.add('is-invalid');
      if (opts.validation === 'valid') control.classList.add('is-valid');
      if (this.mode === 'tags' || opts.multiple) rootEl.classList.add('zs-root--bootstrap');
    }

    /* mount into DOM ------------------------------------------------ */
    if (this.isMount) {
      if (!existingWrapper) this.el.classList.add('zs-root--mount');
      this.el.appendChild(rootEl);
    } else {
      this.el.parentNode.insertBefore(rootEl, this.el);
    }

    this.root = rootEl;
    if (this.themeMode === 'auto') trackAutoTheme(rootEl);
    this.controlEl = control;
    this.chipsEl = chips;
    this.input = input;
    this.dropdown = dropdown;
    this.clearBtn = clearBtn;
    this.arrowEl = arrow;
    this.labelEl = labelEl;
    this.liveEl = live;
  };

  ZidanSelect.prototype.setTheme = function (name) {
    var next = name === undefined || name === null ? '' : String(name).toLowerCase();
    if (!next) return this;
    if (THEMES.indexOf(next) === -1) {
      warnInvalid('theme', name, THEMES);
      return this;
    }
    this.themeMode = next;
    this.opts.theme = next;
    this.theme = resolveThemeName(next);
    if (this.root) {
      if (next === 'auto') trackAutoTheme(this.root);
      else {
        untrackAutoTheme(this.root);
        this.root.setAttribute('data-zs-theme', next);
      }
    }
    return this;
  };

  ZidanSelect.prototype._prepareSync = function () {
    var self = this;
    var opts = this.opts;

    if (this.native) {
      if (this.native.tagName === 'SELECT') {
        this.syncEl = this.native;
        if (this.native.multiple) {
          this.opts.multiple = true;
          this.root.classList.add('zs-root--multiple');
        }
        this.native.hidden = true;
        this.native.classList.add('zs-native');
        this.native.setAttribute('tabindex', '-1');
        this.native.setAttribute('aria-hidden', 'true');
      } else {
        this.syncEl = this.native;
        this.native.hidden = true;
        this.native.setAttribute('tabindex', '-1');
        this.native.setAttribute('aria-hidden', 'true');
      }
      if (opts.required) this.input.setAttribute('aria-required', 'true');
      this.form = this.native.closest ? this.native.closest('form') : null;
    } else {
      if (opts.name) {
        var hidden = el('input', 'zs-hidden', { type: 'hidden', name: opts.name });
        this.root.appendChild(hidden);
        this.syncEl = hidden;
        this.form = this.el.closest ? this.el.closest('form') : null;
      } else {
        this.form = this.el.closest ? this.el.closest('form') : null;
      }
    }

    if (this.form) {
      this.onFormReset = function () {
        setTimeout(function () { self._handleFormReset(); }, 0);
      };
      this.form.addEventListener('reset', this.onFormReset);
    }

    /* `required` is a JS-only option as well as a native attribute. A native
       select can carry it directly; a mount-mode div needs a submit guard. */
    if (opts.required && this.native && this.native.tagName === 'SELECT' && !this.native.required) {
      this.native.required = true;
      this._nativeRequiredAdded = true;
    } else if (opts.required && !this.native && this.form) {
      this.onFormSubmit = function (event) {
        if (self.value_.length) return;
        event.preventDefault();
        self.setValidation('invalid');
        if (self.input && self.input.focus) self.input.focus();
        self.announce(self.opts.requiredText || 'Please select an option.');
      };
      this.form.addEventListener('submit', this.onFormSubmit);
    }
    return this.syncEl;
  };

  /* ---------------- initial value ---------------- */

  ZidanSelect.prototype._setInitialValue = function () {
    var opts = this.opts;
    var initial = opts.value;

    if (initial === null || initial === undefined) {
      if (this.native && this.native.tagName === 'SELECT') {
        initial = this.native.multiple
          ? Array.prototype.filter.call(this.native.options, function (o) { return o.selected; }).map(function (o) { return o.value; })
          : this.native.value;
      } else if (this.native) {
        initial = this.native.value;
      }
    }

    if (this.mode === 'tags') {
      var raw = initial;
      if (typeof raw === 'string' && raw && !Array.isArray(raw) && this.syncEl && this.syncEl.tagName !== 'SELECT') {
        raw = raw.split(opts.valueDelimiter);
      }
      toArray(raw).forEach(function (tag) { this._addTagObject(String(tag), { silent: true }); }, this);
      return;
    }

    if (initial === null || initial === undefined || initial === '') return;
    this._setValueInternal(initial, { silent: true });
  };

  ZidanSelect.prototype._handleFormReset = function () {
    var initial;
    if (this.native && this.native.tagName === 'SELECT') {
      initial = this.native.multiple
        ? Array.prototype.filter.call(this.native.options, function (o) { return o.selected; }).map(function (o) { return o.value; })
        : this.native.value;
    } else if (this.native) {
      initial = this.native.value;
    } else if (this.opts.value !== null && this.opts.value !== undefined) {
      initial = this.opts.value;
    }

    if (this.mode === 'tags') {
      this.value_ = [];
      toArray(initial).forEach(function (tag) { this._addTagObject(String(tag), { silent: true }); }, this);
      this._render();
      this._syncNative();
      return;
    }
    this._setValueInternal(initial, { silent: true });
    this._render();
  };

  /* ---------------- value helpers ---------------- */

  ZidanSelect.prototype._hasValue = function (value) {
    var needle = this.opts.caseSensitive ? String(value) : String(value).toLowerCase();
    for (var i = 0; i < this.value_.length; i += 1) {
      var current = this.opts.caseSensitive ? this.value_[i].value : this.value_[i].value.toLowerCase();
      if (current === needle) return true;
    }
    return false;
  };

  ZidanSelect.prototype._itemFor = function (value) {
    var needle = String(value);
    for (var i = 0; i < this.items.length; i += 1) {
      if (this.items[i].value === needle) return this.items[i];
    }
    for (var j = 0; j < this.value_.length; j += 1) {
      if (this.value_[j].value === needle) return this.value_[j];
    }
    return { value: needle, label: needle };
  };

  ZidanSelect.prototype._setValueInternal = function (input, config) {
    var cfg = config || {};
    var previous = this.getValue();
    var self = this;
    var values = toArray(input);
    var next = [];

    values.forEach(function (value) {
      if (value === null || value === undefined || value === '') return;
      if (typeof value === 'object') {
        next.push({ value: String(value.value !== undefined ? value.value : value.label), label: String(value.label !== undefined ? value.label : value.value), data: value.data });
        return;
      }
      var str = String(value);
      var match = null;
      for (var i = 0; i < self.items.length; i += 1) {
        if (self.items[i].value === str) { match = self.items[i]; break; }
      }
      next.push(match ? { value: match.value, label: match.label, data: match.data } : { value: str, label: str });
    });

    if (!this.opts.multiple && this.mode !== 'tags') next = next.slice(0, 1);
    this.value_ = next;
    /* a preset/manual invalid state is only cleared by a real value change, not
       by the initial value applied during construction */
    if (next.length && this.opts.validation === 'invalid' && !cfg.silent) this.opts.validation = null;
    this._render();
    this._syncNative();
    if (!cfg.silent) {
      var current = this.getValue();
      if (current !== previous && JSON.stringify(current) !== JSON.stringify(previous)) {
        this.emit('change', { value: current, previousValue: previous, instance: this });
        this.call('onChange', { value: current, previousValue: previous, instance: this });
      }
    }
    return this;
  };

  ZidanSelect.prototype._syncNative = function () {
    var sel = this.syncEl;
    if (!sel) return;
    var values = this.value_.map(function (v) { return v.value; });

    if (sel.tagName === 'SELECT') {
      var i;
      if (sel.multiple) {
        for (i = 0; i < sel.options.length; i += 1) {
          sel.options[i].selected = values.indexOf(sel.options[i].value) !== -1;
        }
        var existing = Array.prototype.map.call(sel.options, function (o) { return o.value; });
        values.forEach(function (value) {
          if (existing.indexOf(value) === -1) {
            var option = doc.createElement('option');
            option.value = value;
            option.textContent = value;
            option.selected = true;
            sel.appendChild(option);
          }
        });
      } else {
        var target = values[0];
        if (target === undefined) {
          sel.value = '';
        } else {
          var found = false;
          for (i = 0; i < sel.options.length; i += 1) {
            if (sel.options[i].value === target) { found = true; break; }
          }
          if (!found) {
            var newOption = doc.createElement('option');
            newOption.value = target;
            newOption.textContent = this._itemFor(target).label;
            sel.appendChild(newOption);
          }
          sel.value = target;
        }
      }
    } else {
      sel.value = (this.opts.multiple || this.mode === 'tags')
        ? values.join(this.opts.valueDelimiter)
        : (values[0] || '');
    }
  };

  /* ---------------- rendering ---------------- */

  ZidanSelect.prototype._render = function () {
    var opts = this.opts;
    var hasValue = this.value_.length > 0;

    this.root.classList.toggle('zs-root--has-value', hasValue);
    this.root.classList.toggle('zs-root--open', this.opened);
    this.root.classList.toggle('zs-root--disabled', !!this.disabled_);
    this.root.classList.toggle('zs-root--invalid', opts.validation === 'invalid');
    this.root.classList.toggle('zs-root--valid', opts.validation === 'valid');
    if (opts.validation === 'invalid') this.root.setAttribute('data-zs-validation', 'invalid');
    else if (opts.validation === 'valid') this.root.setAttribute('data-zs-validation', 'valid');
    else this.root.removeAttribute('data-zs-validation');
    if (opts.validation === 'invalid') this.input.setAttribute('aria-invalid', 'true');
    else if (opts.validation === 'valid') this.input.setAttribute('aria-invalid', 'false');
    else this.input.removeAttribute('aria-invalid');
    if (this.el.required || opts.required) this.input.setAttribute('aria-required', 'true');

    if (opts.validation === 'invalid') this.controlEl.classList.add('is-invalid');
    else this.controlEl.classList.remove('is-invalid');
    if (opts.validation === 'valid') this.controlEl.classList.add('is-valid');
    else this.controlEl.classList.remove('is-valid');
    this._toggleCustomClass(this.controlEl, 'invalid', opts.validation === 'invalid');

    this._renderChips();
    this._renderInputValue();

    var showClear = opts.clearable && hasValue && !this.disabled_;
    this.clearBtn.hidden = !showClear;
    this.clearBtn.tabIndex = showClear ? 0 : -1;

    this.input.disabled = !!this.disabled_;
    this.input.setAttribute('aria-expanded', String(this.opened));
    this.root.classList.toggle('zs-root--placeholder', !this.input.value && !hasValue);

    return this;
  };

  ZidanSelect.prototype._renderChips = function () {
    var self = this;
    var multi = this.mode === 'tags' || !!this.opts.multiple;
    var chips = this.chipsEl;

    chips.textContent = '';
    chips.hidden = !multi;
    if (!multi) return;

    this.value_.forEach(function (item, index) {
      var chip = el('span', 'zs-chip', { 'data-zs-index': index });
      if (self.framework === 'bootstrap') addClass(chip, 'badge rounded-pill');
      self._applyCustomClass(chip, 'chip');
      if (self.mode === 'tags' && self.opts.reorderable) {
        chip.setAttribute('draggable', 'true');
        chip.setAttribute('tabindex', '0');
        chip.setAttribute('title', 'Drag to reorder — or Alt+Left/Right');
        addClass(chip, 'zs-chip--reorderable');
      } else if (self.mode === 'tags' && self.opts.editable) {
        chip.setAttribute('tabindex', '0');
      }
      if (self.mode === 'tags' && self.opts.editable) {
        chip.setAttribute('title', 'Double-click to edit');
        addClass(chip, 'zs-chip--editable');
      }

      var labelNode;
      var custom = typeof self.opts.renderTag === 'function' && self.mode === 'tags'
        ? self.opts.renderTag({ value: item.value, label: item.label }, { index: index, instance: self, disabled: self.disabled_ })
        : null;

      if (self.mode === 'select' && typeof self.opts.renderSelected === 'function') {
        custom = self.opts.renderSelected({ value: item.value, label: item.label }, { index: index, instance: self });
      }

      if (custom) {
        if (isElement(custom)) {
          labelNode = custom;
          chip.appendChild(labelNode);
        } else {
          var holder = el('span', 'zs-chip-label');
          holder.innerHTML = String(custom);
          chip.appendChild(holder);
        }
      } else {
        labelNode = el('span', 'zs-chip-label', null, item.label);
        chip.appendChild(labelNode);
      }

      var removeBtn = el('button', 'zs-chip-remove', {
        type: 'button',
        'aria-label': 'Remove ' + item.label,
        title: 'Remove ' + item.label,
        'data-zs-remove': index
      });
      removeBtn.innerHTML = '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true" focusable="false"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      self._applyCustomClass(removeBtn, 'chipRemove');
      chip.appendChild(removeBtn);
      chips.appendChild(chip);
    });

    this.root.classList.toggle('zs-root--has-value', this.value_.length > 0);
  };

  ZidanSelect.prototype._renderInputValue = function () {
    var single = this.mode !== 'tags' && !this.opts.multiple;
    if (!single) {
      this.input.placeholder = this.value_.length ? '' : (this.opts.placeholder || '');
      if (this.opened) {
        this.input.value = this.query;
      } else {
        this.input.value = '';
      }
      return;
    }

    if (this.opened && this.opts.searchable) {
      this.input.value = this.query;
      this.input.placeholder = this.opts.placeholder || '';
      return;
    }
    if (this.opened && !this.opts.searchable) {
      this.input.value = this.value_.length ? this.value_[0].label : '';
      this.input.placeholder = this.opts.placeholder || '';
      return;
    }
    this.input.value = this.value_.length ? this.value_[0].label : '';
    this.input.placeholder = this.opts.placeholder || '';

  };

  /* ---------------- dropdown ---------------- */

  ZidanSelect.prototype._sourceItems = function () {
    if (this.mode === 'tags') return this.suggestions || [];
    if (typeof this.opts.fetchOptions === 'function' && this.asyncItems) return this.asyncItems;
    return this.items;
  };

  /* Diacritic folding: "Cafe" matches "Café", "Zurich" matches "Zürich".
     NFKD + combining-mark strip keeps the comparison length stable for the
     common Latin cases; highlight() falls back when it is not. */
  function foldText(value, keepCase) {
    var text = String(value === null || value === undefined ? '' : value);
    if (text.normalize) {
      try { text = text.normalize('NFKD').replace(/[̀-ͯ]/g, ''); } catch (error) { /* keep text */ }
    }
    return keepCase ? text : text.toLowerCase();
  }

  ZidanSelect.prototype._visibleItems = function () {
    var self = this;
    var query = this.query.trim();
    var source = this._sourceItems();
    var isCaseSensitive = !!this.opts.caseSensitive;
    var accent = !!this.opts.accentInsensitive;
    var remote = typeof this.opts.fetchOptions === 'function' && !!this.asyncItems;

    if (!query) return source.slice();
    // the server already filtered this page; only an explicit filterOption re-checks it
    if (remote && typeof self.opts.filterOption !== 'function') return source.slice();

    var normalize = function (value) {
      return accent ? foldText(value, isCaseSensitive) : (isCaseSensitive ? String(value) : String(value).toLowerCase());
    };
    var needle = normalize(query);

    return source.filter(function (item) {
      if (typeof self.opts.filterOption === 'function') {
        return !!self.opts.filterOption(item, query, {
          instance: self,
          mode: self.mode,
          caseSensitive: isCaseSensitive,
          selected: self._hasValue(item.value)
        });
      }
      if (normalize(item.label).indexOf(needle) !== -1) return true;
      if (self.opts.searchValues && normalize(item.value).indexOf(needle) !== -1) return true;
      return false;
    });
  };

  ZidanSelect.prototype._virtualWindow = function (items, scrollOffset, viewportOverride) {
    var setting = this.opts.virtual;
    var threshold;
    if (setting === true) threshold = 1;
    else if (typeof setting === 'number') threshold = setting;
    else if (setting === 'auto') threshold = this.opts.virtualThreshold || 150;
    else return null;
    /* custom row renderers and paged lists can change row heights / append
       footers, so only flat, fully-local lists are windowed */
    if (this.hasMore || typeof this.opts.renderOption === 'function') return null;
    if (items.length < threshold) return null;
    for (var g = 0; g < items.length; g += 1) {
      if (items[g].group) return null;
    }
    var viewport = typeof viewportOverride === 'number' ? viewportOverride : this.dropdown.clientHeight;
    if (!viewport) return null;
    /* opening animations and re-renders measure a shrunken box; the configured
       cap is the height the list will settle at, so it must cover the viewport */
    if (this.opts.maxDropdownHeight) viewport = Math.max(viewport, this.opts.maxDropdownHeight);
    var rowHeight = this.opts.itemHeight || this._rowHeight || 38;
    var pad = 4;
    var count = Math.max(1, Math.ceil(viewport / rowHeight));
    /* the caller clears the list before rendering, which resets the live
       scrollTop, so re-renders must pass the position they saved first */
    var offset = typeof scrollOffset === 'number' ? scrollOffset : this.dropdown.scrollTop;
    var start = Math.max(0, Math.floor(offset / rowHeight) - pad);
    /* filtering can shrink the list under an old scroll position; clamping keeps
       the window populated instead of slicing past the end */
    start = Math.min(start, Math.max(0, items.length - (count + pad * 2)));
    var end = Math.min(items.length, start + count + pad * 2);
    return {
      start: start,
      end: end,
      top: start * rowHeight,
      bottom: (items.length - end) * rowHeight,
      rowHeight: rowHeight
    };
  };

  /* Keyboard navigation must move the scroll position itself: the window is
     derived from scrollTop, so a far jump (End, type-ahead) would otherwise
     render a slice that does not contain the new active row. */
  ZidanSelect.prototype._revealActiveRow = function () {
    if (!this._virtualState || this.activeIndex < 0) return;
    var rowHeight = this._virtualState.rowHeight;
    var viewport = this.dropdown.clientHeight;
    if (!viewport) return;
    if (this.opts.maxDropdownHeight) viewport = Math.max(viewport, this.opts.maxDropdownHeight);
    var top = this.activeIndex * rowHeight;
    var current = this.dropdown.scrollTop;
    if (top < current) this.dropdown.scrollTop = top;
    else if (top + rowHeight > current + viewport) this.dropdown.scrollTop = top + rowHeight - viewport;
  };

  ZidanSelect.prototype._virtualSpacer = function (height) {
    var spacer = el('div', 'zs-virtual-space', { 'aria-hidden': 'true' });
    spacer.style.height = Math.max(0, height) + 'px';
    return spacer;
  };

  ZidanSelect.prototype._labelNode = function (item, query) {
    var label = el('span', 'zs-option-label');
    var text = item.label === null || item.label === undefined ? '' : String(item.label);
    if (!this.opts.highlightMatches || !query) {
      label.textContent = text;
      return label;
    }
    var folded = foldText(text);
    var needle = foldText(query);
    var at = folded.length === text.length ? folded.indexOf(needle) : -1;
    if (at === -1) at = text.toLowerCase().indexOf(String(query).toLowerCase());
    if (at === -1 || !needle) {
      label.textContent = text;
      return label;
    }
    label.appendChild(doc.createTextNode(text.slice(0, at)));
    label.appendChild(el('mark', 'zs-match', null, text.slice(at, at + String(query).length)));
    label.appendChild(doc.createTextNode(text.slice(at + String(query).length)));
    return label;
  };

  ZidanSelect.prototype._renderDropdown = function () {
    var self = this;
    if (!this.opened) return;

    var scrollTop = this.dropdown.scrollTop;
    var viewport = this.dropdown.clientHeight;
    this.dropdown.textContent = '';
    this.rendered = [];
    this._virtualState = null;

    if (this.loading) {
      var loading = el('div', 'zs-state zs-state--loading', { role: 'status' });
      loading.appendChild(el('span', 'zs-spinner', { 'aria-hidden': 'true' }));
      loading.appendChild(el('span', 'zs-state-text', null, this.opts.loadingText));
      this.dropdown.appendChild(loading);
    } else if (this.error) {
      var errorEl = el('div', 'zs-state zs-state--error', { role: 'status' }, this.error.message || 'Something went wrong.');
      this.dropdown.appendChild(errorEl);
    } else {
      var items = this._visibleItems();

      if (!items.length) {
        var emptyText = this.query ? this.opts.noResultsText : this.opts.emptyText;
        this.dropdown.appendChild(el('div', 'zs-state zs-state--empty', { role: 'status' }, emptyText));
        this.emit('no-results', { query: this.query, instance: this });
      } else {
        var virtualWindow = self._virtualWindow(items, scrollTop, viewport);
        var firstIndex = virtualWindow ? virtualWindow.start : 0;
        var lastIndex = virtualWindow ? virtualWindow.end : items.length;
        var lastGroup = null;
        var groupWrap = null;
        var groupSeq = 0;
        /* build the whole list off-document and insert it once: appending each
           option to the live dropdown forced a layout per row on large lists */
        var fragment = doc.createDocumentFragment();

        if (virtualWindow && virtualWindow.top > 0) {
          fragment.appendChild(self._virtualSpacer(virtualWindow.top));
        }

        items.slice(firstIndex, lastIndex).forEach(function (item, offset) {
          var index = firstIndex + offset;

          if (!virtualWindow) {
            if (item.group && item.group !== lastGroup) {
              groupSeq += 1;
              var groupId = self.id + '-grp-' + groupSeq;
              groupWrap = el('div', 'zs-group', { role: 'group', 'aria-labelledby': groupId });
              groupWrap.appendChild(el('div', 'zs-group-label', { id: groupId }, item.group));
              fragment.appendChild(groupWrap);
              lastGroup = item.group;
            } else if (!item.group) {
              groupWrap = null;
              lastGroup = null;
            }
          }

          var selected = self._hasValue(item.value);
          var option = el('div', 'zs-option', {
            role: 'option',
            id: self.id + '-opt-' + index,
            'data-zs-option': index
          });
          option.setAttribute('aria-selected', String(selected));
          if (virtualWindow) {
            option.setAttribute('aria-setsize', String(items.length));
            option.setAttribute('aria-posinset', String(index + 1));
          }
          if (item.disabled) {
            option.setAttribute('aria-disabled', 'true');
            option.classList.add('zs-option--disabled');
          }
          if (selected) option.classList.add('zs-option--selected');
          self._applyCustomClass(option, 'option');
          if (selected) self._applyCustomClass(option, 'selected');
          if (item.disabled) self._applyCustomClass(option, 'disabled');

          var content = null;
          if (typeof self.opts.renderOption === 'function') {
            content = self.opts.renderOption(item, {
              index: index,
              selected: selected,
              active: index === self.activeIndex,
              query: self.query,
              instance: self
            });
          }

          if (content && isElement(content)) {
            option.appendChild(content);
          } else if (content !== null && content !== undefined && content !== '') {
            option.innerHTML = String(content);
          } else {
            option.appendChild(self._labelNode(item, self.query));
          }

          if (index === self.activeIndex) {
            option.classList.add('zs-option--active');
            self._applyCustomClass(option, 'active');
          }

          self.rendered[index] = { element: option, item: item, index: index };
          (groupWrap || fragment).appendChild(option);
        });

        if (virtualWindow && virtualWindow.bottom > 0) {
          fragment.appendChild(self._virtualSpacer(virtualWindow.bottom));
        }
        self.dropdown.appendChild(fragment);
        self._virtualState = virtualWindow;
      }

      if (this.hasMore) {
        var more = el('button', 'zs-more', { type: 'button' });
        if (this.fetchingMore) {
          more.appendChild(el('span', 'zs-spinner', { 'aria-hidden': 'true' }));
          more.appendChild(el('span', null, null, this.opts.loadingText || 'Loading…'));
          more.disabled = true;
          more.setAttribute('aria-busy', 'true');
        } else {
          more.textContent = this.loadMoreError || this.opts.loadMoreText;
          if (this.loadMoreError) more.classList.add('zs-more--error');
        }
        this.dropdown.appendChild(more);
      }
    }

    if (this._virtualState) {
      var firstOption = this.dropdown.querySelector('.zs-option');
      if (firstOption && firstOption.offsetHeight && !this.opts.itemHeight) {
        this._rowHeight = firstOption.offsetHeight;
      }
    }

    this.dropdown.scrollTop = scrollTop;
    this._updateActiveDescendant(!!this._virtualState);
    if (this.opened) this._position();
  };

  ZidanSelect.prototype._updateActiveDescendant = function (scroll) {
    var active = this.rendered[this.activeIndex];
    if (active) {
      this.input.setAttribute('aria-activedescendant', active.element.id);
      if (scroll !== false) {
        var elTop = active.element.offsetTop;
        var elBottom = elTop + active.element.offsetHeight;
        if (elTop < this.dropdown.scrollTop) this.dropdown.scrollTop = elTop - 4;
        else if (elBottom > this.dropdown.scrollTop + this.dropdown.clientHeight) {
          this.dropdown.scrollTop = elBottom - this.dropdown.clientHeight + 4;
        }
      }
    } else {
      this.input.removeAttribute('aria-activedescendant');
    }
  };

  ZidanSelect.prototype._position = function () {
    if (!this.opened) return;
    var rect = this.controlEl.getBoundingClientRect();
    var viewport = global.innerHeight || doc.documentElement.clientHeight;
    var spaceBelow = viewport - rect.bottom - 12;
    var spaceAbove = rect.top - 12;
    var dropUp = spaceBelow < 160 && spaceAbove > spaceBelow;

    this.root.classList.toggle('zs-root--dropup', dropUp);
    var available = dropUp ? spaceAbove : spaceBelow;
    var maxHeight = clamp(available, 120, this.opts.maxDropdownHeight || 280);
    this.dropdown.style.maxHeight = Math.max(120, maxHeight) + 'px';

    var width = rect.width;
    this.dropdown.style.minWidth = width + 'px';
    if (this.root.classList.contains('zs-root--mount')) {
      this.dropdown.style.left = '0px';
      this.dropdown.style.right = '0px';
    }
  };

  /* ---------------- open / close ---------------- */

  ZidanSelect.prototype.open = function () {
    if (this.destroyed || this.disabled_ || this.opened) return this;

    this.opened = true;
    this.query = '';
    this.activeIndex = -1;
    this.loadMoreError = null;
    this.fetchingMore = false;

    this.root.classList.add('zs-root--open');
    this.dropdown.setAttribute('data-zs-visible', 'true');
    this._render();
    this._renderDropdown();
    this._position();
    this.emit('open', { instance: this });
    this.call('onOpen', { instance: this });

    if (typeof this.opts.fetchOptions === 'function' && (!this.asyncItems || this.asyncQuery !== '')) {
      this._fetch('');
    } else if (this.mode !== 'tags') {
      /* Opening with the keyboard or a click should start on the current
         selection, not on the placeholder. Otherwise ArrowDown + Enter can
         clear a value the user already chose. */
      var active = -1;
      var items = this._visibleItems();
      for (var i = 0; i < items.length; i += 1) {
        if (!items[i].disabled && this._hasValue(items[i].value)) { active = i; break; }
      }
      if (active === -1) active = this._firstEnabledIndex();
      if (active !== -1) {
        this.activeIndex = active;
        this._renderDropdown();
      }
    }
    if (this.opts.searchable && !this.disabled_) {
      try {
        this.input.select();
      } catch (err) {
        this.input.focus();
      }
    }
    var announceItems = this._visibleItems();
    this.announce(announceItems.length + ' option' + (announceItems.length === 1 ? '' : 's') + ' available');
    return this;
  };

  ZidanSelect.prototype.close = function () {
    if (this.destroyed || !this.opened) return this;
    this.opened = false;
    this.root.classList.remove('zs-root--open');
    this.dropdown.removeAttribute('data-zs-visible');
    this.activeIndex = -1;
    this.query = '';
    if (typeof this.opts.fetchOptions === 'function') {
      if (this.asyncController) {
        this.asyncController.abort();
        this.asyncController = null;
      }
      this.loading = false;
      this.fetchingMore = false;
      this.loadMoreError = null;
    }
    this._render();
    this.emit('close', { instance: this });
    this.call('onClose', { instance: this });
    return this;
  };

  ZidanSelect.prototype.toggle = function () {
    return this.opened ? this.close() : this.open();
  };

  ZidanSelect.prototype._firstEnabledIndex = function () {
    var items = this._visibleItems();
    for (var i = 0; i < items.length; i += 1) {
      if (!items[i].disabled) return i;
    }
    return -1;
  };

  /* ---------------- selection ---------------- */

  ZidanSelect.prototype._selectRendered = function (index) {
    var entry = this.rendered[index];
    if (!entry || entry.item.disabled) return false;
    this._selectItem(entry.item);
    return true;
  };

  ZidanSelect.prototype._selectItem = function (item) {
    if (!item || item.disabled) return this;
    var previous = this.getValue();

    if (this.mode === 'tags') {
      this.addTag(item.label);
      this.query = '';
      this._renderDropdown();
      return this;
    }

    if (this.mode === 'combobox' && this.opts.allowFreeText) {
      this._setValueInternal([item.value]);
    } else if (this.opts.multiple) {
      if (this._hasValue(item.value)) {
        this.value_ = this.value_.filter(function (v) { return v.value !== item.value; });
        this._render();
        this._syncNative();
        var current = this.getValue();
        if (JSON.stringify(current) !== JSON.stringify(previous)) {
          this.emit('deselect', { value: current, previousValue: previous, item: item, instance: this });
          this.call('onDeselect', { value: current, previousValue: previous, item: item, instance: this });
          this.emit('change', { value: current, previousValue: previous, instance: this });
          this.call('onChange', { value: current, previousValue: previous, instance: this });
        }
        this._renderDropdown();
        return this;
      }
      this._setValueInternal(this.value_.concat([item]));
    } else {
      this._setValueInternal([item]);
    }

    this.emit('select', { value: this.getValue(), item: item, instance: this });
    this.call('onSelect', { value: this.getValue(), item: item, instance: this });

    var closeOnSelect = this.opts.closeOnSelect === null ? !this.opts.multiple : this.opts.closeOnSelect;
    if (closeOnSelect) this.close();
    else if (this.opened) this._renderDropdown();
    return this;
  };

  /* ---------------- async loading ---------------- */

  ZidanSelect.prototype._cacheKey = function (query, page) {
    return query + '\u0000' + page;
  };

  ZidanSelect.prototype._cacheGet = function (query, page) {
    if (!this.opts.cacheResults) return null;
    var key = this._cacheKey(query, page);
    var entry = this._fetchCache[key];
    if (!entry) return null;
    var index = this._cacheKeys.indexOf(key);
    if (index !== -1) {
      this._cacheKeys.splice(index, 1);
      this._cacheKeys.push(key);
    }
    return entry;
  };

  ZidanSelect.prototype._cacheSet = function (query, page, entry) {
    if (!this.opts.cacheResults) return;
    var key = this._cacheKey(query, page);
    this._fetchCache[key] = entry;
    var index = this._cacheKeys.indexOf(key);
    if (index !== -1) this._cacheKeys.splice(index, 1);
    this._cacheKeys.push(key);
    var limit = ZidanSelect.cacheLimit || 50;
    while (this._cacheKeys.length > limit) {
      delete this._fetchCache[this._cacheKeys.shift()];
    }
  };

  ZidanSelect.prototype.clearCache = function () {
    this._fetchCache = Object.create(null);
    this._cacheKeys = [];
    return this;
  };

  ZidanSelect.prototype._readFetchPayload = function (result, page, pageSize) {
    var rows = result;
    var hasMore = false;
    if (result && !Array.isArray(result) && typeof result === 'object') {
      rows = result.items || result.options || result.results || [];
      if (result.hasMore !== undefined) {
        hasMore = !!result.hasMore;
      } else if (result.total !== undefined && pageSize > 0) {
        hasMore = (page + 1) * pageSize < Number(result.total);
      } else if (pageSize > 0) {
        hasMore = toArray(rows).length >= pageSize;
      }
    } else if (pageSize > 0) {
      hasMore = toArray(rows).length >= pageSize;
    }
    return { items: this._normalizeItems(rows), hasMore: hasMore };
  };

  ZidanSelect.prototype._applyCachedPage = function (query, page, append) {
    var cached = this._cacheGet(query, page);
    if (!cached) return false;
    this.loading = false;
    this.fetchingMore = false;
    this.loadMoreError = null;
    this.error = null;
    this.asyncQuery = query;
    this.asyncPage = page;
    this.asyncItems = append ? (this.asyncItems || []).concat(cached.items) : cached.items.slice();
    this.hasMore = !!cached.hasMore;
    if (!append) this.activeIndex = -1;
    this._renderDropdown();
    return true;
  };

  /* page 0 replaces the result set; later pages append (remote pagination) */
  ZidanSelect.prototype._fetch = function (query, page, append) {
    var self = this;
    if (typeof this.opts.fetchOptions !== 'function') return Promise.resolve([]);
    query = query === undefined || query === null ? '' : String(query);
    page = page === undefined || page === null ? 0 : parseInt(page, 10) || 0;
    append = !!append;
    if (append && (this.loading || this.fetchingMore || !this.hasMore)) return Promise.resolve([]);

    var cached = this._cacheGet(query, page);
    if (cached && (append ? this.hasMore : true)) {
      if (this.asyncController) this.asyncController.abort();
      this.asyncController = null;
      this._applyCachedPage(query, page, append);
      return Promise.resolve(this._visibleItems());
    }

    if (this.asyncController) this.asyncController.abort();
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.asyncController = controller;
    this.loading = !append;
    this.fetchingMore = append;
    this.error = null;
    this.loadMoreError = null;
    if (!append) {
      this.hasMore = false;
      this.asyncPage = 0;
      this.announce(this.opts.loadingText);
    }
    this._renderDropdown();

    var settleFetch;
    var fetchPromise = new Promise(function (resolve) { settleFetch = resolve; });
    if (controller && controller.signal.addEventListener) {
      controller.signal.addEventListener('abort', function () { settleFetch([]); });
    }

    if (append) {
      this.emit('load-more', { page: page, query: query, instance: this });
      this.call('onLoadMore', { page: page, query: query, instance: this });
    }

    var pageSize = this.opts.fetchPageSize > 0 ? this.opts.fetchPageSize : 0;
    var done = function (result) {
      if (controller && controller.signal.aborted) return;
      self.loading = false;
      self.fetchingMore = false;
      self.loadMoreError = null;
      self.error = null;
      var payload = self._readFetchPayload(result, page, pageSize);
      self.asyncQuery = query;
      self.asyncPage = page;
      self.asyncItems = append ? (self.asyncItems || []).concat(payload.items) : payload.items;
      self.hasMore = payload.hasMore;
      self._cacheSet(query, page, { items: payload.items, hasMore: payload.hasMore });
      if (!append) self.activeIndex = -1;
      self._renderDropdown();
      var count = self._visibleItems().length;
      self.announce(count + ' result' + (count === 1 ? '' : 's'));
      settleFetch(self._visibleItems());
    };
    var fail = function (err) {
      if (err && err.name === 'AbortError') {
        settleFetch([]);
        return;
      }
      if (controller && controller.signal.aborted) {
        settleFetch([]);
        return;
      }
      var message = (err && err.message) || 'Unable to load options.';
      self.loading = false;
      self.fetchingMore = false;
      if (append) self.loadMoreError = message;
      else self.error = { message: message };
      self.emit('error', { error: err, message: message, instance: self });
      self.call('onError', { error: err, message: message, instance: self });
      self._renderDropdown();
      settleFetch([]);
    };

    try {
      var result = this.opts.fetchOptions(query, controller ? controller.signal : undefined, {
        page: page,
        pageSize: pageSize,
        append: append,
        instance: this
      });
      if (result && typeof result.then === 'function') {
        result.then(done).catch(fail);
      } else {
        done(result);
      }
    } catch (err) {
      fail(err);
    }
    return fetchPromise;
  };

  ZidanSelect.prototype.loadMore = function () {
    if (typeof this.opts.fetchOptions !== 'function') return this;
    if (this.loading || this.fetchingMore || !this.hasMore) return this;
    return this._fetch(this.asyncQuery || this.query || '', this.asyncPage + 1, true);
  };

  ZidanSelect.prototype.hasMoreResults = function () {
    return !!this.hasMore;
  };

  ZidanSelect.prototype.getAsyncState = function () {
    return {
      query: this.asyncQuery,
      page: this.asyncPage,
      hasMore: !!this.hasMore,
      loading: !!this.loading,
      fetchingMore: !!this.fetchingMore,
      error: this.error ? this.error.message : null
    };
  };

  ZidanSelect.prototype.refreshOptions = function () {
    this.clearCache();
    if (typeof this.opts.fetchOptions !== 'function') return this;
    this.asyncItems = null;
    this.asyncQuery = '';
    this.asyncPage = 0;
    this.hasMore = false;
    if (this.opened) return this._fetch(this.query, 0, false);
    return this;
  };

  /* ---------------- tags ---------------- */

  ZidanSelect.prototype._tagError = function (message) {
    this.announce(message);
    var detail = { error: new Error(message), message: message, instance: this };
    this.emit('error', detail);
    this.call('onError', detail);
    this.root.classList.add('zs-root--shake');
    var rootEl = this.root;
    setTimeout(function () { rootEl.classList.remove('zs-root--shake'); }, 320);
  };

  ZidanSelect.prototype._addTagObject = function (rawValue, config) {
    var cfg = config || {};
    var opts = this.opts;
    var raw = String(rawValue === null || rawValue === undefined ? '' : rawValue).trim();
    if (!raw) return false;

    if (this.value_.length >= opts.maxTags) {
      if (!cfg.silent) this._tagError('You can add up to ' + opts.maxTags + ' tags.');
      return false;
    }
    if (raw.length < opts.minTagLength) {
      if (!cfg.silent) this._tagError('Tags need at least ' + opts.minTagLength + ' character' + (opts.minTagLength === 1 ? '' : 's') + '.');
      return false;
    }
    if (raw.length > opts.maxTagLength) {
      if (!cfg.silent) this._tagError('Tags can be at most ' + opts.maxTagLength + ' characters.');
      return false;
    }
    if (this._hasValue(raw)) {
      if (!cfg.silent) this._tagError('"' + raw + '" is already added.');
      return false;
    }

    /* allowFreeText: false limits tags to the supplied option/suggestion list */
    if (this.mode === 'tags' && !opts.allowFreeText) {
      var pool = this.suggestions && this.suggestions.length ? this.suggestions : this.items;
      var needle = opts.caseSensitive ? raw : raw.toLowerCase();
      var listed = false;
      for (var s = 0; s < pool.length; s += 1) {
        var itemValue = opts.caseSensitive ? String(pool[s].value) : String(pool[s].value).toLowerCase();
        var itemLabel = opts.caseSensitive ? String(pool[s].label) : String(pool[s].label).toLowerCase();
        if (itemValue === needle || itemLabel === needle) { listed = true; break; }
      }
      if (!listed) {
        if (!cfg.silent) this._tagError('"' + raw + '" is not in the list.');
        return false;
      }
    }

    var formatted = raw;
    if (typeof opts.formatTag === 'function') {
      var formattedResult = opts.formatTag(raw, { instance: this, tags: this.getTags() });
      if (typeof formattedResult === 'string' && formattedResult) formatted = formattedResult;
    }

    if (typeof opts.validateTag === 'function') {
      var validation = opts.validateTag(formatted, this.getTags(), { instance: this });
      if (validation === false) {
        if (!cfg.silent) this._tagError('"' + formatted + '" is not allowed.');
        return false;
      }
      if (typeof validation === 'string') {
        if (!cfg.silent) this._tagError(validation);
        return false;
      }
    }

    var tag = { value: formatted, label: formatted };
    this.value_.push(tag);
    this.query = '';
    if (this.opts.validation === 'invalid') this.opts.validation = null;

    if (!cfg.silent) {
      this._render();
      this._syncNative();
      if (this.opened) this._renderDropdown();
      this.announce(formatted + ' added. ' + this.value_.length + ' tag' + (this.value_.length === 1 ? '' : 's') + ' total.');
      this.emit('tag-add', { tag: formatted, value: this.getTags(), instance: this });
      this.call('onTagAdd', { tag: formatted, value: this.getTags(), instance: this });
      this.emit('change', { value: this.getTags(), instance: this });
      this.call('onChange', { value: this.getTags(), instance: this });
    }
    return true;
  };

  ZidanSelect.prototype.addTag = function (tag) {
    /* _addTagObject already renders, syncs and re-renders the dropdown when the
       tag is accepted, so repeating those calls duplicated all of that work */
    return this._addTagObject(tag, {});
  };

  ZidanSelect.prototype.removeTag = function (tagOrIndex) {
    var index = typeof tagOrIndex === 'number'
      ? tagOrIndex
      : this.value_.findIndex(function (tag) {
        return String(tag.value) === String(tagOrIndex) || String(tag.label) === String(tagOrIndex);
      });

    if (index < 0 || index >= this.value_.length) return false;
    var removed = this.value_.splice(index, 1)[0];

    this._render();
    this._syncNative();
    if (this.opened) this._renderDropdown();
    this.announce(removed.label + ' removed. ' + this.value_.length + ' tag' + (this.value_.length === 1 ? '' : 's') + ' remaining.');
    this.emit('tag-remove', { tag: removed.value, value: this.getTags(), instance: this });
    this.call('onTagRemove', { tag: removed.value, value: this.getTags(), instance: this });
    this.emit('change', { value: this.getTags(), instance: this });
    this.call('onChange', { value: this.getTags(), instance: this });
    this.input.focus();
    return true;
  };

  ZidanSelect.prototype.getTags = function () {
    return this.value_.map(function (tag) { return tag.value; });
  };

  ZidanSelect.prototype.getSelectedItems = function () {
    return this.value_.map(function (item) {
      return { value: item.value, label: item.label };
    });
  };

  /* multiple-select helpers: they operate on every non-disabled item, not
     only on the rows currently matching a search query */
  ZidanSelect.prototype.selectAll = function (config) {
    if (!this.opts.multiple || this.mode === 'tags') return this;
    var self = this;
    var values = this.value_.map(function (item) { return item.value; });
    this.items.forEach(function (item) {
      if (!item.disabled && !self._hasValue(item.value)) values.push(item.value);
    });
    return this.setValue(values, config);
  };

  ZidanSelect.prototype.deselectAll = function (config) {
    return this.clear(config);
  };

  ZidanSelect.prototype.toggleAll = function (config) {
    if (!this.opts.multiple || this.mode === 'tags') return this;
    return this.areAllSelected() ? this.deselectAll(config) : this.selectAll(config);
  };

  ZidanSelect.prototype.areAllSelected = function () {
    if (!this.opts.multiple || this.mode === 'tags') return false;
    var self = this;
    var selectable = this.items.filter(function (item) { return !item.disabled; });
    if (!selectable.length) return false;
    return selectable.every(function (item) { return self._hasValue(item.value); });
  };

  ZidanSelect.prototype.moveTag = function (from, to) {
    if (this.mode !== 'tags') return false;
    var fromIndex = typeof from === 'number' ? from : this.value_.findIndex(function (tag) {
      return String(tag.value) === String(from) || String(tag.label) === String(from);
    });
    var toIndex = parseInt(to, 10);
    if (fromIndex < 0 || fromIndex >= this.value_.length || isNaN(toIndex)) return false;
    toIndex = Math.max(0, Math.min(this.value_.length - 1, toIndex));
    if (fromIndex === toIndex) return false;
    var moved = this.value_.splice(fromIndex, 1)[0];
    this.value_.splice(toIndex, 0, moved);
    this._render();
    this._syncNative();
    if (this.opened) this._renderDropdown();
    this.announce(moved.label + ' moved to position ' + (toIndex + 1) + '.');
    this.emit('tag-move', {
      tag: moved.value, from: fromIndex, to: toIndex, value: this.getTags(), instance: this
    });
    this.call('onTagMove', {
      tag: moved.value, from: fromIndex, to: toIndex, value: this.getTags(), instance: this
    });
    this.emit('change', { value: this.getTags(), instance: this });
    this.call('onChange', { value: this.getTags(), instance: this });
    return true;
  };

  ZidanSelect.prototype.editTag = function (tagOrIndex, label) {
    if (this.mode !== 'tags') return false;
    var index = typeof tagOrIndex === 'number'
      ? tagOrIndex
      : this.value_.findIndex(function (tag) {
        return String(tag.value) === String(tagOrIndex) || String(tag.label) === String(tagOrIndex);
      });
    if (index < 0 || index >= this.value_.length) return false;
    var next = String(label === null || label === undefined ? '' : label).trim();
    var tag = this.value_[index];
    if (!next || next === tag.label) return false;
    if (next.length < this.opts.minTagLength) {
      this._tagError('Tags need at least ' + this.opts.minTagLength + ' character' + (this.opts.minTagLength === 1 ? '' : 's') + '.');
      return false;
    }
    if (next.length > this.opts.maxTagLength) {
      this._tagError('Tags can be at most ' + this.opts.maxTagLength + ' characters.');
      return false;
    }
    var duplicate = this.value_.some(function (item, at) {
      if (at === index) return false;
      return this.opts.caseSensitive
        ? String(item.value) === next
        : String(item.value).toLowerCase() === next.toLowerCase();
    }, this);
    if (duplicate) {
      this._tagError('"' + next + '" is already added.');
      return false;
    }
    if (typeof this.opts.formatTag === 'function') {
      var formattedEdit = this.opts.formatTag(next, { instance: this, tags: this.getTags() });
      if (typeof formattedEdit === 'string' && formattedEdit) next = formattedEdit;
    }
    if (typeof this.opts.validateTag === 'function') {
      var validation = this.opts.validateTag(next, this.getTags(), { instance: this });
      if (validation === false) {
        this._tagError('"' + next + '" is not allowed.');
        return false;
      }
      if (typeof validation === 'string') {
        this._tagError(validation);
        return false;
      }
    }
    var previous = tag.label;
    tag.label = next;
    /* keep a matching source option in step so the next render does not revert */
    for (var i = 0; i < this.items.length; i += 1) {
      if (String(this.items[i].value) === String(tag.value)) {
        this.items[i].label = next;
        break;
      }
    }
    if (this.syncEl && this.syncEl.tagName === 'SELECT') {
      for (var j = 0; j < this.syncEl.options.length; j += 1) {
        if (String(this.syncEl.options[j].value) === String(tag.value)) {
          this.syncEl.options[j].textContent = next;
          break;
        }
      }
    }
    this._render();
    if (this.opened) this._renderDropdown();
    this.announce(next + ' renamed from ' + previous + '.');
    this.emit('tag-edit', {
      tag: tag.value, label: next, previousLabel: previous, index: index, instance: this
    });
    this.call('onTagEdit', {
      tag: tag.value, label: next, previousLabel: previous, index: index, instance: this
    });
    return true;
  };

  ZidanSelect.prototype._startTagEdit = function (index, chip) {
    var self = this;
    if (!this.opts.editable || this._editingTag || !chip) return this;
    var item = this.value_[index];
    if (!item) return this;
    var input = el('input', 'zs-chip-edit', { type: 'text', 'aria-label': 'Edit tag label' });
    input.value = item.label;
    if (this.opts.maxTagLength !== Infinity) input.maxLength = this.opts.maxTagLength;
    var labelNode = chip.querySelector('.zs-chip-label');
    if (labelNode) chip.replaceChild(input, labelNode);
    else chip.insertBefore(input, chip.firstChild);
    this._editingTag = true;
    var finish = function (save) {
      if (!self._editingTag) return;
      self._editingTag = false;
      if (save) {
        if (!self.editTag(index, input.value)) self._render();
      } else {
        self._render();
      }
    };
    input.focus();
    try { input.select(); } catch (err) { /* older engines */ }
    /* ZidanSelect#on() is the public custom-event API, not a DOM binder. */
    input.addEventListener('pointerdown', function (event) { event.stopPropagation(); });
    input.addEventListener('click', function (event) { event.stopPropagation(); });
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        finish(true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      }
    });
    input.addEventListener('blur', function () { finish(true); });
    return this;
  };

  /* ---------------- keyboard ---------------- */

  ZidanSelect.prototype._onKeyDown = function (event) {
    if (this.destroyed) return;
    var key = event.key;
    var items = this._visibleItems();

    /* Space opens a closed combobox/listbox (WAI-ARIA), unless the user is
       already typing a search or tag query in an open control. */
    if ((key === ' ' || key === 'Spacebar') && !this.opened) {
      event.preventDefault();
      this.open();
      return;
    }

    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!this.opened) {
        this.open();
        return;
      }
      if (!items.length) return;
      var step = key === 'ArrowDown' ? 1 : -1;
      var next = this.activeIndex;
      for (var guard = 0; guard < items.length; guard += 1) {
        next += step;
        if (next < 0) next = items.length - 1;
        if (next >= items.length) next = 0;
        if (!items[next].disabled) break;
      }
      this.activeIndex = next;
      this._revealActiveRow();
      this._renderDropdown();
      return;
    }

    if (key === 'Home' || key === 'End') {
      if (!this.opened) return;
      event.preventDefault();
      var found = -1;
      var i;
      if (key === 'Home') {
        for (i = 0; i < items.length; i += 1) { if (!items[i].disabled) { found = i; break; } }
      } else {
        for (i = items.length - 1; i >= 0; i -= 1) { if (!items[i].disabled) { found = i; break; } }
      }
      this.activeIndex = found;
      this._revealActiveRow();
      this._renderDropdown();
      return;
    }

    if (key === 'Enter') {
      if (this.opened) {
        event.preventDefault();
        if (this.activeIndex >= 0) {
          this._selectRendered(this.activeIndex);
          if (this.mode === 'tags') this.query = '';
          return;
        }
        if (this.mode === 'tags') {
          this._commitTypedTag();
          return;
        }
        if ((this.mode === 'combobox' || this.mode === 'select') && this.opts.allowFreeText) {
          var text = this.query.trim();
          if (text) {
            this._setValueInternal([text]);
            this.emit('select', { value: this.getValue(), item: { value: text, label: text }, instance: this });
            this.call('onSelect', { value: this.getValue(), item: { value: text, label: text }, instance: this });
            this.close();
          }
          return;
        }
        if (items.length === 1) this._selectRendered(0);
        return;
      }
      if (this.mode === 'tags' && this.query.trim()) {
        event.preventDefault();
        this._commitTypedTag();
        return;
      }
      event.preventDefault();
      this.open();
      return;
    }

    if (key === 'Escape') {
      if (this.opened) {
        event.preventDefault();
        this.close();
      }
      return;
    }

    if (key === 'Tab') {
      if (this.mode === 'tags' && this.opts.commitOnTab && this.query.trim()) {
        this._commitTypedTag();
      }
      if (this.opened) this.close();
      return;
    }

    if (key === 'Backspace') {
      if (this.mode === 'tags' && !this.input.value && !this.query && this.value_.length) {
        event.preventDefault();
        this.removeTag(this.value_.length - 1);
        return;
      }
      if (!this.input.value && this.opened) this.close();
      return;
    }

    if (key === 'Delete' && this.opts.clearable && this.value_.length) {
      event.preventDefault();
      this.clear();
      return;
    }

    /* Native selects jump to a matching option while you type. Enhanced
       selects lost that, so restore it for the non-searchable variant. */
    if (this.mode === 'select' && !this.opts.searchable && key.length === 1 && key !== ' ' &&
        !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (this._typeAhead(key)) event.preventDefault();
    }
  };

  ZidanSelect.prototype._typeAhead = function (key) {
    if (this.opts.typeAhead === false) return false;
    var self = this;
    var items = this._visibleItems();
    if (!items.length) return false;

    var now = Date.now();
    var timeout = this.opts.typeAheadTimeout || 600;
    if (!this.typeBuffer || now - (this.typeTime || 0) > timeout) this.typeBuffer = '';
    var repeated = this.typeBuffer === key;
    this.typeBuffer = repeated ? key : this.typeBuffer + key;
    this.typeTime = now;
    clearTimeout(this.typeTimer);
    this.typeTimer = setTimeout(function () { self.typeBuffer = ''; }, timeout);

    var needle = foldText(repeated ? key : this.typeBuffer);
    var start = repeated && this.activeIndex >= 0 ? this.activeIndex + 1 : 0;

    for (var i = 0; i < items.length; i += 1) {
      var index = (start + i) % items.length;
      var item = items[index];
      if (item.disabled) continue;
      if (foldText(item.label).indexOf(needle) === 0) {
        if (!this.opened) {
          this._selectItem(item);
        } else {
          this.activeIndex = index;
          this._revealActiveRow();
          this._renderDropdown();
          this.announce(String(item.label));
        }
        return true;
      }
    }
    return false;
  };

  ZidanSelect.prototype._commitTypedTag = function () {
    var raw = this.input.value;
    var parts = this._splitTags(raw);
    var added = false;
    parts.forEach(function (part) { if (this._addTagObject(part, {})) added = true; }, this);
    this.input.value = '';
    this.query = '';
    this._render();
    this._syncNative();
    if (this.opened) this._renderDropdown();
    return added;
  };

  ZidanSelect.prototype._splitTags = function (text) {
    var value = String(text || '');
    var delimiters = this.opts.delimiters || [];
    var parts = [value];
    delimiters.forEach(function (delimiter) {
      if (!delimiter) return;
      parts = parts.reduce(function (acc, chunk) {
        return acc.concat(chunk.split(delimiter));
      }, []);
    });
    return parts.map(function (part) { return part.trim(); }).filter(Boolean);
  };

  /* ---------------- events wiring ---------------- */

  ZidanSelect.prototype._bind = function () {
    var self = this;

    this.onInput = function () {
      var value = self.input.value;
      /* plain selects are not searchable: typing must not filter the list */
      if (self.mode === 'select' && !self.opts.searchable) return;
      self.query = value;
      if (self.opened) {
        if (typeof self.opts.fetchOptions === 'function' && self.query.length >= (self.opts.minChars || 0)) {
          if (self.opts.debounce > 0) self.debouncedFetch(self.query);
          else self._fetch(self.query);
        }
        self.activeIndex = self.mode === 'tags' ? -1 : self._firstEnabledIndex();
        self._renderDropdown();
      } else {
        // typed while closed (rare race): open first, then keep the text
        self.open();
        self.query = value;
        self.input.value = value;
        self._renderDropdown();
      }
      if (self.mode === 'tags') {
        var delimiters = self.opts.delimiters || [];
        var hasDelimiter = delimiters.some(function (delimiter) { return delimiter && value.indexOf(delimiter) !== -1; });
        if (hasDelimiter) {
          self._commitTypedTag();
        }
      }
    };

    this.onKeyDown = function (event) { self._onKeyDown(event); };

    this.onFocus = function () {
      if (self.disabled_) return;
      self.root.classList.add('zs-root--focus');
      if (self.mode === 'combobox' || self.mode === 'tags' || (self.mode === 'select' && self.opts.searchable)) {
        if (!self.opened) self.open();
      }
    };

    this.onBlur = function () {
      self.root.classList.remove('zs-root--focus');
      setTimeout(function () {
        if (self.destroyed) return;
        if (self.root.contains(doc.activeElement)) return;
        if (self.mode === 'tags' && self.query.trim() && self.opts.commitOnBlur) {
          self._commitTypedTag();
        }
        if (self.mode === 'combobox' && self.opts.allowFreeText && self.query.trim()) {
          self._setValueInternal([self.query.trim()]);
        }
        self.query = '';
        self.close();
        self._render();
      }, 0);
    };

    this.onControlClick = function (event) {
      if (self.disabled_) return;
      var target = event.target;
      if (target.closest && target.closest('.zs-clear')) return;
      if (target.closest && target.closest('.zs-chip-remove')) return;
      if (self.opened) {
        /* a non-searchable select is read-only by construction, so this used to
           be an unreachable early return; closing is the only sensible action */
        if (!self.opts.searchable) self.close();
        return;
      }
      self.open();
    };

    this.onControlMouseDown = function (event) {
      if (event.target === self.input) return;
      if (event.target.closest && (event.target.closest('.zs-chip-remove') || event.target.closest('.zs-clear'))) {
        event.preventDefault();
        return;
      }
      if (event.target === self.controlEl || (event.target.closest && event.target.closest('.zs-chips'))) {
        event.preventDefault();
        self.input.focus();
      }
    };

    this.onClearClick = function (event) {
      event.preventDefault();
      event.stopPropagation();
      self.clear();
    };

    this._dragIndex = null;
    this._editingTag = false;

    this.onChipsDblClick = function (event) {
      if (!self.opts.editable) return;
      var chip = event.target.closest ? event.target.closest('.zs-chip') : null;
      if (!chip) return;
      if (event.target.closest && event.target.closest('[data-zs-remove]')) return;
      event.preventDefault();
      event.stopPropagation();
      self._startTagEdit(parseInt(chip.getAttribute('data-zs-index'), 10), chip);
    };

    this.onChipsKeyDown = function (event) {
      var chip = event.target.closest ? event.target.closest('.zs-chip') : null;
      if (!chip) return;
      var index = parseInt(chip.getAttribute('data-zs-index'), 10);
      if (isNaN(index)) return;
      if (self.opts.reorderable && event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        var target = index + (event.key === 'ArrowLeft' ? -1 : 1);
        if (self.moveTag(index, target)) {
          var moved = self.chipsEl.querySelector('[data-zs-index="' + target + '"]');
          if (moved) moved.focus();
        }
      } else if (self.opts.editable && (event.key === 'Enter' || event.key === 'F2')) {
        event.preventDefault();
        event.stopPropagation();
        self._startTagEdit(index, chip);
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        self.removeTag(index);
      }
    };

    this.onChipsDragStart = function (event) {
      var chip = event.target.closest ? event.target.closest('.zs-chip') : null;
      if (!chip) return;
      self._dragIndex = parseInt(chip.getAttribute('data-zs-index'), 10);
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        try { event.dataTransfer.setData('text/plain', String(self._dragIndex)); } catch (err) { /* IE */ }
      }
    };

    this.onChipsDragOver = function (event) {
      if (self._dragIndex === null) return;
      var chip = event.target.closest ? event.target.closest('.zs-chip') : null;
      if (!chip) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    };

    this.onChipsDrop = function (event) {
      if (self._dragIndex === null) return;
      var chip = event.target.closest ? event.target.closest('.zs-chip') : null;
      if (!chip) return;
      event.preventDefault();
      var to = parseInt(chip.getAttribute('data-zs-index'), 10);
      var from = self._dragIndex;
      self._dragIndex = null;
      if (!isNaN(to)) self.moveTag(from, to);
    };

    this.onChipsDragEnd = function () { self._dragIndex = null; };

    this.onChipsClick = function (event) {
      var button = event.target.closest ? event.target.closest('[data-zs-remove]') : null;
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      var index = parseInt(button.getAttribute('data-zs-remove'), 10);
      if (isNaN(index)) return;
      if (self.mode === 'tags') self.removeTag(index);
      else {
        var item = self.value_[index];
        if (!item) return;
        var previous = self.getValue();
        self.value_.splice(index, 1);
        self._render();
        self._syncNative();
        var next = self.getValue();
        self.emit('deselect', { value: next, previousValue: previous, item: item, instance: self });
        self.call('onDeselect', { value: next, previousValue: previous, item: item, instance: self });
        self.emit('change', { value: next, previousValue: previous, item: item, instance: self });
        self.call('onChange', { value: next, previousValue: previous, item: item, instance: self });
        self.announce(item.label + ' removed.');
        if (self.opened) self._renderDropdown();
      }
    };

    this.onDropdownMouseDown = function (event) {
      event.preventDefault();
    };

    this.onDropdownClick = function (event) {
      var more = event.target.closest ? event.target.closest('.zs-more') : null;
      if (more) {
        event.preventDefault();
        event.stopPropagation();
        self.loadMore();
        return;
      }
      var option = event.target.closest ? event.target.closest('[data-zs-option]') : null;
      if (!option) return;
      event.preventDefault();
      var index = parseInt(option.getAttribute('data-zs-option'), 10);
      if (isNaN(index)) return;
      self.activeIndex = index;
      self._selectRendered(index);
      if (self.mode === 'tags') self.input.focus();
    };

    this.onDocumentPointerDown = function (event) {
      if (!self.opened) return;
      var path = event.composedPath ? event.composedPath() : [];
      if (path.indexOf(self.root) !== -1) return;
      if (self.root.contains(event.target)) return;
      self.close();
      self._render();
    };

    this.onWindowResize = function () {
      if (self.opened) self._position();
    };

    this.onDropdownScroll = function () {
      if (!self.opened) return;
      if (self.opts.virtual && !self.hasMore) {
        var windowState = self._virtualWindow(self._visibleItems());
        if (windowState && (!self._virtualState ||
            windowState.start !== self._virtualState.start ||
            windowState.end !== self._virtualState.end)) {
          self._renderDropdown();
          return;
        }
      }
      if (!self.opts.autoLoadMore || !self.hasMore) return;
      if (self.loading || self.fetchingMore) return;
      var node = self.dropdown;
      if (node.scrollTop + node.clientHeight >= node.scrollHeight - 24) self.loadMore();
    };

    this.debouncedFetch = debounce(function (query) { self._fetch(query); }, this.opts.debounce);

    if (this.el && this.el.addEventListener) {
      /* The augmented control replaces the native one visually, so the browser
         cannot focus the real <select> when it is invalid. Chrome then aborts
         the submit with "An invalid form control ... is not focusable" and says
         nothing to the user. Prevent that dead end, move focus to the visible
         combobox, announce the reason and publish the state. */
      this.onNativeInvalid = function (event) {
        if (event && event.preventDefault) event.preventDefault();
        if (self.destroyed) return;
        self.setValidation('invalid');
        if (self.input && self.input.focus) self.input.focus();
        var message = self.opts.requiredText || 'Please select an option.';
        self.announce(message);
        self.emit('validation', { instance: self, state: 'invalid', message: message });
      };
      this.el.addEventListener('invalid', this.onNativeInvalid);
    }

    this.input.addEventListener('input', this.onInput);
    this.input.addEventListener('keydown', this.onKeyDown);
    this.input.addEventListener('focus', this.onFocus);
    this.input.addEventListener('blur', this.onBlur);
    this.controlEl.addEventListener('click', this.onControlClick);
    this.controlEl.addEventListener('mousedown', this.onControlMouseDown);
    this.chipsEl.addEventListener('click', this.onChipsClick);
    this.chipsEl.addEventListener('dblclick', this.onChipsDblClick);
    this.chipsEl.addEventListener('keydown', this.onChipsKeyDown);
    this.chipsEl.addEventListener('dragstart', this.onChipsDragStart);
    this.chipsEl.addEventListener('dragover', this.onChipsDragOver);
    this.chipsEl.addEventListener('drop', this.onChipsDrop);
    this.chipsEl.addEventListener('dragend', this.onChipsDragEnd);
    this.clearBtn.addEventListener('click', this.onClearClick);
    this.dropdown.addEventListener('mousedown', this.onDropdownMouseDown);
    this.dropdown.addEventListener('click', this.onDropdownClick);
    this.dropdown.addEventListener('scroll', this.onDropdownScroll);
    doc.addEventListener('pointerdown', this.onDocumentPointerDown, true);
    global.addEventListener('resize', this.onWindowResize);
  };

  ZidanSelect.prototype._observeResize = function () {
    if (typeof ResizeObserver === 'undefined') return;
    var self = this;
    this.resizeObserver = new ResizeObserver(function () {
      if (self.destroyed) return;
      if (self.opened) self._position();
    });
    this.resizeObserver.observe(this.controlEl);
  };

  /* ---------------- public API ---------------- */

  ZidanSelect.prototype.getValue = function () {
    if (this.mode === 'tags') return this.getTags();
    var values = this.value_.map(function (item) { return item.value; });
    if (this.opts.multiple) return values;
    return values.length ? values[0] : null;
  };

  ZidanSelect.prototype.setValue = function (value, config) {
    var cfg = config || {};
    if (this.mode === 'tags') {
      var raw = typeof value === 'string' ? this._splitTags(value) : toArray(value);
      var previous = this.getTags();
      this.value_ = [];
      raw.forEach(function (tag) { this._addTagObject(tag, { silent: true }); }, this);
      if (this.value_.length && this.opts.validation === 'invalid') this.opts.validation = null;
      this._render();
      this._syncNative();
      if (!cfg.silent) {
        var next = this.getTags();
        if (JSON.stringify(next) !== JSON.stringify(previous)) {
          this.emit('change', { value: next, previousValue: previous, instance: this });
          this.call('onChange', { value: next, previousValue: previous, instance: this });
        }
      }
      if (this.opened) this._renderDropdown();
      return this;
    }
    return this._setValueInternal(value, cfg);
  };

  ZidanSelect.prototype.clear = function (config) {
    var cfg = config || {};
    if (this.mode === 'tags') {
      if (!this.value_.length) return this;
      this.value_ = [];
      this._render();
      this._syncNative();
      this.announce('All tags removed.');
      if (!cfg.silent) {
        this.emit('change', { value: [], instance: this });
        this.call('onChange', { value: [], instance: this });
      }
      if (this.opened) this._renderDropdown();
      return this;
    }
    this._setValueInternal([], { silent: !!cfg.silent });
    this._render();
    return this;
  };

  ZidanSelect.prototype.setOptions = function (newOptions) {
    var items = this._normalizeItems(newOptions);
    if (this.mode === 'tags') {
      this.suggestions = items;
    } else {
      this.items = items;
      var self = this;
      this.value_ = this.value_.filter(function (item) {
        for (var i = 0; i < self.items.length; i += 1) {
          if (self.items[i].value === item.value) return true;
        }
        return self.opts.allowFreeText;
      });
      if (this.native && this.native.tagName === 'SELECT') {
        while (this.native.firstChild) this.native.removeChild(this.native.firstChild);
        this.items.forEach(function (item) {
          var option = doc.createElement('option');
          option.value = item.value;
          option.textContent = item.label;
          if (item.disabled) option.disabled = true;
          /* mark the preserved value straight away so select.value is never
             empty between the rebuild and the later _syncNative() pass */
          option.selected = self._hasValue(item.value);
          self.native.appendChild(option);
        });
      }
    }
    this.asyncItems = null;
    this.asyncPage = 0;
    this.hasMore = false;
    this.loadMoreError = null;
    this.error = null;
    this.clearCache();
    this.activeIndex = this._firstEnabledIndex();
    this._render();
    this._syncNative();
    if (this.opened) this._renderDropdown();
    return this;
  };

  ZidanSelect.prototype.enable = function () {
    this.disabled_ = false;
    this._render();
    return this;
  };

  ZidanSelect.prototype.disable = function () {
    this.disabled_ = true;
    this.close();
    this._render();
    return this;
  };

  ZidanSelect.prototype.setLayout = function (layoutName) {
    var next = String(layoutName || '').toLowerCase();
    if (LAYOUTS.indexOf(next) === -1) {
      warnInvalid('layout', layoutName, LAYOUTS);
      return this;
    }
    this.layout = next;
    this.opts.layout = next;
    this.root.setAttribute('data-zs-layout', next);
    this.root.classList.toggle('zs-root--labeled', next === 'floating-label');
    this._position();
    return this;
  };

  ZidanSelect.prototype.setFramework = function (frameworkName) {
    var next = String(frameworkName || '').toLowerCase();
    if (FRAMEWORKS.indexOf(next) === -1) {
      warnInvalid('framework', frameworkName, FRAMEWORKS);
      return this;
    }
    this.opts.framework = next;
    this.opts.themeFramework = next; // deprecated alias, kept in sync
    this.framework = next === 'auto' ? this._resolveFramework() : next;
    this.root.setAttribute('data-zs-framework', this.framework);
    this.controlEl.classList.toggle('form-control', this.framework === 'bootstrap');
    this.controlEl.classList.toggle('zs-bootstrap-control', this.framework === 'bootstrap');
    this.controlEl.classList.toggle('form-select', this.framework === 'bootstrap' && this.el.tagName === 'SELECT');
    this._applyCustomClass(this.root, 'root');
    this._render();
    return this;
  };

  ZidanSelect.prototype.setScrollbar = function (scrollbarName) {
    var next = String(scrollbarName || '').toLowerCase();
    if (SCROLLBARS.indexOf(next) === -1) {
      warnInvalid('scrollbar', scrollbarName, SCROLLBARS);
      return this;
    }
    this.opts.scrollbar = next;
    if (this.root) this.root.setAttribute('data-zs-scrollbar', next);
    return this;
  };

  ZidanSelect.prototype.setValidation = function (state) {
    this.opts.validation = state;
    this._render();
    return this;
  };

  ZidanSelect.prototype.on = function (eventName, handler) {
    var name = this._eventName(eventName);
    this.root.addEventListener(name, handler);
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(handler);
    return this;
  };

  ZidanSelect.prototype.off = function (eventName, handler) {
    var name = this._eventName(eventName);
    var handlers = this.listeners.get(name) || [];
    if (handler) {
      this.root.removeEventListener(name, handler);
      this.listeners.set(name, handlers.filter(function (h) { return h !== handler; }));
    } else {
      var rootEl = this.root;
      handlers.forEach(function (h) { rootEl.removeEventListener(name, h); });
      this.listeners.set(name, []);
    }
    return this;
  };

  ZidanSelect.prototype._eventName = function (eventName) {
    var name = String(eventName || '');
    return name.indexOf(EVENT_PREFIX) === 0 ? name : EVENT_PREFIX + name;
  };

  ZidanSelect.prototype.emit = function (name, detail) {
    if (!this.root || !doc) return this;
    var event;
    try {
      event = new CustomEvent(EVENT_PREFIX + name, {
        bubbles: true,
        cancelable: false,
        detail: detail || {}
      });
    } catch (err) {
      event = doc.createEvent('CustomEvent');
      event.initCustomEvent(EVENT_PREFIX + name, true, false, detail || {});
    }
    this.root.dispatchEvent(event);
    return this;
  };

  ZidanSelect.prototype.call = function (callbackName, payload) {
    var fn = this.opts[callbackName];
    if (typeof fn !== 'function') return undefined;
    try {
      return fn(payload);
    } catch (err) {
      var detail = { error: err, message: (err && err.message) || String(err), callback: callbackName, instance: this };
      this.emit('error', detail);
      if (callbackName !== 'onError') this.call('onError', detail);
      return undefined;
    }
  };

  ZidanSelect.prototype.announce = function (message) {
    var live = this.liveEl;
    if (!live || !message) return;
    /* Writing the same string twice in one task is a no-op for some screen
       readers, so an identical repeat is re-announced on the next tick. */
    if (live.textContent === message) {
      var self = this;
      live.textContent = '';
      setTimeout(function () { if (!self.destroyed) live.textContent = message; }, 0);
      return;
    }
    live.textContent = message;
  };

  ZidanSelect.prototype.destroy = function () {
    if (this.destroyed) return this;
    this.destroyed = true;
    if (this.root) untrackAutoTheme(this.root);
    if (this.typeTimer) clearTimeout(this.typeTimer);

    if (this.debouncedFetch) this.debouncedFetch.cancel();
    if (this.asyncController) this.asyncController.abort();
    this.clearCache();
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.form && this.onFormReset) this.form.removeEventListener('reset', this.onFormReset);
    if (this.form && this.onFormSubmit) this.form.removeEventListener('submit', this.onFormSubmit);
    if (this._nativeRequiredAdded && this.native) {
      this.native.required = false;
      this._nativeRequiredAdded = false;
    }

    doc.removeEventListener('pointerdown', this.onDocumentPointerDown, true);
    global.removeEventListener('resize', this.onWindowResize);
    if (this.el && this.onNativeInvalid) this.el.removeEventListener('invalid', this.onNativeInvalid);

    this.emit('destroy', { instance: this });

    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);

    if (this._authorLabel) {
      this._authorLabel.hidden = false;
      this._authorLabel.removeAttribute('data-zs-hidden-label');
      this._authorLabel = null;
    }

    if (this.native) {
      this.native.hidden = false;
      this.native.classList.remove('zs-native');
      this.native.removeAttribute('tabindex');
      this.native.removeAttribute('aria-hidden');
    } else if (this.el.classList && this.el.classList.contains('zs-root--mount')) {
      this.el.classList.remove('zs-root--mount');
    }

    if (this.el.__zidanSelect === this) delete this.el.__zidanSelect;
    this.listeners.clear();
    var index = ZidanSelect.instances.indexOf(this);
    if (index !== -1) ZidanSelect.instances.splice(index, 1);
    return this;
  };

  ZidanSelect.prototype.isOpen = function () {
    return this.opened;
  };

  ZidanSelect.prototype.refresh = function () {
    this._render();
    if (this.opened) this._renderDropdown();
    return this;
  };

export { DEFAULTS, ZidanSelect };
