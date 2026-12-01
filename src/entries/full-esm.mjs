/*
 * Full static ESM entry. esbuild writes zidan-form.mjs from this graph.
 * Default export is ZidanForm; CommonJS stays on zidan-form.js.
 */
import { api } from '../runtime/full-runtime.mjs';

if (typeof window !== 'undefined' && !window.ZidanForm) {
  window.ZidanForm = api.ZidanForm;
  if (api.ZidanSelect) {
    window.ZidanSelect = api.ZidanSelect;
    window.zidanSelect = api.zidanSelect;
    window.initZidanSelects = api.initZidanSelects;
  }
  if (api.zidanField) window.zidanField = api.zidanField;
  if (api.initZidanForms) window.initZidanForms = api.initZidanForms;
  if (api.registerIcon) window.registerZidanIcon = api.registerIcon;
}

export const ZidanForm = api.ZidanForm;
export const ZidanSelect = api.ZidanSelect;
export const ZidanCheckbox = api.ZidanCheckbox;
export const ZidanRadioGroup = api.ZidanRadioGroup;
export const ZidanFileUpload = api.ZidanFileUpload;
export const ZidanTextField = api.ZidanTextField;
export const zidanSelect = api.zidanSelect;
export const zidanField = api.zidanField;
export const initZidanSelects = api.initZidanSelects;
export const initZidanForms = api.initZidanForms;
export const downscaleImage = api.downscaleImage;
export const registerIcon = api.registerIcon;
export const formatPhone = api.formatPhone;
export const detectPhoneCountry = api.detectPhoneCountry;
export default api.ZidanForm;
