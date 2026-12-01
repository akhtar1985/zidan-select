/*
 * Select factory, auto-init helpers and ZidanSelect statics.
 *
 * Shared by the select-only runtime and the full runtime. This module owns no
 * form facade, so both runtimes can install the same select behavior.
 */
import {
  doc, global, VERSION, LAYOUTS, SCROLLBARS, FRAMEWORKS, LOCALES,
  SELECT_SELECTOR, mergeOptions, isElement, inScope, scopeRoot, toArray
} from '../core/shared.mjs';
import { ZidanSelect, DEFAULTS } from '../controls/select.mjs';

function zidanSelect(target, options) {
  var nodes = [];
  if (typeof target === 'string') {
    nodes = Array.prototype.slice.call(doc.querySelectorAll(target));
  } else if (target && typeof target.length === 'number' && !isElement(target) && target !== global) {
    nodes = Array.prototype.slice.call(target);
  } else if (isElement(target)) {
    nodes = [target];
  }

  var instances = nodes.map(function (node) {
    var instance = new ZidanSelect(node, options || {});
    ZidanSelect.instances.push(instance);
    return instance;
  });

  return instances.length === 1 ? instances[0] : instances;
}

function initSelectList(nodes, options) {
  return nodes.filter(function (node) {
    return isElement(node) && !node.__zidanSelect;
  }).map(function (node) {
    ZidanSelect.instances.push(new ZidanSelect(node, options || {}));
    return node.__zidanSelect;
  });
}

function initZidanSelects(container, options) {
  var scope = container || doc;
  if (!scope || !scope.querySelectorAll) return [];
  var nodes = Array.prototype.slice.call(scope.querySelectorAll(SELECT_SELECTOR));
  if (isElement(scope) && scope.matches && scope.matches(SELECT_SELECTOR)) nodes.unshift(scope);
  return initSelectList(nodes, options);
}

function eachTarget(list, run) {
  toArray(list).forEach(function (entry) {
    if (!entry) return;
    if (typeof entry === 'string') run(entry, null);
    else if (entry.selector) run(String(entry.selector), entry.options || null);
  });
}

function initSelectTargets(list, shared) {
  eachTarget(list, function (selector, options) {
    initSelectList(Array.prototype.slice.call(doc.querySelectorAll(selector)),
      mergeOptions(shared, options));
  });
}

function initScopeSelects(scope, options) {
  var selector = SELECT_SELECTOR + ', select';
  var nodes = Array.prototype.slice.call(scope.querySelectorAll(selector));
  if (isElement(scope) && scope.matches && scope.matches(selector)) nodes.unshift(scope);
  return initSelectList(nodes, options);
}

function installSelectStatics(ZidanForm) {
  ZidanSelect.version = VERSION;
  ZidanSelect.__zidanSelectGuard = VERSION;
  ZidanSelect.layouts = LAYOUTS.slice();
  ZidanSelect.frameworks = FRAMEWORKS.slice();
  ZidanSelect.scrollbars = SCROLLBARS.slice();
  ZidanSelect.defaults = DEFAULTS;
  ZidanSelect.locales = LOCALES;
  ZidanSelect.registerIcon = ZidanForm.registerIcon;
  ZidanSelect.icons = ZidanForm.icons;
  ZidanSelect.cacheLimit = 50;
  ZidanSelect.get = function (target) {
    var element = typeof target === 'string' ? doc.querySelector(target) : target;
    if (!isElement(element)) return null;
    return element.__zidanSelect || null;
  };
  ZidanSelect.instances = [];
  ZidanSelect.destroy = function (scope) {
    var root = scopeRoot(scope);
    if (!root) return 0;
    var count = 0;
    ZidanSelect.instances.slice().forEach(function (instance) {
      if (inScope(root, instance.el)) {
        instance.destroy();
        count += 1;
      }
    });
    return count;
  };
  ZidanSelect.destroyAll = function () {
    ZidanSelect.destroy(doc);
    ZidanSelect.instances = [];
  };
  return ZidanSelect;
}

export {
  ZidanSelect, DEFAULTS, zidanSelect, initSelectList, initZidanSelects,
  initSelectTargets, initScopeSelects, installSelectStatics
};
