/*
 * File-only runtime adapter.
 *
 * The shared field runtime supplies registry, serialization, validation,
 * auto-init and lifecycle. This adapter adds the file constructor, kind
 * inference, variants and the image-downscale helper.
 */
import { isElement, hasClass } from '../core/shared.mjs';
import { FILE_VARIANTS } from '../core/fields.mjs';
import { ZidanFileUpload, downscaleImage } from '../controls/file.mjs';
import { createFieldRuntime } from './field-runtime.mjs';

function kindFor(node) {
  if (!isElement(node)) return null;
  if (String(node.getAttribute('data-zidan') || '').toLowerCase() === 'file') return 'file';
  if (node.hasAttribute('data-zidan-file')) return 'file';
  if (String(node.type || '').toLowerCase() === 'file') return 'file';
  if (hasClass(node, 'zidan-field') && String(node.type || '').toLowerCase() === 'file') return 'file';
  return null;
}

function extend(ZidanForm, api) {
  ZidanForm.downscaleImage = downscaleImage;
  api.downscaleImage = downscaleImage;
}

export const { api, ZidanForm, zidanField, initZidanForms, registerIcon } = createFieldRuntime({
  control: ZidanFileUpload,
  controlName: 'ZidanFileUpload',
  controls: { file: ZidanFileUpload },
  kindFor: kindFor,
  variants: { file: FILE_VARIANTS.slice() },
  extend: extend
});
