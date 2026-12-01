/**
 * Internal companion to zidan-form.pure.mjs.
 *
 * The runtime schedules an automatic DOM scan. A pure import needs the API
 * without that scan. This module places a one-shot autoInit getter on the
 * configuration object before zidan-form.mjs evaluates; the first time the
 * runtime reads autoInit it receives false and the original configuration is
 * restored. The getter is also restored if the pure entry is imported
 * without a document.
 */
const host = typeof window !== 'undefined' ? window : globalThis;
export const runtimeExisted = !!(host.ZidanForm && host.ZidanForm.__zidanFormGuard);
const hadGlobal = Object.prototype.hasOwnProperty.call(host, 'ZIDAN_FORM_CONFIG');
const original = host.ZIDAN_FORM_CONFIG;
let config = original;
let replaced = false;

if (!config || typeof config !== 'object') {
  config = {};
  host.ZIDAN_FORM_CONFIG = config;
  replaced = true;
}

const hadOwnAutoInit = Object.prototype.hasOwnProperty.call(config, 'autoInit');
const descriptor = hadOwnAutoInit ? Object.getOwnPropertyDescriptor(config, 'autoInit') : null;
let active = false;

function restore() {
  if (!active) return;
  active = false;
  if (replaced) {
    if (host.ZIDAN_FORM_CONFIG === config) {
      if (hadGlobal) host.ZIDAN_FORM_CONFIG = original;
      else delete host.ZIDAN_FORM_CONFIG;
    }
    return;
  }
  if (descriptor) Object.defineProperty(config, 'autoInit', descriptor);
  else delete config.autoInit;
}

function suppress() {
  Object.defineProperty(config, 'autoInit', {
    configurable: true,
    enumerable: true,
    get: function () { restore(); return false; }
  });
  active = true;
}

try {
  suppress();
} catch (err) {
  config = Object.assign({}, config);
  host.ZIDAN_FORM_CONFIG = config;
  replaced = true;
  suppress();
}

export function restoreAutoInit() {
  restore();
}
