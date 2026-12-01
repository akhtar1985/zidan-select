/*
 * Field-only runtime shared by the per-control field distributions.
 *
 * A caller supplies a control adapter: the constructor, the field-kind
 * inference, how an input resolves to its group (radio) and the public
 * variants. Everything else — registry, form serialization/validation,
 * auto-init, observe/destroy — is shared here and imported from the core
 * modules. No select, file or text code is imported.
 */
import {
  doc, global, VERSION, THEMES, FRAMEWORKS, FIELD_LAYOUTS, LOCALES,
  FIELDS_SELECTOR, FORM_SCOPE_SELECTOR, FIELD_MESSAGES, ICON_REGISTRY,
  registerIcon as registerIconInRegistry, mergeOptions, parseOptionsAttr,
  isElement, inScope, scopeRoot, toArray
} from '../core/shared.mjs';
import { fields, register, unregister } from '../core/registry.mjs';

export function createFieldRuntime(adapter) {
  var controls = adapter.controls;
  var controlName = adapter.controlName;

  function fieldKindFor(node) {
    return isElement(node) ? adapter.kindFor(node) : null;
  }

  function normalizeTarget(node, kind) {
    return adapter.normalize ? adapter.normalize(node, kind) : { node: node, kind: kind };
  }

  function createField(node, kind, options) {
    var opts = mergeOptions(parseOptionsAttr(node), options);
    if (node.__zidanField && !opts.force) return node.__zidanField;
    if (node.__zidanField) node.__zidanField.destroy();
    if (!node.parentNode) {
      throw new Error('ZidanForm: a ' + kind + ' field needs a parent element before it can be enhanced.');
    }
    var Ctor = controls[kind];
    return Ctor ? new Ctor(node, opts) : null;
  }

  function zidanField(target, options) {
    var nodes = [];
    if (typeof target === 'string') {
      nodes = Array.prototype.slice.call(doc.querySelectorAll(target));
    } else if (isElement(target)) {
      nodes = [target];
    } else if (target && typeof target.length === 'number') {
      nodes = Array.prototype.slice.call(target);
    }
    var created = [];
    nodes.forEach(function (node) {
      if (node.__zidanField && !(options && options.force)) {
        created.push(node.__zidanField);
        return;
      }
      var kind = fieldKindFor(node);
      if (!kind) return;
      var resolved = normalizeTarget(node, kind);
      if (!resolved) return;
      var instance = createField(resolved.node, resolved.kind, options || {});
      if (instance) created.push(instance);
    });
    return created.length === 1 ? created[0] : created;
  }

  function initFieldList(nodes, options) {
    var instances = [];
    nodes.forEach(function (node) {
      if (!isElement(node)) return;
      if (node.__zidanField && !(options && options.force)) return;
      var kind = fieldKindFor(node);
      if (!kind) return;
      var resolved = normalizeTarget(node, kind);
      if (!resolved) return;
      var instance = createField(resolved.node, resolved.kind, options || {});
      if (instance) instances.push(instance);
    });
    return instances;
  }

  function initZidanForms(container, options) {
    var scope = container || doc;
    if (!scope || !scope.querySelectorAll) return [];
    var nodes = Array.prototype.slice.call(scope.querySelectorAll(FIELDS_SELECTOR));
    if (isElement(scope) && scope.matches && scope.matches(FIELDS_SELECTOR)) nodes.unshift(scope);
    return initFieldList(nodes, options);
  }

  function formElementFor(target) {
    var node = typeof target === 'string' ? doc.querySelector(target) : target;
    if (!node) return null;
    if (node.tagName === 'FORM') return node;
    if (node.form) return node.form;
    if (node.querySelector) return node.querySelector('form');
    return null;
  }

  function serializeForm(target, options) {
    var cfg = options || {};
    var form = formElementFor(target);
    if (!form) throw new TypeError('ZidanForm.serialize: expected a <form> or a form control.');
    var out = {};
    new FormData(form).forEach(function (value, key) {
      if (!cfg.files && typeof File !== 'undefined' && value instanceof File) return;
      if (Object.prototype.hasOwnProperty.call(out, key)) {
        if (!Array.isArray(out[key])) out[key] = [out[key]];
        out[key].push(value);
      } else {
        out[key] = value;
      }
    });
    return out;
  }

  function validateForm(target, options) {
    var cfg = options || {};
    var form = formElementFor(target);
    if (!form) return Promise.reject(new TypeError('ZidanForm.validate: expected a <form> or a form control.'));
    var scoped = fields.filter(function (field) {
      return field.el && field.el.form === form;
    });
    var checks = scoped.map(function (field) {
      var result;
      try { result = field.validate(); } catch (err) { result = false; }
      return Promise.resolve(result).catch(function () { return false; });
    });
    return Promise.all(checks).then(function (results) {
      var nativeValid = true;
      try { nativeValid = form.checkValidity(); } catch (err) { nativeValid = true; }
      var valid = nativeValid && results.every(function (value) { return value !== false; });
      var invalidField = null;
      for (var i = 0; i < scoped.length; i += 1) {
        if (results[i] === false) { invalidField = scoped[i]; break; }
      }
      if (!valid && cfg.focus !== false) {
        var focusTarget = null;
        try { focusTarget = form.querySelector(':invalid'); } catch (err) { focusTarget = null; }
        if (invalidField && invalidField.el) {
          if (!focusTarget || (focusTarget.compareDocumentPosition &&
            (focusTarget.compareDocumentPosition(invalidField.el) & 2))) {
            focusTarget = invalidField.el;
          }
        }
        if (focusTarget && focusTarget.focus) {
          try { focusTarget.focus(); } catch (err) { /* detached */ }
        }
      }
      var detail = { valid: valid, form: form, fields: scoped };
      try {
        form.dispatchEvent(new CustomEvent('zidan:validate', { detail: detail, bubbles: true }));
      } catch (err) {
        try { form.dispatchEvent(new Event('zidan:validate')); } catch (ignored) { /* old browsers */ }
      }
      return valid;
    });
  }

  var ZidanForm = {
    version: VERSION,
    __zidanFormGuard: VERSION,
    themes: THEMES,
    frameworks: FRAMEWORKS.slice(),
    fieldLayouts: FIELD_LAYOUTS.slice(),
    locales: LOCALES,
    fields: fields,
    _register: register,
    _unregister: unregister,
    get: function (target) {
      var node = typeof target === 'string' ? doc.querySelector(target) : target;
      return isElement(node) ? node.__zidanField || null : null;
    },
    init: function (scope, options) {
      return initZidanForms(scope || doc, options || {});
    },
    field: zidanField,
    serialize: serializeForm,
    validate: validateForm,
    refresh: function (scope) {
      initZidanForms(scope || doc, {});
      ZidanForm.fields.slice().forEach(function (field) { field.update(); });
      return ZidanForm.fields.slice();
    },
    destroy: function (scope) {
      var root = scopeRoot(scope);
      if (!root) return 0;
      var count = 0;
      ZidanForm.fields.slice().forEach(function (field) {
        if (inScope(root, field.el)) {
          field.destroy();
          count += 1;
        }
      });
      return count;
    },
    destroyAll: function () {
      ZidanForm.fields.slice().forEach(function (field) { field.destroy(); });
      ZidanForm.fields.length = 0;
      return ZidanForm;
    },
    observe: function (scope, options) {
      var root = scope || doc.body;
      if (!root || !global.MutationObserver) return null;
      var observer = new global.MutationObserver(function (records) {
        records.forEach(function (record) {
          Array.prototype.slice.call(record.addedNodes).forEach(function (node) {
            if (!isElement(node)) return;
            var kind = fieldKindFor(node);
            if (kind) {
              var resolved = normalizeTarget(node, kind);
              if (resolved) createField(resolved.node, resolved.kind, options || {});
            }
            if (node.querySelectorAll) initZidanForms(node, options || {});
          });
        });
        ZidanForm.fields.slice().forEach(function (field) {
          if (!field.el.isConnected) field.destroy();
        });
      });
      observer.observe(root, { childList: true, subtree: true });
      return observer;
    }
  };

  ZidanForm.api = null;

  function registerIcon(name, markup) {
    registerIconInRegistry(name, markup);
    return ZidanForm;
  }

  ZidanForm.registerIcon = registerIcon;
  ZidanForm.icons = ICON_REGISTRY;
  ZidanForm.messages = FIELD_MESSAGES;
  ZidanForm.variants = adapter.variants || {};

  function eachTarget(list, run) {
    toArray(list).forEach(function (entry) {
      if (!entry) return;
      if (typeof entry === 'string') run(entry, null);
      else if (entry.selector) run(String(entry.selector), entry.options || null);
    });
  }

  function initFieldTargets(list, shared) {
    eachTarget(list, function (selector, options) {
      var opts = mergeOptions(shared, options);
      Array.prototype.slice.call(doc.querySelectorAll(selector)).forEach(function (node) {
        if (!isElement(node) || node.__zidanField) return;
        var kind = fieldKindFor(node);
        if (!kind) return;
        var resolved = normalizeTarget(node, kind);
        if (resolved) createField(resolved.node, resolved.kind, opts);
      });
    });
  }

  function initFormScopes(list, fieldOptions) {
    Array.prototype.slice.call(doc.querySelectorAll(FORM_SCOPE_SELECTOR))
      .forEach(function (scope) { initZidanForms(scope, fieldOptions); });
    eachTarget(list, function (selector, options) {
      Array.prototype.slice.call(doc.querySelectorAll(selector)).forEach(function (scope) {
        initZidanForms(scope, mergeOptions(fieldOptions, options));
      });
    });
  }

  function autoInit() {
    if (typeof adapter.autoInit === 'function') {
      adapter.autoInit({
        initFieldList: initFieldList,
        initFieldTargets: initFieldTargets,
        initZidanForms: initZidanForms,
        createField: createField,
        fieldKindFor: fieldKindFor
      });
      return;
    }
    if (!doc) return;
    var config = global.ZIDAN_FORM_CONFIG || global.ZIDAN_SELECT_CONFIG || {};
    if (config.autoInit === false) return;
    if (doc.documentElement.getAttribute('data-zidan-auto-init') === 'false') return;
    var fieldOptions = config.fieldOptions || config.fields || {};
    initFieldTargets(config.fieldTargets, fieldOptions);
    initFormScopes(config.formTargets, fieldOptions);
    initZidanForms(doc, fieldOptions);
  }

  if (doc) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', autoInit);
    else setTimeout(autoInit, 0);
  }

  var api = {
    ZidanForm: ZidanForm,
    registerIcon: registerIcon
  };
  if (adapter.fieldApi !== false) {
    api.zidanField = zidanField;
    api.initZidanForms = initZidanForms;
  }
  api[controlName] = adapter.control;
  if (typeof adapter.extend === 'function') adapter.extend(ZidanForm, api);

  ZidanForm.api = api;
  return { api: api, ZidanForm: ZidanForm, zidanField: zidanField, initZidanForms: initZidanForms, registerIcon: registerIcon };
}
