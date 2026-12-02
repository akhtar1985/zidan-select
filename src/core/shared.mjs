/*!
 * ZidanForm shared runtime helpers.
 * Extracted from zidan-form.js; the classic full build still inlines the same code.
 * MIT License
 */

const global = typeof window !== 'undefined' ? window : globalThis;
const doc = typeof document !== 'undefined' ? document : null;
const VERSION = '2.6.1';

/* ------------------------------------------------------------------ *
   * Constants & tiny helpers
   * ------------------------------------------------------------------ */

  var LAYOUTS = ['classic-clean', 'floating-label', 'soft-pill', 'bordered-brutalist', 'glass-elevated'];
  var FRAMEWORKS = ['auto', 'none', 'vanilla', 'bootstrap', 'tailwind', 'bulma', 'foundation'];
  var THEMES = ['default', 'modern', 'minimal', 'dark', 'glass', 'auto'];
  var FIELD_LAYOUTS = ['stacked', 'inline', 'card', 'compact', 'floating', 'outlined'];
  var FIELD_KINDS = ['checkbox', 'radio', 'radio-group', 'file', 'input', 'textarea'];
  var FIELDS_SELECTOR = '[data-zidan], [data-zidan-checkbox], [data-zidan-switch], [data-zidan-radio], ' +
    '[data-zidan-radio-group], [data-zidan-file], [data-zidan-input], [data-zidan-textarea], .zidan-field';
  var SELECT_SELECTOR = '[data-zidan-select], .zidan-select';
  var FORM_SCOPE_SELECTOR = '[data-zidan-form], .zidan-form';
  var SCROLLBARS = ['default', 'thin', 'fancy', 'hover', 'hidden'];
  var EVENT_PREFIX = 'zidan:';
  var uidSeq = 0;

  function uid(prefix) {
    uidSeq += 1;
    return (prefix || 'zs') + '-' + uidSeq.toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function hasClass(node, cls) {
    return !!(node && node.classList && node.classList.contains(cls));
  }

  function addClass(node, cls) {
    if (!node || !cls) return node;
    cls.split(/\s+/).forEach(function (c) {
      if (c) node.classList.add(c);
    });
    return node;
  }

  function el(tag, className, attrs, text) {
    var node = doc.createElement(tag);
    if (className) node.className = className;
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (key === 'text') node.textContent = String(value);
        else node.setAttribute(key, value === true ? '' : String(value));
      });
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function toArray(value) {
    if (value === null || value === undefined || value === '') return [];
    return Array.isArray(value) ? value.slice() : [value];
  }

  function isThenable(value) {
    return !!(value && (typeof value === 'object' || typeof value === 'function') && typeof value.then === 'function');
  }

  /* true when the element renders right-to-left, following the nearest dir attribute */
  function isRtl(element) {
    if (!element) return false;
    var host = element.closest ? element.closest('[dir]') : null;
    var dir = host ? host.getAttribute('dir') : '';
    if (!dir && doc && doc.documentElement) dir = doc.documentElement.getAttribute('dir') || '';
    if (dir) return String(dir).toLowerCase() === 'rtl';
    try {
      return !!(global.getComputedStyle && global.getComputedStyle(element).direction === 'rtl');
    } catch (err) {
      return false;
    }
  }

  function isElement(value) {
    return !!(value && typeof value === 'object' && value.nodeType === 1);
  }

  /* resolve a document/element/selector cleanup scope; null means "nothing to do" */
  function scopeRoot(scope) {
    if (scope === undefined) return doc;
    if (!scope) return null;
    if (typeof scope === 'string') return doc.querySelector(scope);
    if (scope === doc || scope.nodeType === 9) return scope;
    return isElement(scope) ? scope : null;
  }

  function inScope(root, node) {
    if (!root || root.nodeType === 9) return true;
    if (root === node) return true;
    return !!(root.contains && root.contains(node));
  }

  function readBoolAttr(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    var v = String(value).toLowerCase();
    return !(v === 'false' || v === '0' || v === 'no' || v === 'off');
  }

  /* copy own keys from each source; later sources win */
  function mergeOptions() {
    var out = {};
    for (var i = 0; i < arguments.length; i++) {
      (function (source) {
        if (!source || typeof source !== 'object') return;
        Object.keys(source).forEach(function (key) {
          if (source[key] !== undefined) out[key] = source[key];
        });
      })(arguments[i]);
    }
    return out;
  }

  /* data-zidan-options='{"mode":"tags",...}' — options for CMS/JSON-only setups */
  function parseOptionsAttr(node) {
    if (!node || !node.getAttribute) return null;
    var raw = node.getAttribute('data-zidan-options');
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch (error) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[ZidanForm] ignoring invalid data-zidan-options JSON on', node, error);
      }
      return null;
    }
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function fillTemplate(template, vars) {
    return String(template).replace(/\{(\w+)\}/g, function (match, key) {
      return vars && vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : match;
    });
  }

  /* ---------------- opt-in icon presets ---------------- */

  var ICON_PATHS = {
    text: '<path d="M4 7h16M4 12h10M4 17h13"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4a5 5 0 0 0 0-10Z"/><circle cx="8.5" cy="8.5" r="1"/><circle cx="8" cy="14" r="1"/>',
    sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="m3 3 18 18"/><path d="M10.6 6.2A9.9 9.9 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.1 3.6"/><path d="M6.4 6.7C3.5 8.4 2 12 2 12s3.5 6 10 6c1.7 0 3.2-.4 4.5-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    check: '<path d="m4 12.5 5 5L20 6.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-up': '<path d="m6 15 6-6 6 6"/>',
    'chevron-left': '<path d="m15 6-6 6 6 6"/>',
    'chevron-right': '<path d="m9 6 6 6-6 6"/>',
    alert: '<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9 2.6 17.4A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.6L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
    'map-pin': '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.9-3.9L3 10"/><path d="M3 5v5h5"/><path d="M4 13a8 8 0 0 0 14.9 3.9L21 14"/><path d="M21 19v-5h-5"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v5M14 11v5"/>'
  };

  var ICON_REGISTRY = {};
  Object.keys(ICON_PATHS).forEach(function (key) { ICON_REGISTRY[key] = ICON_PATHS[key]; });
  var ICON_NAMESPACE = 'http://www.w3.org/2000/svg';

  var ICON_ALLOWED = {
    svg: 1, g: 1, path: 1, circle: 1, rect: 1, line: 1, polyline: 1,
    polygon: 1, ellipse: 1, title: 1, defs: 1, clipPath: 1, clippath: 1, mask: 1
  };

  function sanitizeIcon(markup) {
    if (typeof markup !== 'string' || !markup.trim()) return '';
    var parsed;
    try {
      if (typeof global.DOMParser === 'undefined') return '';
      parsed = new global.DOMParser().parseFromString(markup, 'image/svg+xml');
    } catch (err) {
      return '';
    }
    if (!parsed || !parsed.documentElement) return '';
    var svg = parsed.documentElement;
    if (String(svg.nodeName).toLowerCase() !== 'svg') return '';
    if (parsed.getElementsByTagName('parsererror').length) return '';
    var walk = function (node) {
      Array.prototype.slice.call(node.children || []).forEach(function (child) {
        var tag = String(child.nodeName);
        if (tag !== tag.toLowerCase()) tag = tag.toLowerCase();
        if (!ICON_ALLOWED[tag]) {
          child.parentNode.removeChild(child);
          return;
        }
        Array.prototype.slice.call(child.attributes || []).forEach(function (attr) {
          var name = String(attr.name).toLowerCase();
          if (name.indexOf('on') === 0) child.removeAttribute(attr.name);
          if ((name === 'href' || name === 'xlink:href') && !/^#/.test(attr.value)) child.removeAttribute(attr.name);
          if (/url\s*\(\s*['"]?\s*(?:https?:|\/\/)/i.test(attr.value)) child.removeAttribute(attr.name);
        });
        walk(child);
      });
    };
    walk(svg);
    return svg.outerHTML;
  }

  function iconSvgFromMarkup(markup) {
    var paths = markup;
    if (/^\s*</.test(paths) && !/^\s*<svg/i.test(paths)) {
      paths = '<svg xmlns="' + ICON_NAMESPACE + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
    } else if (!/^\s*<svg/i.test(paths)) {
      paths = '';
    }
    return sanitizeIcon(paths);
  }

  /* Icon-font classes can be supplied as "font:fa-solid fa-envelope" in any
     icon option, or as the plain class list in the input-only fontIcon option. */
  var FONT_ICON_PREFIX = /^\s*(?:font|class):\s*([\s\S]+)$/i;

  function fontIconClasses(spec) {
    if (typeof spec !== 'string') return '';
    var match = FONT_ICON_PREFIX.exec(spec);
    if (!match) return '';
    return match[1].trim().replace(/\s+/g, ' ').slice(0, 200);
  }

  function iconNode(spec, className) {
    var markup = '';
    var fontClasses = '';
    var name = '';
    if (typeof spec === 'string' && spec) {
      name = spec;
      fontClasses = fontIconClasses(spec);
      if (!fontClasses) {
        if (/^\s*</.test(spec)) {
          markup = iconSvgFromMarkup(spec) || iconSvgFromMarkup('<path d="M4 12h16"/>');
        } else if (ICON_REGISTRY[spec]) {
          var registered = ICON_REGISTRY[spec];
          fontClasses = fontIconClasses(registered);
          if (!fontClasses) markup = iconSvgFromMarkup(registered) || '';
        }
      }
    } else if (spec && typeof spec === 'object' && spec.name) {
      name = spec.name;
      var objectMarkup = ICON_REGISTRY[spec.name] || '';
      fontClasses = fontIconClasses(objectMarkup);
      if (!fontClasses) markup = iconSvgFromMarkup(objectMarkup);
    }
    if (!markup && !fontClasses) return null;
    var node = doc.createElement('span');
    var classes = className || '';
    if (fontClasses) {
      node.className = (classes ? classes + ' ' : '') + 'zs-font-icon ' + fontClasses;
      node.setAttribute('data-zs-icon', name || 'font');
      node.setAttribute('aria-hidden', 'true');
      return node;
    }
    if (classes) node.className = classes;
    node.setAttribute('data-zs-icon', name || 'custom');
    try {
      node.innerHTML = markup;
    } catch (err) {
      return null;
    }
    var svg = node.firstChild;
    if (svg) {
      svg.setAttribute('focusable', 'false');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('width', '18');
      svg.setAttribute('height', '18');
    }
    return node;
  }

  var TYPE_ICONS = {
    text: 'text',
    email: 'mail',
    password: 'lock',
    number: 'hash',
    tel: 'phone',
    url: 'link',
    search: 'search',
    date: 'calendar',
    time: 'clock',
    'datetime-local': 'calendar',
    month: 'calendar',
    week: 'calendar',
    range: 'sliders',
    color: 'palette'
  };

  function iconForType(type) {
    return TYPE_ICONS[type] || '';
  }

  function registerIcon(name, markup) {
    if (name && typeof markup === 'string') ICON_REGISTRY[String(name)] = markup;
    return null;
  }

  /* ---------------- field options (JS options + data-* attributes) ---------------- */

  function fieldOption(node, options, key, attr, fallback) {
    if (options && options[key] !== undefined && options[key] !== null) return options[key];
    if (node && attr && node.getAttribute) {
      var value = node.getAttribute('data-zidan-' + attr);
      if (value !== null && value !== '') return value;
    }
    return fallback;
  }

  function fieldBool(node, options, key, attr, fallback) {
    if (options && options[key] !== undefined && options[key] !== null) return !!options[key];
    if (node && attr && node.getAttribute) {
      var value = node.getAttribute('data-zidan-' + attr);
      if (value !== null) return readBoolAttr(value, fallback);
    }
    return fallback;
  }

  function fieldNumber(node, options, key, attr, fallback) {
    var value = fieldOption(node, options, key, attr, fallback);
    if (value === null || value === undefined || value === '') return fallback;
    var number = parseFloat(value);
    return isFinite(number) ? number : fallback;
  }

  function fieldList(node, options, key, attr, fallback) {
    var value = fieldOption(node, options, key, attr, null);
    if (value === null || value === undefined || value === '') return fallback;
    if (Array.isArray(value)) return value.slice();
    return String(value).split(',').map(function (item) { return item.trim(); }).filter(Boolean);
  }

  /* ---------------- validation messages ---------------- */

  var FIELD_MESSAGES = {
    required: 'This field is required.',
    email: 'Enter a valid email address.',
    url: 'Enter a valid URL.',
    pattern: 'The value does not match the expected format.',
    min: 'Value must be at least {min}.',
    max: 'Value must be at most {max}.',
    step: 'Value must be a multiple of {step}.',
    minlength: 'Use at least {minlength} characters.',
    maxlength: 'Use at most {maxlength} characters.',
    badInput: 'Enter a valid value.',
    phone: 'Enter a valid phone number for {country}.',
    integer: 'Enter a whole number.',
    date: 'Enter a valid date.',
    weekend: 'Weekends are not available — pick a weekday.',
    dateDisabled: 'This date is not available.',
    fileType: 'This file type is not allowed.',
    fileSize: 'This file is too large.',
    fileCount: 'Too many files.',
    fileMin: 'Select at least {min} files.',
    fileTotalSize: 'The selected files exceed {limit}.',
    pending: 'Checking…',
    generic: 'Please check this field.'
  };

  function validityMessage(input, messages) {
    if (!input || !input.validity || input.validity.valid) return '';
    var v = input.validity;
    var map = messages || FIELD_MESSAGES;
    var type = String(input.type || '').toLowerCase();
    var key = '';
    var vars = { min: input.getAttribute('min'), max: input.getAttribute('max'), step: input.getAttribute('step') };
    if (v.valueMissing) key = 'required';
    else if (v.typeMismatch) key = type === 'email' ? 'email' : (type === 'url' ? 'url' : 'generic');
    else if (v.patternMismatch) key = 'pattern';
    else if (v.rangeUnderflow) key = 'min';
    else if (v.rangeOverflow) key = 'max';
    else if (v.stepMismatch) key = 'step';
    else if (v.tooShort) {
      key = 'minlength';
      vars.minlength = input.getAttribute('minlength');
    } else if (v.tooLong) {
      key = 'maxlength';
      vars.maxlength = input.getAttribute('maxlength');
    } else if (v.badInput || v.customError) key = 'badInput';
    if (!key) return input.validationMessage || map.generic;
    return fillTemplate(map[key] || FIELD_MESSAGES[key] || map.generic, vars);
  }

  var NATIVE_VALIDITY_FLAGS = ['valueMissing', 'typeMismatch', 'patternMismatch', 'rangeUnderflow',
    'rangeOverflow', 'stepMismatch', 'tooShort', 'tooLong', 'badInput', 'fileMissing'];

  /* customError is the library mirroring its own message onto the input, so re-reading it
     would turn a pending/custom check into a phantom native constraint failure */
  function hasNativeValidityError(input) {
    var v = input && input.validity;
    if (!v) return false;
    for (var i = 0; i < NATIVE_VALIDITY_FLAGS.length; i += 1) {
      if (v[NATIVE_VALIDITY_FLAGS[i]]) return true;
    }
    return false;
  }
/* first non-empty value of any of `names`, walking up the tree */
  function inheritedAttr(node, names) {
    var current = node;
    while (current && current.nodeType === 1) {
      for (var i = 0; i < names.length; i += 1) {
        var value = current.getAttribute(names[i]);
        if (value) return value.trim();
      }
      current = current.parentElement;
    }
    return '';
  }

  function pickList(value, list, fallback) {
    var candidate = String(value || '').toLowerCase();
    return list.indexOf(candidate) === -1 ? fallback : candidate;
  }

  /* Public enum setters ignore unknown values (the control keeps its current
     setting) and say so once, instead of throwing and breaking a render pass. */
  function warnInvalid(kind, value, allowed) {
    if (typeof console === 'undefined' || !console.warn) return;
    console.warn('ZidanForm: unknown ' + kind + ' "' + String(value) + '". Use: ' + allowed.join(', ') + '.');
  }

  /* rangeTicks: JS array, JSON array, comma list or a tick count */
  function parseRangeTicks(value) {
    if (Array.isArray(value)) return value.slice();
    if (typeof value === 'string') {
      var raw = value.trim();
      if (raw.charAt(0) === '[') {
        try {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        } catch (err) { /* fall back to the tick count */ }
      } else if (raw.indexOf(',') !== -1) {
        return raw.split(',').map(function (part) { return Number(part.trim()); })
          .filter(function (number) { return isFinite(number); });
      }
    }
    return value;
  }

  /* system theme + locale catalogs ---------------------------------- */

  /* 'auto' follows prefers-color-scheme; the root keeps data-zs-theme synced
     with the resolved light/dark theme so the plain CSS themes keep working. */
  var prefersDarkQuery = null;
  var autoThemeRoots = [];

  function systemPrefersDark() {
    if (!global.matchMedia) return false;
    if (!prefersDarkQuery) {
      try { prefersDarkQuery = global.matchMedia('(prefers-color-scheme: dark)'); } catch (error) { return false; }
    }
    return !!prefersDarkQuery.matches;
  }

  function resolveThemeName(name) {
    return name === 'auto' ? (systemPrefersDark() ? 'dark' : 'default') : name;
  }

  function syncAutoThemes() {
    for (var i = autoThemeRoots.length - 1; i >= 0; i -= 1) {
      var node = autoThemeRoots[i];
      if (!node || !node.isConnected) { autoThemeRoots.splice(i, 1); continue; }
      node.setAttribute('data-zs-theme', prefersDarkQuery && prefersDarkQuery.matches ? 'dark' : 'default');
    }
  }

  function trackAutoTheme(node) {
    if (!node || autoThemeRoots.indexOf(node) !== -1) return;
    node.setAttribute('data-zs-theme', resolveThemeName('auto'));
    autoThemeRoots.push(node);
    if (systemPrefersDark() || prefersDarkQuery) syncAutoThemes();
    if (prefersDarkQuery && !prefersDarkQuery.__zsBound) {
      prefersDarkQuery.__zsBound = true;
      if (prefersDarkQuery.addEventListener) prefersDarkQuery.addEventListener('change', syncAutoThemes);
      else if (prefersDarkQuery.addListener) prefersDarkQuery.addListener(syncAutoThemes);
    }
  }

  function untrackAutoTheme(node) {
    var index = autoThemeRoots.indexOf(node);
    if (index !== -1) autoThemeRoots.splice(index, 1);
  }

  /* Built-in strings. Extend at runtime through ZidanForm.locales. */
  var LOCALES = {
    en: { noResultsText: 'No results found', emptyText: 'No options', loadingText: 'Searching…', clearText: 'Clear selection', loadMoreText: 'Load more', placeholder: 'Select an option…', requiredText: 'Please select an option.' },
    es: { noResultsText: 'No se encontraron resultados', emptyText: 'Sin opciones', loadingText: 'Buscando…', clearText: 'Borrar selección', loadMoreText: 'Cargar más', placeholder: 'Selecciona una opción…', requiredText: 'Selecciona una opción.' },
    fr: { noResultsText: 'Aucun résultat', emptyText: 'Aucune option', loadingText: 'Recherche…', clearText: 'Effacer la sélection', loadMoreText: 'Charger plus', placeholder: 'Sélectionnez une option…', requiredText: 'Veuillez sélectionner une option.' },
    de: { noResultsText: 'Keine Ergebnisse', emptyText: 'Keine Optionen', loadingText: 'Suche…', clearText: 'Auswahl löschen', loadMoreText: 'Mehr laden', placeholder: 'Option auswählen…', requiredText: 'Bitte wählen Sie eine Option.' },
    ar: { noResultsText: 'لا توجد نتائج', emptyText: 'لا توجد خيارات', loadingText: 'جارٍ البحث…', clearText: 'مسح التحديد', loadMoreText: 'تحميل المزيد', placeholder: 'اختر خيارًا…', requiredText: 'يرجى اختيار خيار.' }
  };

  function parseVirtual(value) {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'boolean' || typeof value === 'number') return value;
    var text = String(value).toLowerCase().trim();
    if (text === 'auto') return 'auto';
    if (text === 'true' || text === 'on') return true;
    if (text === 'false' || text === 'off') return false;
    var parsed = parseInt(text, 10);
    return isNaN(parsed) ? undefined : parsed;
  }

  /* theme/framework/layout resolution shared by every field and the select */
  function resolveScope(node, options) {
    var opts = options || {};
    var theme = opts.theme || inheritedAttr(node, ['data-zidan-theme', 'data-zs-theme']);
    if (!theme && doc) theme = doc.documentElement.getAttribute('data-zs-theme') || '';
    var framework = opts.framework || inheritedAttr(node, ['data-zidan-framework', 'data-zs-framework']);
    if (!framework && doc) framework = doc.documentElement.getAttribute('data-zs-framework') || '';
    var layout = opts.layout || inheritedAttr(node, ['data-zidan-layout', 'data-zs-layout']);
    return {
      theme: pickList(theme, THEMES, 'default'),
      framework: pickList(framework, FRAMEWORKS, 'none'),
      layout: layout ? String(layout).toLowerCase() : ''
    };
  }

  function debounce(fn, wait) {
    var timer = null;
    function debounced() {
      var args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(null, args);
      }, wait);
    }
    debounced.cancel = function () {
      clearTimeout(timer);
      timer = null;
    };
    return debounced;
  }

export {
  VERSION,
  global,
  doc,
  LAYOUTS,
  FRAMEWORKS,
  THEMES,
  FIELD_LAYOUTS,
  FIELD_KINDS,
  FIELDS_SELECTOR,
  SELECT_SELECTOR,
  FORM_SCOPE_SELECTOR,
  SCROLLBARS,
  EVENT_PREFIX,
  uidSeq,
  uid,
  hasClass,
  addClass,
  el,
  toArray,
  isThenable,
  isRtl,
  isElement,
  scopeRoot,
  inScope,
  readBoolAttr,
  mergeOptions,
  parseOptionsAttr,
  clamp,
  fillTemplate,
  ICON_PATHS,
  ICON_REGISTRY,
  ICON_NAMESPACE,
  ICON_ALLOWED,
  sanitizeIcon,
  iconSvgFromMarkup,
  FONT_ICON_PREFIX,
  fontIconClasses,
  iconNode,
  TYPE_ICONS,
  iconForType,
  registerIcon,
  fieldOption,
  fieldBool,
  fieldNumber,
  fieldList,
  FIELD_MESSAGES,
  validityMessage,
  NATIVE_VALIDITY_FLAGS,
  hasNativeValidityError,
  inheritedAttr,
  pickList,
  warnInvalid,
  parseRangeTicks,
  prefersDarkQuery,
  autoThemeRoots,
  systemPrefersDark,
  resolveThemeName,
  syncAutoThemes,
  trackAutoTheme,
  untrackAutoTheme,
  LOCALES,
  parseVirtual,
  resolveScope,
  debounce
};
