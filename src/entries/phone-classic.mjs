/* The classic phone entry: the same helpers on window.ZidanPhone and as a
   CommonJS object. It never imports the form runtime or a control. */
import { formatPhone, detectPhoneCountry } from '../core/phone.mjs';

const api = { formatPhone, detectPhoneCountry };
const host = typeof window !== 'undefined' ? window : globalThis;
host.ZidanPhone = api;

export { formatPhone, detectPhoneCountry };
export default api;
