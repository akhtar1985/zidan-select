/*
 * Radio-group-only runtime adapter.
 *
 * The shared field runtime supplies registry, serialization, validation,
 * auto-init and lifecycle; this file only declares the radio constructor,
 * how a radio input resolves to its fieldset and the public variants.
 */
import { isElement } from '../core/shared.mjs';
import { RADIO_VARIANTS } from '../core/fields.mjs';
import { ZidanRadioGroup } from '../controls/radio.mjs';
import { createFieldRuntime } from './field-runtime.mjs';

function kindFor(node) {
  if (!isElement(node)) return null;
  var flag = String(node.getAttribute('data-zidan') || '').toLowerCase();
  if (flag === 'radio' || flag === 'radio-group') return 'radio-group';
  if (node.hasAttribute('data-zidan-radio-group')) return 'radio-group';
  if (node.hasAttribute('data-zidan-radio')) return 'radio';
  if (String(node.type || '').toLowerCase() === 'radio') return 'radio';
  if (node.tagName === 'FIELDSET' && node.querySelector('input[type="radio"]')) return 'radio-group';
  return null;
}

function normalize(node, kind) {
  if (kind === 'radio' || kind === 'radio-group') {
    if (/^INPUT$/i.test(node.tagName)) {
      node = node.closest ? node.closest('fieldset, [data-zidan-radio-group]') : null;
      if (!node) return null;
    }
    return { node: node, kind: 'radio-group' };
  }
  return { node: node, kind: kind };
}

export const { api, ZidanForm, zidanField, initZidanForms, registerIcon } = createFieldRuntime({
  control: ZidanRadioGroup,
  controlName: 'ZidanRadioGroup',
  controls: { 'radio-group': ZidanRadioGroup, radio: ZidanRadioGroup },
  kindFor: kindFor,
  normalize: normalize,
  variants: { radio: RADIO_VARIANTS.slice() }
});
