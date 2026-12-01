/*
 * Radio group control.
 * Extracted from zidan-form.js.
 */
import { doc, el, addClass, isThenable, isElement, pickList, uid, fieldBool } from '../core/shared.mjs';
import {
  ZidanFieldBase, RADIO_VARIANTS, moveTextInto
} from '../core/fields.mjs';
import { register } from '../core/registry.mjs';

/* ---------------- radio group ---------------- */

  function ZidanRadioGroup(target, options) {
    if (!(this instanceof ZidanRadioGroup)) return new ZidanRadioGroup(target, options);
    /* radios are enhanced as a group, never one input at a time */
    if (isElement(target) && /^INPUT$/i.test(target.tagName)) {
      var group = target.closest ? target.closest('fieldset, [data-zidan-radio-group]') : null;
      if (!group) throw new Error('ZidanRadioGroup: expected a <fieldset> containing the radio inputs.');
      target = group;
    }
    ZidanFieldBase.call(this, target, options, 'radio-group');
    var variant = pickList(this.opts.variant || target.getAttribute('data-zidan-variant'), RADIO_VARIANTS, 'stacked');
    this.variant = variant;
    this.deselectable = fieldBool(target, this.opts, 'deselectable', 'deselectable', false);
    this.root = target;
    addClass(target, 'zs-radio-group');
    target.setAttribute('data-zs-kind', 'radio-group');
    target.setAttribute('data-zs-variant', variant);
    this._applyScope(target);
    var hadRole = target.hasAttribute('role');
    if (!hadRole) target.setAttribute('role', 'radiogroup');
    this._teardown = function () {
      target.classList.remove('zs-radio-group');
      ['data-zs-kind', 'data-zs-variant', 'data-zs-theme', 'data-zs-framework', 'data-zs-layout']
        .forEach(function (name) { target.removeAttribute(name); });
      if (!hadRole) target.removeAttribute('role');
    };
    this._labels = [];
    this._enhance();
    this._bindValidity();
    var self = this;
    this.on(target, 'change', function () {
      self.update();
      var value = self.getValue();
      self.emit('change', { value: value });
      self.call('onChange', { value: value, instance: self });
    });
    if (this.deselectable) {
      this.on(target, 'mousedown', function (event) {
        var node = event.target;
        var input = node && node.closest ? node.closest('input[type="radio"]') : null;
        if (!input && node && node.closest) {
          var label = node.closest('label');
          input = label && label.control && /^radio$/i.test(label.control.type) ? label.control : null;
        }
        self._deselectCandidate = input && input.checked ? input : null;
      });
      this.on(target, 'click', function () {
        var candidate = self._deselectCandidate;
        self._deselectCandidate = null;
        if (!candidate || !candidate.checked) return;
        /* setting `checked = false` fires the native `change` event, which the
           general radio-group change listener (above) already handles — emitting
           here too would deliver `change`/`onChange` twice for one click. */
        candidate.checked = false;
      });
    }
    this.update();
    target.__zidanField = this;
    this.emit('init', { variant: variant });
    register(this);
  }

  ZidanRadioGroup.prototype = Object.create(ZidanFieldBase.prototype);
  ZidanRadioGroup.prototype.constructor = ZidanRadioGroup;

  ZidanRadioGroup.prototype._enhance = function () {
    var self = this;
    var nodes = Array.prototype.slice.call(this.el.querySelectorAll('input[type="radio"]'));
    this.radios = [];
    nodes.forEach(function (input) {
      if (input.__zidanRadio) {
        self.radios.push(input);
        return;
      }
      input.__zidanRadio = true;
      self.radios.push(input);

      var holder = input.closest ? input.closest('label') : null;
      var created = false;
      if (!holder) {
        holder = doc.createElement('label');
        holder.className = 'zs-radio';
        holder.setAttribute('for', input.id || (input.id = uid('zr')));
        input.parentNode.insertBefore(holder, input);
        holder.appendChild(input);
        created = true;
      } else {
        holder.classList.add('zs-radio');
      }

      var textWrapper = holder.querySelector('.zs-radio-label');
      if (!textWrapper) {
        textWrapper = el('span', 'zs-radio-label');
        var labelText = self.opts.labels && self.opts.labels[input.value] !== undefined
          ? self.opts.labels[input.value]
          : (input.getAttribute('data-zidan-label') || '');
        if (labelText) {
          textWrapper.textContent = labelText;
        } else if (created) {
          textWrapper.textContent = input.value;
        } else {
          moveTextInto(holder, textWrapper);
        }
        if (!textWrapper.textContent.trim()) textWrapper.textContent = input.value;
        holder.appendChild(textWrapper);
      }

      var descText = (self.opts.descriptions && self.opts.descriptions[input.value]) ||
        input.getAttribute('data-zidan-description');
      if (descText && !textWrapper.querySelector('.zs-radio-desc')) {
        var desc = el('span', 'zs-radio-desc');
        desc.textContent = descText;
        textWrapper.appendChild(desc);
        holder.classList.add('zs-radio--has-description');
      }

      var dot = holder.querySelector('.zs-radio-dot');
      if (!dot) {
        dot = el('span', 'zs-radio-dot', { 'aria-hidden': 'true' });
        holder.insertBefore(dot, holder.firstChild);
      }

      addClass(input, 'zs-native-input');

      self._labels.push({ holder: holder, dot: dot, text: textWrapper, created: created, input: input });

      self._cleanups.push(function () {
        input.classList.remove('zs-native-input');
        if (created) {
          holder.parentNode.insertBefore(input, holder);
          holder.parentNode.removeChild(holder);
        } else {
          holder.classList.remove('zs-radio');
          if (dot.parentNode) dot.parentNode.removeChild(dot);
          if (textWrapper.parentNode) textWrapper.parentNode.removeChild(textWrapper);
        }
        delete input.__zidanRadio;
      });
    });
  };

  ZidanRadioGroup.prototype.validationTargets = function () {
    return this.radios || [];
  };

  ZidanRadioGroup.prototype._sync = function () {
    var self = this;
    (this.radios || []).forEach(function (input) {
      var holder = input.closest ? input.closest('.zs-radio') : null;
      var checked = !!input.checked;
      if (holder) {
        holder.classList.toggle('zs-radio--checked', checked);
        holder.classList.toggle('zs-radio--disabled', !!input.disabled);
      }
      input.classList.toggle('zs-native-input--checked', checked);
    });
    this.root.classList.toggle('zs-field--disabled', (this.radios || []).every(function (input) { return input.disabled; }));
  };

  ZidanRadioGroup.prototype.getValue = function () {
    for (var i = 0; i < this.radios.length; i += 1) {
      if (this.radios[i].checked) return this.radios[i].value;
    }
    return '';
  };

  ZidanRadioGroup.prototype.setValue = function (value) {
    var found = false;
    this.radios.forEach(function (input) {
      input.checked = !found && input.value === String(value);
      if (input.checked) found = true;
    });
    return this.update();
  };

  ZidanRadioGroup.prototype._customError = function () {
    if (typeof this.opts.validate === 'function') {
      var result = this.opts.validate(this.getValue(), this, this._asyncContext());
      if (result === false) return this.opts.messages.generic;
      if (typeof result === 'string' && result) return result;
      if (isThenable(result)) return result;
    }
    return '';
  };
export { ZidanRadioGroup };
