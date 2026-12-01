'use strict';
/**
 * ZidanForm — pure CommonJS entry point.
 *
 * Same API as require('zidan-select') without the automatic DOM scan.
 */
const host = typeof window !== 'undefined' ? window : globalThis;
const runtimeExisted = !!(host.ZidanForm && host.ZidanForm.__zidanFormGuard);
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
let api;
try {
  const classic = require('./zidan-form.js');
  api = (host.ZidanForm && host.ZidanForm.api) || classic.default || classic;
} finally {
  if (typeof document === 'undefined' || runtimeExisted) restore();
}
if (!api || (!api.ZidanForm && !api.ZidanSelect && !api.zidanField)) {
  throw new Error('ZidanForm: core script did not expose an API.');
}
module.exports = api;
