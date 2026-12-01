/**
 * ZidanForm — pure ES module entry point.
 *
 * Imports the API without scanning or enhancing the document. Use this entry
 * in SSR, tests, or applications that call initZidanForms()/zidanField()
 * themselves. The default zidan-form.mjs entry keeps auto-init for drop-in
 * <script>-style behaviour.
 */
import { restoreAutoInit, runtimeExisted } from './zidan-form.suppress-auto.mjs';
import * as full from './zidan-form.mjs';

const host = typeof window !== 'undefined' ? window : globalThis;
if (typeof document === 'undefined' || runtimeExisted) restoreAutoInit();
const api = (host.ZidanForm && host.ZidanForm.api) || (full.default && full.default.api) || full.default || full;

if (!api.ZidanForm && !api.ZidanSelect && !api.zidanField) {
  throw new Error('ZidanForm: ESM entry did not expose an API.');
}

const core = api.ZidanForm && api.ZidanForm.api ? api.ZidanForm.api : api;

export const ZidanForm = api.ZidanForm;
export const ZidanSelect = core.ZidanSelect;
export const ZidanCheckbox = core.ZidanCheckbox;
export const ZidanRadioGroup = core.ZidanRadioGroup;
export const ZidanFileUpload = core.ZidanFileUpload;
export const ZidanTextField = core.ZidanTextField;
export const zidanSelect = core.zidanSelect;
export const zidanField = core.zidanField;
export const initZidanSelects = core.initZidanSelects;
export const initZidanForms = core.initZidanForms;
export const downscaleImage = core.downscaleImage;
export const registerIcon = core.registerIcon;
export const formatPhone = core.formatPhone;
export const detectPhoneCountry = core.detectPhoneCountry;

export default ZidanForm;
