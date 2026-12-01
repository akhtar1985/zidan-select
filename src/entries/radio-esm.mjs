/*
 * Static ESM radio entry. Kept separate from the classic entry so the
 * default export stays ZidanForm while CommonJS keeps returning the API object.
 */
import { api } from '../runtime/radio-runtime.mjs';

if (typeof window !== 'undefined' && !window.ZidanForm) {
  window.ZidanForm = api.ZidanForm;
  window.ZidanRadioGroup = api.ZidanRadioGroup;
  window.zidanField = api.zidanField;
  window.initZidanForms = api.initZidanForms;
  window.registerZidanIcon = api.registerIcon;
}

export const ZidanForm = api.ZidanForm;
export const ZidanRadioGroup = api.ZidanRadioGroup;
export const zidanField = api.zidanField;
export const initZidanForms = api.initZidanForms;
export const registerIcon = api.registerIcon;
export default api.ZidanForm;
