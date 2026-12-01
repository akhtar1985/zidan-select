/*
 * Select-only runtime.
 *
 * Select has its own factory and registry (ZidanSelect.instances), so it does
 * not need the field registry or any field constructor. This module builds the
 * small shared form facade, then installs the shared select behavior. No
 * checkbox, radio, file or text code is imported.
 */
import {
  doc, global, VERSION, THEMES, FRAMEWORKS, LOCALES,
  FIELD_LAYOUTS, FIELD_MESSAGES, FORM_SCOPE_SELECTOR, ICON_REGISTRY,
  mergeOptions, isElement, registerIcon as registerIconInRegistry
} from '../core/shared.mjs';
import {
  ZidanSelect, zidanSelect, initZidanSelects, initSelectTargets,
  initScopeSelects, installSelectStatics
} from './select-core.mjs';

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
  var nativeValid = true;
  try { nativeValid = form.checkValidity(); } catch (err) { nativeValid = true; }
  if (!nativeValid && cfg.focus !== false) {
    var focusTarget = null;
    try { focusTarget = form.querySelector(':invalid'); } catch (err) { focusTarget = null; }
    if (focusTarget && focusTarget.focus) {
      try { focusTarget.focus(); } catch (err) { /* detached */ }
    }
  }
  var detail = { valid: nativeValid, form: form, fields: [] };
  try {
    form.dispatchEvent(new CustomEvent('zidan:validate', { detail: detail, bubbles: true }));
  } catch (err) {
    try { form.dispatchEvent(new Event('zidan:validate')); } catch (ignored) { /* old browsers */ }
  }
  return Promise.resolve(nativeValid);
}

var ZidanForm = {
  version: VERSION,
  __zidanFormGuard: VERSION,
  themes: THEMES,
  frameworks: FRAMEWORKS.slice(),
  fieldLayouts: FIELD_LAYOUTS.slice(),
  locales: LOCALES,
  fields: [],
  _register: function () {},
  _unregister: function () {},
  get: function () { return null; },
  init: function () { return []; },
  field: function () { return null; },
  serialize: serializeForm,
  validate: validateForm,
  refresh: function () { return []; },
  destroy: function () { return 0; },
  destroyAll: function () { return ZidanForm; },
  observe: function () { return null; }
};

ZidanForm.messages = FIELD_MESSAGES;
ZidanForm.variants = {};
ZidanForm.api = null;

function registerIcon(name, markup) {
  registerIconInRegistry(name, markup);
  return ZidanForm;
}

ZidanForm.registerIcon = registerIcon;
ZidanForm.icons = ICON_REGISTRY;

installSelectStatics(ZidanForm);

function autoInit() {
  if (!doc) return;
  var config = global.ZIDAN_FORM_CONFIG || global.ZIDAN_SELECT_CONFIG || {};
  if (config.autoInit === false) return;
  if (ZidanSelect.autoInit === false) return;
  if (doc.documentElement.getAttribute('data-zidan-auto-init') === 'false') return;

  var selectOptions = config.options || {};
  if (config.selector) {
    initSelectTargets(config.selector, selectOptions);
  } else {
    initSelectTargets(config.targets || config.selectors, selectOptions);
  }
  Array.prototype.slice.call(doc.querySelectorAll(FORM_SCOPE_SELECTOR))
    .forEach(function (scope) { initScopeSelects(scope, selectOptions); });
  if (!config.selector) initZidanSelects(doc, selectOptions);
}

var api = {
  ZidanForm: ZidanForm,
  ZidanSelect: ZidanSelect,
  zidanSelect: zidanSelect,
  initZidanSelects: initZidanSelects,
  registerIcon: registerIcon
};
ZidanForm.api = api;

if (doc) {
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', autoInit);
  else setTimeout(autoInit, 0);
}

export { api };
