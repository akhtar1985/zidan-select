/*
 * Static ESM select entry. Default export stays ZidanForm; CommonJS returns the
 * API object.
 */
import { api } from '../runtime/select-runtime.mjs';

if (typeof window !== 'undefined' && !window.ZidanForm) {
  window.ZidanForm = api.ZidanForm;
  window.ZidanSelect = api.ZidanSelect;
  window.zidanSelect = api.zidanSelect;
  window.initZidanSelects = api.initZidanSelects;
  window.registerZidanIcon = api.registerIcon;
}

export const ZidanForm = api.ZidanForm;
export const ZidanSelect = api.ZidanSelect;
export const zidanSelect = api.zidanSelect;
export const initZidanSelects = api.initZidanSelects;
export const registerIcon = api.registerIcon;
export default api.ZidanForm;
