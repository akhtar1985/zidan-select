/*
 * Classic checkbox entry. esbuild turns this graph into the UMD-style
 * dist/checkbox/zidan-checkbox.js that the package has always shipped.
 */
import { api } from '../runtime/checkbox-runtime.mjs';

if (typeof window !== 'undefined' && !window.ZidanForm) {
  window.ZidanForm = api.ZidanForm;
  window.ZidanCheckbox = api.ZidanCheckbox;
  window.zidanField = api.zidanField;
  window.initZidanForms = api.initZidanForms;
  window.registerZidanIcon = api.registerIcon;
}

export const ZidanForm = api.ZidanForm;
export const ZidanCheckbox = api.ZidanCheckbox;
export const zidanField = api.zidanField;
export const initZidanForms = api.initZidanForms;
export const registerIcon = api.registerIcon;
export default api;
