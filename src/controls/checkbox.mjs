/*
 * Checkbox and switch control.
 * Extracted from zidan-form.js.
 */
import { doc, el, addClass, isThenable, pickList } from '../core/shared.mjs';
import {
  ZidanFieldBase, CHECKBOX_VARIANTS, SWITCH_STYLES, textWithout
} from '../core/fields.mjs';
import { register } from '../core/registry.mjs';

/* ---------------- checkbox ---------------- */

  function ZidanCheckbox(target, options) {
    if (!(this instanceof ZidanCheckbox)) return new ZidanCheckbox(target, options);
    if (!/^checkbox$/i.test(target.type)) {
      throw new Error('ZidanCheckbox: expected an <input type="checkbox">.');
    }
    ZidanFieldBase.call(this, target, options, 'checkbox');
    var self = this;
    var input = target;
    var variant = pickList(
      this.opts.variant || input.getAttribute('data-zidan-variant') ||
        (input.hasAttribute('data-zidan-switch') ? 'switch' : 'default'),
      CHECKBOX_VARIANTS,
      'default'
    );
    this.variant = variant;
    var switchStyle = pickList(
      this.opts.switchStyle || input.getAttribute('data-zidan-switch-style'),
      SWITCH_STYLES,
      'ios'
    );
    this.switchStyle = switchStyle;

    var originalParent = input.parentNode;
    var originalNext = input.nextSibling;
    var wrappingLabel = input.closest ? input.closest('label') : null;
    var externalLabel = null;
    var labelText = this.opts.label || input.getAttribute('data-zidan-label') || '';

    if (!labelText) {
      if (wrappingLabel) {
        labelText = textWithout(wrappingLabel, input);
      } else if (input.labels && input.labels[0]) {
        externalLabel = input.labels[0];
        labelText = textWithout(externalLabel, input);
      }
    }

    var root = this._scope('checkbox');
    root.setAttribute('data-zs-variant', variant);
    root.setAttribute('data-zs-switch-style', switchStyle);
    // mount outside the original <label>: it is removed once its text is moved
    var mountParent = wrappingLabel && wrappingLabel.parentNode ? wrappingLabel.parentNode : originalParent;
    var mountBefore = wrappingLabel && wrappingLabel.parentNode ? wrappingLabel : input;
    mountParent.insertBefore(root, mountBefore);

    // reuse the author's <label> when there is one, so destroy() can put the
    // original markup back untouched
    var check = wrappingLabel || doc.createElement('label');
    addClass(check, 'zs-check');
    if (!wrappingLabel) check.setAttribute('for', this.id);

    var indicator = el('span', variant === 'switch' ? 'zs-switch-track' : 'zs-check-box', { 'aria-hidden': 'true' });
    if (variant === 'switch') {
      indicator.appendChild(el('span', 'zs-switch-on', { 'aria-hidden': 'true' },
        this.opts.onLabel || input.getAttribute('data-zidan-on-label') || 'ON'));
      indicator.appendChild(el('span', 'zs-switch-off', { 'aria-hidden': 'true' },
        this.opts.offLabel || input.getAttribute('data-zidan-off-label') || 'OFF'));
    }
    var text = el('span', 'zs-check-label');
    text.textContent = labelText || '';
    var description = this.opts.description || input.getAttribute('data-zidan-description');
    if (description) {
      var desc = el('span', 'zs-check-desc');
      desc.textContent = description;
      text.appendChild(desc);
      root.classList.add('zs-field--has-description');
    }

    if (wrappingLabel) {
      Array.prototype.slice.call(check.childNodes).forEach(function (node) {
        if (node.nodeType === 3) node.parentNode.removeChild(node);
      });
      check.insertBefore(indicator, input);
      if (input.parentNode !== check) check.appendChild(input);
      check.appendChild(text);
    } else {
      check.appendChild(indicator);
      check.appendChild(input);
      check.appendChild(text);
    }
    root.appendChild(check);

    if (externalLabel) {
      externalLabel.hidden = true;
      externalLabel.setAttribute('data-zs-hidden-label', 'true');
      this._cleanups.push(function () {
        externalLabel.hidden = false;
        externalLabel.removeAttribute('data-zs-hidden-label');
      });
    }

    var hintText = this.opts.hint || input.getAttribute('data-zidan-hint');
    if (hintText) {
      var hint = el('p', 'zs-field__hint', { id: this.id + '-hint' }, hintText);
      root.appendChild(hint);
      this._addDescribedBy(input, this.id + '-hint');
    }

    this.check = check;
    this._restoreInput = function () {
      var parent = root.parentNode || originalParent;
      var anchor = root.parentNode ? root : null;
      if (wrappingLabel) {
        if (indicator.parentNode) indicator.parentNode.removeChild(indicator);
        if (text.parentNode) text.parentNode.removeChild(text);
        if (labelText) check.appendChild(doc.createTextNode(' ' + labelText));
        check.classList.remove('zs-check');
        parent.insertBefore(check, anchor);
        input.classList.remove('zs-native-input');
        return;
      }
      parent.insertBefore(input, anchor);
      input.classList.remove('zs-native-input');
    };

    addClass(input, 'zs-native-input');
    if (this.opts.indeterminate || input.hasAttribute('data-zidan-indeterminate')) {
      input.indeterminate = true;
    }

    this.on(input, 'change', function () {
      self.update();
      self.emit('change', { checked: input.checked, value: input.value });
      self.call('onChange', { checked: input.checked, value: input.value, instance: self });
    });
    this._bindValidity();

    input.__zidanField = this;
    this.update();
    this.emit('init', { variant: variant });
    this.call('onInit', { instance: this, variant: variant });
    register(this);
  }

  ZidanCheckbox.prototype = Object.create(ZidanFieldBase.prototype);
  ZidanCheckbox.prototype.constructor = ZidanCheckbox;

  ZidanCheckbox.prototype._sync = function () {
    var input = this.el;
    var checked = !!input.checked;
    var indeterminate = !!input.indeterminate;
    this.root.classList.toggle('zs-field--checked', checked);
    this.root.classList.toggle('zs-field--indeterminate', indeterminate);
    this.root.classList.toggle('zs-field--disabled', !!input.disabled);
    this.check.classList.toggle('zs-check--checked', checked);
    this.check.classList.toggle('zs-check--indeterminate', indeterminate);
    this.check.classList.toggle('zs-check--disabled', !!input.disabled);
  };

  ZidanCheckbox.prototype.setIndeterminate = function (on) {
    this.el.indeterminate = !!on;
    return this.update();
  };

  ZidanCheckbox.prototype.setChecked = function (on) {
    this.el.checked = !!on;
    this.el.indeterminate = false;
    this.el.dispatchEvent(new Event('change', { bubbles: true }));
    return this.update();
  };

  ZidanCheckbox.prototype.isChecked = function () {
    return !!this.el.checked;
  };

  ZidanCheckbox.prototype._customError = function () {
    if (typeof this.opts.validate === 'function') {
      var result = this.opts.validate(this.el.checked, this, this._asyncContext());
      if (result === false) return this.opts.messages.generic;
      if (typeof result === 'string' && result) return result;
      if (isThenable(result)) return result;
    }
    return '';
  };

  ZidanCheckbox.prototype._teardown = function () {
    if (this._restoreInput) this._restoreInput();
  };

export { ZidanCheckbox };
