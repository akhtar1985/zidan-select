/*
 * Static ESM text entry. Default export stays ZidanForm; CommonJS returns the
 * API object.
 */
import { api } from '../runtime/text-runtime.mjs';

if (typeof window !== 'undefined' && !window.ZidanForm) {
  window.ZidanForm = api.ZidanForm;
  window.ZidanTextField = api.ZidanTextField;
  window.zidanField = api.zidanField;
  window.initZidanForms = api.initZidanForms;
  window.registerZidanIcon = api.registerIcon;
  window.formatPhone = api.formatPhone;
  window.detectPhoneCountry = api.detectPhoneCountry;
}

export const ZidanForm = api.ZidanForm;
export const ZidanTextField = api.ZidanTextField;
export const zidanField = api.zidanField;
export const initZidanForms = api.initZidanForms;
export const registerIcon = api.registerIcon;
export const formatPhone = api.formatPhone;
export const detectPhoneCountry = api.detectPhoneCountry;
export default api.ZidanForm;
