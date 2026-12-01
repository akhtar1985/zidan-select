/*
 * Checkbox-only runtime adapter.
 *
 * The shared field runtime supplies registry, serialization, validation,
 * auto-init and lifecycle; this file only declares which control is present
 * and how a checkbox input is recognised.
 */
import { isElement } from '../core/shared.mjs';
import {
  CHECKBOX_VARIANTS, SWITCH_STYLES
} from '../core/fields.mjs';
import { ZidanCheckbox } from '../controls/checkbox.mjs';
import { createFieldRuntime } from './field-runtime.mjs';

function kindFor(node) {
  if (!isElement(node)) return null;
  var flag = String(node.getAttribute('data-zidan') || '').toLowerCase();
  if (flag === 'checkbox' || flag === 'switch') return 'checkbox';
  if (node.hasAttribute('data-zidan-checkbox') || node.hasAttribute('data-zidan-switch')) return 'checkbox';
  if (String(node.type || '').toLowerCase() === 'checkbox') return 'checkbox';
  return null;
}

export const { api, ZidanForm, zidanField, initZidanForms, registerIcon } = createFieldRuntime({
  control: ZidanCheckbox,
  controlName: 'ZidanCheckbox',
  controls: { checkbox: ZidanCheckbox },
  kindFor: kindFor,
  variants: { checkbox: CHECKBOX_VARIANTS.slice(), switch: SWITCH_STYLES.slice() }
});
