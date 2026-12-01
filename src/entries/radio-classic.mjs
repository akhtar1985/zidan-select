/*
 * Classic radio entry. esbuild turns this graph into the UMD-style
 * dist/radio/zidan-radio.js that the package has always shipped.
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
export default api;
