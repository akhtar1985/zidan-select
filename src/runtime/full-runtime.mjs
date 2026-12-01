/*
 * Full runtime: select plus every field control in one graph.
 *
 * The shared field runtime owns the ZidanForm facade, field registry,
 * serialization, validation and lifecycle. This adapter adds the full kind
 * inference, all five constructors, select statics and the combined auto-init.
 */
import {
  doc, global, FORM_SCOPE_SELECTOR, isElement, hasClass, mergeOptions, toArray
} from '../core/shared.mjs';
import {
  CHECKBOX_VARIANTS, SWITCH_STYLES, RADIO_VARIANTS, FILE_VARIANTS, RANGE_VARIANTS
} from '../core/fields.mjs';
import {
  PHONE_COUNTRIES, PHONE_FORMATS, formatPhone, detectPhoneCountry
} from '../core/phone.mjs';
import { ZidanCheckbox } from '../controls/checkbox.mjs';
import { ZidanRadioGroup } from '../controls/radio.mjs';
import { ZidanFileUpload, downscaleImage } from '../controls/file.mjs';
import {
  ZidanTextField, TEXT_TYPES, STEPPER_MODES, maskRaw, formatMasked
} from '../controls/text.mjs';
import {
  ZidanSelect, zidanSelect, initZidanSelects, initSelectTargets,
  initScopeSelects, installSelectStatics
} from './select-core.mjs';
import { createFieldRuntime } from './field-runtime.mjs';

var FIELD_KINDS = ['checkbox', 'radio', 'radio-group', 'file', 'input', 'textarea'];

function kindFor(node) {
  if (!isElement(node)) return null;
  var flag = String(node.getAttribute('data-zidan') || '').toLowerCase();
  if (FIELD_KINDS.indexOf(flag) !== -1) return flag;
  if (node.hasAttribute('data-zidan-radio-group')) return 'radio-group';
  if (node.hasAttribute('data-zidan-radio')) return 'radio';
  if (node.hasAttribute('data-zidan-checkbox') || node.hasAttribute('data-zidan-switch')) return 'checkbox';
  if (node.hasAttribute('data-zidan-file')) return 'file';
  if (node.hasAttribute('data-zidan-textarea')) return 'textarea';
  if (node.hasAttribute('data-zidan-input')) return 'input';
  var type = String(node.type || '').toLowerCase();
  if (type === 'checkbox') return 'checkbox';
  if (type === 'radio') return 'radio';
  if (type === 'file') return 'file';
  if (hasClass(node, 'zidan-field')) {
    if (node.tagName === 'FIELDSET') return node.querySelector('input[type="radio"]') ? 'radio-group' : null;
    if (node.tagName === 'TEXTAREA') return 'textarea';
    if (node.tagName !== 'INPUT') return null;
    if (type === 'radio') return null;
    if (TEXT_TYPES.indexOf(type) !== -1) return 'input';
  }
  // explicit zidanField() calls also accept unmarked text controls; auto-init
  // only selects marked nodes, so this does not swallow plain page inputs
  if (node.tagName === 'TEXTAREA') return 'textarea';
  if (node.tagName === 'INPUT' && TEXT_TYPES.indexOf(type) !== -1) return 'input';
  return null;
}

function normalize(node, kind) {
  if (kind !== 'radio' && kind !== 'radio-group') return { node: node, kind: kind };
  if (/^INPUT$/i.test(node.tagName)) {
    var group = node.closest ? node.closest('fieldset, [data-zidan-radio-group]') : null;
    if (!group) return null;
    return { node: group, kind: 'radio-group' };
  }
  return { node: node, kind: 'radio-group' };
}

function initFullScope(scope, selectOptions, fieldOptions, runtime) {
  initScopeSelects(scope, selectOptions);
  var files = Array.prototype.slice.call(scope.querySelectorAll('input[type="file"]'));
  runtime.initFieldList(files, fieldOptions);
  runtime.initZidanForms(scope, fieldOptions);
}

