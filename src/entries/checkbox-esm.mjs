/*
 * Static ESM checkbox entry. Kept separate from the classic entry so the
 * default export stays ZidanForm while CommonJS keeps returning the API object.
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
export default api.ZidanForm;
