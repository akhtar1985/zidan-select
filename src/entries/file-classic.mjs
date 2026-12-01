/*
 * Classic file entry. esbuild turns this graph into dist/file/zidan-file.js.
 */
import { api } from '../runtime/file-runtime.mjs';

if (typeof window !== 'undefined' && !window.ZidanForm) {
  window.ZidanForm = api.ZidanForm;
  window.ZidanFileUpload = api.ZidanFileUpload;
  window.zidanField = api.zidanField;
  window.initZidanForms = api.initZidanForms;
  window.registerZidanIcon = api.registerIcon;
  window.downscaleImage = api.downscaleImage;
}

export const ZidanForm = api.ZidanForm;
export const ZidanFileUpload = api.ZidanFileUpload;
export const zidanField = api.zidanField;
export const initZidanForms = api.initZidanForms;
export const registerIcon = api.registerIcon;
export const downscaleImage = api.downscaleImage;
export default api;