function initFullFormScopes(list, selectOptions, fieldOptions, runtime) {
  Array.prototype.slice.call(doc.querySelectorAll(FORM_SCOPE_SELECTOR))
    .forEach(function (scope) { initFullScope(scope, selectOptions, fieldOptions, runtime); });
  toArray(list).forEach(function (entry) {
    if (!entry) return;
    var selector = typeof entry === 'string' ? entry : entry.selector;
    if (!selector) return;
    var options = typeof entry === 'string' ? null : entry.options || null;
    Array.prototype.slice.call(doc.querySelectorAll(selector)).forEach(function (scope) {
      initFullScope(scope, mergeOptions(selectOptions, options), mergeOptions(fieldOptions, options), runtime);
    });
  });
}

function autoInit(runtime) {
  if (!doc) return;
  var config = global.ZIDAN_FORM_CONFIG || global.ZIDAN_SELECT_CONFIG || {};
  if (config.autoInit === false) return;
  if (ZidanSelect.autoInit === false) return;
  if (doc.documentElement.getAttribute('data-zidan-auto-init') === 'false') return;

  var selectOptions = config.options || {};
  var fieldOptions = config.fieldOptions || config.fields || {};
  if (config.selector) {
    initSelectTargets(config.selector, selectOptions);
  } else {
    initSelectTargets(config.targets || config.selectors, selectOptions);
  }
  runtime.initFieldTargets(config.fieldTargets, fieldOptions);
  initFullFormScopes(config.formTargets, selectOptions, fieldOptions, runtime);
  if (!config.selector) initZidanSelects(doc, selectOptions);
  runtime.initZidanForms(doc, fieldOptions);
}

function extend(ZidanForm, api) {
  installSelectStatics(ZidanForm);

  // the full facade also owns select instances, so scoped destroy and
  // destroyAll must tear down both registries (the field runtime alone does not)
  var destroyFields = ZidanForm.destroy;
  var destroyAllFields = ZidanForm.destroyAll;
  ZidanForm.destroy = function (scope) {
    var count = destroyFields(scope);
    if (ZidanSelect.destroy) count += ZidanSelect.destroy(scope);
    return count;
  };
  ZidanForm.destroyAll = function () {
    destroyAllFields();
    if (ZidanSelect.destroyAll) ZidanSelect.destroyAll();
    return ZidanForm;
  };

  ZidanForm.phoneCountries = PHONE_COUNTRIES;
  ZidanForm.phoneFormats = PHONE_FORMATS.slice();
  ZidanForm.formatPhone = formatPhone;
  ZidanForm.detectPhoneCountry = detectPhoneCountry;
  ZidanForm.mask = function (value, pattern) {
    return formatMasked(value, pattern);
  };
  ZidanForm.unmask = function (value) {
    return maskRaw(value);
  };
  ZidanForm.stepperModes = STEPPER_MODES.slice();
  ZidanForm.downscaleImage = downscaleImage;

  api.ZidanSelect = ZidanSelect;
  api.zidanSelect = zidanSelect;
  api.initZidanSelects = initZidanSelects;
  api.ZidanCheckbox = ZidanCheckbox;
  api.ZidanRadioGroup = ZidanRadioGroup;
  api.ZidanFileUpload = ZidanFileUpload;
  api.ZidanTextField = ZidanTextField;
  api.downscaleImage = downscaleImage;
  api.formatPhone = formatPhone;
  api.detectPhoneCountry = detectPhoneCountry;
}

export const { api, ZidanForm, zidanField, initZidanForms, registerIcon } = createFieldRuntime({
  control: ZidanTextField,
  controlName: 'ZidanTextField',
  controls: {
    checkbox: ZidanCheckbox,
    radio: ZidanRadioGroup,
    'radio-group': ZidanRadioGroup,
    file: ZidanFileUpload,
    input: ZidanTextField,
    textarea: ZidanTextField
  },
  kindFor: kindFor,
  normalize: normalize,
  variants: {
    checkbox: CHECKBOX_VARIANTS.slice(),
    switch: SWITCH_STYLES.slice(),
    radio: RADIO_VARIANTS.slice(),
    file: FILE_VARIANTS.slice(),
    range: RANGE_VARIANTS.slice()
  },
  autoInit: autoInit,
  extend: extend
});
