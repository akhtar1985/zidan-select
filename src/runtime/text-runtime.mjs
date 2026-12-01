/*
 * Text-only runtime adapter.
 *
 * The shared field runtime supplies registry, serialization, validation,
 * auto-init and lifecycle. This adapter adds the text constructor, its
 * text-like kind inference, and the phone/mask helpers the text build exposes.
 */
import { isElement, hasClass } from '../core/shared.mjs';
import { RANGE_VARIANTS } from '../core/fields.mjs';
import {
  PHONE_COUNTRIES, PHONE_FORMATS, formatPhone, detectPhoneCountry
} from '../core/phone.mjs';
import {
  ZidanTextField, TEXT_TYPES, STEPPER_MODES, maskRaw, formatMasked
} from '../controls/text.mjs';
import { createFieldRuntime } from './field-runtime.mjs';

function kindFor(node) {
  if (!isElement(node)) return null;
  var flag = String(node.getAttribute('data-zidan') || '').toLowerCase();
  if (flag === 'input' || flag === 'textarea') return flag;
  if (node.hasAttribute('data-zidan-textarea')) return 'textarea';
  if (node.hasAttribute('data-zidan-input')) return 'input';
  if (node.tagName === 'TEXTAREA') return 'textarea';
  if (node.tagName !== 'INPUT') return null;
  if (TEXT_TYPES.indexOf(String(node.type || '').toLowerCase()) !== -1) return 'input';
  if (hasClass(node, 'zidan-field')) return 'input';
  return null;
}

function extend(ZidanForm, api) {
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
  api.formatPhone = formatPhone;
  api.detectPhoneCountry = detectPhoneCountry;
}

export const { api, ZidanForm, zidanField, initZidanForms, registerIcon } = createFieldRuntime({
  control: ZidanTextField,
  controlName: 'ZidanTextField',
  controls: { input: ZidanTextField, textarea: ZidanTextField },
  kindFor: kindFor,
  variants: { range: RANGE_VARIANTS.slice() },
  extend: extend
});
