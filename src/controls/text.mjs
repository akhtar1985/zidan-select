/*
 * Text, number, phone, date, range and textarea control.
 * Extracted from zidan-form.js.
 */
import { addClass, clamp, doc, el, fieldBool, fieldList, fieldNumber, fieldOption, fillTemplate, global, iconForType, iconNode, isThenable, parseRangeTicks, pickList } from '../core/shared.mjs';
import { RANGE_BUBBLE_MODES, RANGE_BUBBLE_POSITIONS, RANGE_VARIANTS, ZidanFieldBase, textWithout } from '../core/fields.mjs';
import { PHONE_COUNTRIES, PHONE_DEFAULT_COUNTRIES, PHONE_FORMATS, caretAfterDigits, detectPhoneCountry, digitsBefore, digitsOnly, formatPhone, phoneDigitsForCountry } from '../core/phone.mjs';
import { register } from '../core/registry.mjs';

/* ---------------- text inputs & textarea ---------------- */

  var TEXT_TYPES = ['text', 'email', 'password', 'number', 'tel', 'url', 'search', 'date', 'time', 'datetime-local', 'month', 'week', 'range', 'color'];
  var PICKER_TYPES = ['date', 'time', 'datetime-local', 'month', 'week', 'color'];
  var STEPPER_MODES = ['stacked', 'split', 'inline'];

  /* ---------------- input mask ---------------- */

  /* Tokens: # digit, A letter, * letter or digit. Everything else is a
     literal inserted automatically; \ escapes the next character. */
  var MASK_TOKENS = {
    '#': function (ch) { return ch >= '0' && ch <= '9'; },
    'A': function (ch) { return /[A-Za-z]/.test(ch); },
    '*': function (ch) { return /[A-Za-z0-9]/.test(ch); }
  };

  function maskToken(ch) {
    return MASK_TOKENS[ch] || null;
  }

  /* raw data is the alphanumeric content; mask literals are punctuation */
  function maskRaw(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[^A-Za-z0-9]/g, '');
  }

  function maskBuild(pattern, raw) {
    var out = '';
    var caretMap = [0];
    var pending = '';
    var pos = 0;
    var index = 0;
    while (index < pattern.length) {
      var ch = pattern.charAt(index);
      if (ch === '\\' && index + 1 < pattern.length) {
        pending += pattern.charAt(index + 1);
        index += 2;
        continue;
      }
      var test = maskToken(ch);
      if (!test) {
        pending += ch;
        index += 1;
        continue;
      }
      while (pos < raw.length && !test(raw.charAt(pos))) pos += 1;
      if (pos >= raw.length) break;
      if (pending) {
        out += pending;
        for (var p = 0; p < pending.length; p += 1) caretMap.push(pos);
        pending = '';
      }
      out += raw.charAt(pos);
      pos += 1;
      caretMap.push(pos);
      index += 1;
    }
    return { value: out, map: caretMap };
  }

  function maskCaret(map, consumed) {
    var position = 0;
    for (var i = 0; i < map.length; i += 1) {
      if (map[i] <= consumed) position = i;
      else break;
    }
    return position;
  }

  function formatMasked(value, pattern) {
    return maskBuild(String(pattern || ''), maskRaw(value)).value;
  }

  function decimalsOf(number) {
    var text = String(number);
    if (/e-/i.test(text)) return 10;
    var dot = text.indexOf('.');
    return dot === -1 ? 0 : Math.min(10, text.length - dot - 1);
  }

  function ZidanTextField(target, options) {
    if (!(this instanceof ZidanTextField)) return new ZidanTextField(target, options);
    var isTextarea = target.tagName === 'TEXTAREA';
    if (!isTextarea && !/^(INPUT)$/i.test(target.tagName)) {
      throw new Error('ZidanTextField: expected an <input> or <textarea>.');
    }
    if (!isTextarea && TEXT_TYPES.indexOf(String(target.type).toLowerCase()) === -1) {
      throw new Error('ZidanTextField: unsupported input type "' + target.type + '".');
    }
    ZidanFieldBase.call(this, target, options, isTextarea ? 'textarea' : 'input');
    var self = this;
    var input = target;
    var opts = this.opts;
    var type = isTextarea ? 'textarea' : String(input.type).toLowerCase();
    var isRange = type === 'range';
    var isPicker = PICKER_TYPES.indexOf(type) !== -1;

    var originalParent = input.parentNode;
    var externalLabel = input.labels && input.labels[0] ? input.labels[0] : null;
    if (externalLabel && externalLabel.closest && externalLabel.closest('.zs-field')) externalLabel = null;
    var labelText = opts.label || input.getAttribute('data-zidan-label') ||
      (externalLabel ? textWithout(externalLabel, input) : '') || '';
    var layout = this.layout || 'stacked';
    var floating = /^(floating|outlined)$/.test(layout);

    var root = this._scope(isTextarea ? 'textarea' : 'input');
    root.setAttribute('data-zs-type', type);
    originalParent.insertBefore(root, input);

    var label = null;
    if (labelText) {
      label = el('label', 'zs-field__label', { for: this.id });
      label.textContent = labelText;
      if (!floating) root.appendChild(label);
    }
    if (externalLabel && labelText) {
      externalLabel.hidden = true;
      externalLabel.setAttribute('data-zs-hidden-label', 'true');
      this._cleanups.push(function () {
        externalLabel.hidden = false;
        externalLabel.removeAttribute('data-zs-hidden-label');
      });
    }

    var shell = el('div', 'zs-input-shell');
    root.appendChild(shell);
    if (floating && label) shell.appendChild(label);

    /* ---------- phone country selector & formatting ---------- */
    var phoneEnabled = type === 'tel' && (opts.phone || input.hasAttribute('data-zidan-phone'));
    this.phone = null;
    if (phoneEnabled) {
      var phoneCfg = opts.phone && typeof opts.phone === 'object' ? opts.phone : {};
      var phoneCountry = String(phoneCfg.country || fieldOption(input, opts, 'phoneCountry', 'phone-country', 'US')).toUpperCase();
      if (!PHONE_COUNTRIES[phoneCountry]) phoneCountry = 'US';
      var phoneFormat = String(phoneCfg.format || fieldOption(input, opts, 'phoneFormat', 'phone-format', 'national')).toLowerCase();
      if (PHONE_FORMATS.indexOf(phoneFormat) === -1) phoneFormat = 'national';
      var showCountry = phoneCfg.showCountry !== undefined ? !!phoneCfg.showCountry : fieldBool(input, opts, 'phoneCountrySelect', 'phone-country-select', true);
      var countryList = phoneCfg.countries || fieldList(input, opts, 'phoneCountries', 'phone-countries', PHONE_DEFAULT_COUNTRIES);
      var countrySelect = null;
      var pickerButton = null;
      var pickerMenu = null;
      if (showCountry) {
        /* the native select stays as the accessible value holder and keeps the
           old `.zs-phone-country` API working; the visible control is the
           searchable picker below */
        countrySelect = el('select', 'zs-phone-country zs-phone-country--native', {
          'aria-label': opts.phoneCountryLabel || 'Country code',
          tabindex: '-1',
          'aria-hidden': 'true'
        });
        countryList.forEach(function (iso) {
          iso = String(iso).toUpperCase();
          var country = PHONE_COUNTRIES[iso];
          if (!country) return;
          var optionNode = el('option', null, { value: iso },
            iso + ' +' + country.dial);
          countrySelect.appendChild(optionNode);
        });
        countrySelect.value = phoneCountry;
        shell.appendChild(countrySelect);
        this.on(countrySelect, 'change', function () { self.setPhoneCountry(countrySelect.value); });

        pickerButton = el('button', 'zs-phone-picker', {
          type: 'button',
          'aria-haspopup': 'listbox',
          'aria-expanded': 'false',
          'aria-label': opts.phoneCountryLabel || 'Country code'
        });
        var pickerIso = el('span', 'zs-phone-picker-iso');
        var pickerDial = el('span', 'zs-phone-picker-dial');
        var pickerChevron = el('span', 'zs-phone-picker-chevron', { 'aria-hidden': 'true' });
        pickerChevron.textContent = '\u25be';
        pickerButton.appendChild(pickerIso);
        pickerButton.appendChild(pickerDial);
        pickerButton.appendChild(pickerChevron);
        shell.appendChild(pickerButton);

        pickerMenu = el('div', 'zs-phone-menu', {
          role: 'listbox',
          'aria-label': opts.phoneCountryLabel || 'Country code',
          hidden: ''
        });
        var pickerSearch = el('input', 'zs-phone-search', {
          type: 'search',
          placeholder: opts.phoneCountrySearchText || 'Search country or code',
          'aria-label': opts.phoneCountrySearchText || 'Search country or code',
          autocomplete: 'off'
        });
        var pickerList = el('div', 'zs-phone-list');
        pickerMenu.appendChild(pickerSearch);
        pickerMenu.appendChild(pickerList);
        shell.appendChild(pickerMenu);
        this.phoneCountryPicker = pickerButton;
        this.phoneCountryMenu = pickerMenu;
      }
      this.phone = {
        country: phoneCountry,
        format: phoneFormat,
        select: countrySelect,
        picker: pickerButton,
        menu: pickerMenu,
        validate: phoneCfg.validate !== false,
        countries: countryList.slice(),
        syncPicker: null
      };
      if (showCountry) {
        var activeCountry = null;
        var syncPhonePicker = function () {
          var country = PHONE_COUNTRIES[self.phone.country] || PHONE_COUNTRIES.US;
          pickerIso.textContent = self.phone.country;
          pickerDial.textContent = '+' + country.dial;
        };
        var closePhoneMenu = function (focus) {
          if (pickerMenu.hidden) return;
          pickerMenu.hidden = true;
          pickerButton.setAttribute('aria-expanded', 'false');
          if (focus) pickerButton.focus();
        };
        var renderPhoneOptions = function (query) {
          var text = String(query || '').trim().toLowerCase().replace(/^\+/, '');
          pickerList.textContent = '';
          var shown = 0;
          self.phone.countries.forEach(function (iso) {
            iso = String(iso).toUpperCase();
            var country = PHONE_COUNTRIES[iso];
            if (!country) return;
            if (text &&
              iso.toLowerCase().indexOf(text) === -1 &&
              country.name.toLowerCase().indexOf(text) === -1 &&
              String(country.dial).indexOf(text) === -1) return;
            var optionNode = el('button', 'zs-phone-option', {
              type: 'button',
              role: 'option',
              'aria-selected': iso === self.phone.country ? 'true' : 'false',
              'data-iso': iso,
              tabindex: '-1'
            });
            optionNode.appendChild(el('span', 'zs-phone-option-iso', null, iso));
            optionNode.appendChild(el('span', 'zs-phone-option-name', null, country.name));
            optionNode.appendChild(el('span', 'zs-phone-option-dial', null, '+' + country.dial));
            pickerList.appendChild(optionNode);
            shown += 1;
          });
          if (!shown) pickerList.appendChild(el('p', 'zs-phone-empty', null, opts.phoneCountryEmptyText || 'No countries found'));
          /* opening the menu should keep the current country highlighted; a
             search narrows the list, so the first match wins there */
          activeCountry = (!text && pickerList.querySelector('[data-iso="' + self.phone.country + '"]')) ||
            pickerList.querySelector('[data-iso]');
          if (activeCountry) activeCountry.classList.add('zs-phone-option--active');
        };
        var moveCountry = function (direction) {
          var optionsList = Array.prototype.slice.call(pickerList.querySelectorAll('[data-iso]'));
          if (!optionsList.length) return;
          var at = optionsList.indexOf(activeCountry);
          if (at === -1) at = direction > 0 ? -1 : optionsList.length;
          at = Math.max(0, Math.min(optionsList.length - 1, at + direction));
          if (activeCountry) activeCountry.classList.remove('zs-phone-option--active');
          activeCountry = optionsList[at];
          activeCountry.classList.add('zs-phone-option--active');
          if (activeCountry.scrollIntoView) activeCountry.scrollIntoView({ block: 'nearest' });
        };
        var chooseCountry = function (iso) {
          if (!iso) return;
          closePhoneMenu(true);
          self.setPhoneCountry(iso);
        };
        var openPhoneMenu = function () {
          if (self.disabled_) return;
          pickerMenu.hidden = false;
          pickerButton.setAttribute('aria-expanded', 'true');
          pickerSearch.value = '';
          renderPhoneOptions('');
          pickerSearch.focus();
        };
        this.phone.syncPicker = syncPhonePicker;
        syncPhonePicker();
        this.on(pickerButton, 'click', function (event) {
          event.preventDefault();
          if (pickerMenu.hidden) openPhoneMenu();
          else closePhoneMenu(true);
        });
        this.on(pickerButton, 'keydown', function (event) {
          if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPhoneMenu();
          } else if (event.key === 'Escape') {
            closePhoneMenu(true);
          }
        });
        this.on(pickerSearch, 'input', function () { renderPhoneOptions(pickerSearch.value); });
        this.on(pickerSearch, 'keydown', function (event) {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            moveCountry(event.key === 'ArrowDown' ? 1 : -1);
          } else if (event.key === 'Enter') {
            event.preventDefault();
            chooseCountry(activeCountry && activeCountry.getAttribute('data-iso'));
          } else if (event.key === 'Escape') {
            event.preventDefault();
            closePhoneMenu(true);
          }
        });
        this.on(pickerList, 'click', function (event) {
          var optionNode = event.target.closest ? event.target.closest('[data-iso]') : null;
          if (!optionNode) return;
          event.preventDefault();
          chooseCountry(optionNode.getAttribute('data-iso'));
        });
        this.on(doc, 'pointerdown', function (event) {
          if (pickerMenu.hidden) return;
          var path = event.composedPath ? event.composedPath() : [];
          if (path.indexOf(pickerMenu) !== -1 || path.indexOf(pickerButton) !== -1) return;
          if (pickerMenu.contains(event.target) || pickerButton.contains(event.target)) return;
          closePhoneMenu(false);
        });
        if (input.value) {
          var initialCountry = detectPhoneCountry(input.value);
          if (initialCountry && !phoneCfg.country && !input.getAttribute('data-zidan-phone-country')) {
            this.phone.country = initialCountry;
            countrySelect.value = initialCountry;
            syncPhonePicker();
          }
        }
      }
      root.classList.add('zs-field--phone');

      if (input.value) {
        var detected = detectPhoneCountry(input.value);
        if (detected && !phoneCfg.country && !input.getAttribute('data-zidan-phone-country')) {
          this.phone.country = detected;
          if (countrySelect) countrySelect.value = detected;
          if (this.phone.syncPicker) this.phone.syncPicker();
        }
        this._applyPhoneFormat(false);
      }
      this.on(input, 'input', function () { self._applyPhoneFormat(true); });
      this.on(input, 'focus', function () { self._applyPhoneFormat(true); });
      this.on(input, 'blur', function () { self._applyPhoneFormat(false); });
    }

    /* ---------- input mask ---------- */
    var maskPattern = opts.mask || fieldOption(input, opts, 'mask', 'mask', '');
    maskPattern = typeof maskPattern === 'string' ? maskPattern.trim() : '';
    var maskAllowed = !!maskPattern && !isTextarea && !isRange && !isPicker &&
      ['text', 'tel', 'search', 'url', 'password', 'email'].indexOf(type) !== -1;
    this.mask = maskAllowed ? { pattern: maskPattern } : null;
    this._maskRaw = '';
    this._maskValue = '';
    this._maskCaret = 0;
    this._maskKey = null;
    if (this.mask) {
      root.classList.add('zs-field--masked');
      var initialMask = formatMasked(input.value, maskPattern);
      if (initialMask !== input.value) input.value = initialMask;
      this._maskRaw = maskRaw(input.value);
      this._maskValue = input.value;
      this.on(input, 'beforeinput', function () {
        self._maskCaret = input.selectionStart === null ? input.value.length : input.selectionStart;
      });
      this.on(input, 'keydown', function (event) {
        if (event.key === 'Backspace' || event.key === 'Delete') self._maskKey = event.key;
      });
      this.on(input, 'input', function () { self._applyMask(); });
    }

    /* ---------- textarea autogrow ---------- */
    var autogrowOn = isTextarea && fieldBool(input, opts, 'autogrow', 'autogrow', false);
    this.autogrow = autogrowOn ? { max: fieldNumber(input, opts, 'autogrowMax', 'autogrow-max', 0) } : null;
    if (this.autogrow) {
      root.classList.add('zs-field--autogrow');
      /* A textarea inside a hidden tab/dialog has scrollHeight 0, so grow it
         once the layout becomes visible (and after width changes). */
      if (typeof ResizeObserver !== 'undefined') {
        var growObserver = new ResizeObserver(function () { self._autogrow(); });
        growObserver.observe(input);
        this._cleanups.push(function () { growObserver.disconnect(); });
      }
    }

    /* ---------- icons ---------- */
    var fontIconOption = fieldOption(input, opts, 'fontIcon', 'font-icon', '');
    var fontIcon = typeof fontIconOption === 'string' ? fontIconOption.trim() : '';
    var iconSpec = fontIcon ? 'font:' + fontIcon : (opts.icon || input.getAttribute('data-zidan-icon') || null);
    var autoIcon = fieldBool(input, opts, 'autoIcon', 'auto-icon', false);
    if (iconSpec === 'auto') {
      iconSpec = null;
      autoIcon = true;
    }
    if (!iconSpec && autoIcon) iconSpec = iconForType(type);
    var iconEvent = fontIcon || iconSpec;
    var iconPosition = String(fieldOption(input, opts, 'iconPosition', 'icon-position', 'left')).toLowerCase() === 'right' ? 'right' : 'left';
    var iconClickable = fieldBool(input, opts, 'iconClickable', 'icon-clickable', false);
    var iconLabel = opts.iconLabel || input.getAttribute('data-zidan-icon-label') || '';
    var iconControl = null;
    if (iconSpec) {
      var iconContent = iconNode(iconSpec, 'zs-input-icon-glyph') || iconNode('info', 'zs-input-icon-glyph');
      var clickable = iconClickable || isPicker;
      if (clickable) {
        iconControl = el('button', 'zs-input-icon zs-input-icon--action', {
          type: 'button',
          'aria-label': iconLabel || (isPicker ? 'Open ' + type.replace('-', ' ') + ' picker' : 'Field action')
        });
        if (iconContent) iconControl.appendChild(iconContent);
        this.on(iconControl, 'click', function (event) {
          event.preventDefault();
          if (isPicker) self.openPicker();
          self.emit('icon-click', { icon: iconEvent, position: iconPosition });
          self.call('onIconClick', { icon: iconEvent, position: iconPosition, instance: self });
        });
      } else {
        iconControl = el('span', 'zs-input-icon', iconLabel ? null : { 'aria-hidden': 'true' });
        if (iconLabel) {
          iconControl.setAttribute('role', 'img');
          iconControl.setAttribute('aria-label', iconLabel);
        }
        if (iconContent) iconControl.appendChild(iconContent);
      }
      root.classList.add('zs-field--icon-' + iconPosition);
      this.icon = iconControl;
      if (iconPosition === 'left') {
        if (this.phone && this.phone.select) shell.insertBefore(iconControl, this.phone.select);
        else shell.appendChild(iconControl);
      }
    }

    var prefixText = opts.prefix || input.getAttribute('data-zidan-prefix');
    if (prefixText) {
      shell.appendChild(el('span', 'zs-input-prefix', { 'aria-hidden': 'true' }, prefixText));
    }

    /* ---------- native control (optionally wrapped by range chrome) ---------- */
    var rangeWrap = null;
    var rangeBubble = null;
    var rangeTicksEl = null;
    var rangeScale = null;
    if (isRange) {
      var rangeVariant = pickList(fieldOption(input, opts, 'rangeVariant', 'range-variant', 'default'), RANGE_VARIANTS, 'default');
      var rangeBubbleOn = fieldBool(input, opts, 'rangeBubble', 'range-bubble', true);
      var rangeBubbleMode = pickList(fieldOption(input, opts, 'rangeBubbleMode', 'range-bubble-mode', 'always'), RANGE_BUBBLE_MODES, 'always');
      var rangeBubblePosition = pickList(fieldOption(input, opts, 'rangeBubblePosition', 'range-bubble-position', 'top'), RANGE_BUBBLE_POSITIONS, 'top');
      var rangeFillOn = fieldBool(input, opts, 'rangeFill', 'range-fill', true);
      var rangeScaleOn = fieldBool(input, opts, 'rangeMinMax', 'range-minmax', true);
      var showBubble = rangeBubbleOn && rangeBubbleMode !== 'never';
      var bubbleVisible = showBubble && rangeVariant !== 'minimal';
      rangeWrap = el('div', 'zs-range');
      rangeWrap.setAttribute('data-zs-range', rangeVariant);
      rangeWrap.classList.toggle('zs-range--fill-off', !rangeFillOn);
      rangeWrap.classList.toggle('zs-range--no-bubble', !bubbleVisible);
      if (showBubble) {
        rangeBubble = el('output', 'zs-range-bubble', { for: this.id, 'aria-hidden': 'true' });
        rangeWrap.appendChild(rangeBubble);
        if (bubbleVisible) {
          rangeWrap.classList.toggle('zs-range--bubble-active', rangeBubbleMode === 'active');
          rangeWrap.classList.toggle('zs-range--bubble-bottom', rangeBubblePosition === 'bottom');
        }
      }
      rangeWrap.appendChild(input);
      rangeTicksEl = el('div', 'zs-range-ticks', { 'aria-hidden': 'true' });
      rangeWrap.appendChild(rangeTicksEl);
      if (rangeScaleOn) {
        rangeScale = el('div', 'zs-range-scale');
        rangeScale.appendChild(el('span', 'zs-range-min'));
        rangeScale.appendChild(el('span', 'zs-range-max'));
        rangeWrap.appendChild(rangeScale);
      }
      shell.appendChild(rangeWrap);
      shell.classList.add('zs-input-shell--range');
      this.range = rangeWrap;
      this.rangeBubble = rangeBubble;
      this.rangeTicksEl = rangeTicksEl;
      this.rangeScale = rangeScale;
      this.rangeFormat = opts.rangeFormat || input.getAttribute('data-zidan-range-format') || null;
      this.rangeBubbleMode = rangeBubbleMode;
      this.rangeBubblePosition = rangeBubblePosition;
      this.rangeMinLabel = String(fieldOption(input, opts, 'rangeMinLabel', 'range-min-label', ''));
      this.rangeMaxLabel = String(fieldOption(input, opts, 'rangeMaxLabel', 'range-max-label', ''));
      this.rangeTicksOption = parseRangeTicks(fieldOption(input, opts, 'rangeTicks', 'range-ticks', 0));
      this.rangeTickLabels = fieldBool(input, opts, 'rangeTickLabels', 'range-tick-labels', false);
      this.rangeLabelMap = opts.rangeLabels || null;
      this.rangeSignature = '';
    } else {
      shell.appendChild(input);
    }

    var suffixText = opts.suffix || input.getAttribute('data-zidan-suffix');
    if (suffixText) {
      shell.appendChild(el('span', 'zs-input-suffix', { 'aria-hidden': 'true' }, suffixText));
    }
    if (prefixText || suffixText) addClass(root, 'zs-field--adorned');

    var reveal = null;
    if (type === 'password' && (opts.reveal || input.hasAttribute('data-zidan-reveal'))) {
      reveal = el('button', 'zs-input-action zs-input-reveal', {
        type: 'button',
        'aria-label': opts.showPasswordLabel || 'Show password',
        'aria-pressed': 'false'
      });
      reveal.textContent = opts.showPasswordLabel || 'Show';
      shell.appendChild(reveal);
      this.on(reveal, 'click', function () {
        var visible = input.type === 'text';
        input.type = visible ? 'password' : 'text';
        reveal.setAttribute('aria-pressed', String(!visible));
        reveal.textContent = !visible ? (opts.hidePasswordLabel || 'Hide') : (opts.showPasswordLabel || 'Show');
        reveal.setAttribute('aria-label', !visible ? (opts.hidePasswordLabel || 'Hide password') : (opts.showPasswordLabel || 'Show password'));
        self.emit('reveal', { visible: !visible });
      });
    }

    var clearable = opts.clearable;
    if (clearable === undefined) {
      clearable = input.hasAttribute('data-zidan-clear') || type === 'search';
    }
    var clear = null;
    if (clearable) {
      clear = el('button', 'zs-input-action zs-input-clear', {
        type: 'button',
        'aria-label': opts.clearLabel || 'Clear field',
        hidden: ''
      });
      clear.textContent = '\u00d7';
      shell.appendChild(clear);
      this.on(clear, 'click', function () {
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
        self.update();
        self.emit('clear', {});
      });
    }

    /* ---------- number stepper ---------- */
    var stepperEnabled = false;
    var stepperRaw = opts.stepper !== undefined && opts.stepper !== null
      ? opts.stepper
      : input.getAttribute('data-zidan-stepper');
    if (type === 'number' && stepperRaw !== null && stepperRaw !== undefined && stepperRaw !== '' &&
      stepperRaw !== false && stepperRaw !== 'false') {
      stepperEnabled = true;
    }
    this.stepper = null;
    var stepperContainer = null;
    if (stepperEnabled) {
      var stepperMode = typeof stepperRaw === 'string' && stepperRaw !== 'true'
        ? pickList(stepperRaw, STEPPER_MODES, 'stacked')
        : 'stacked';
      var stepperPosition = String(fieldOption(input, opts, 'stepperPosition', 'stepper-position', 'right')).toLowerCase() === 'left' ? 'left' : 'right';
      var stepperWrap = fieldBool(input, opts, 'stepperWrap', 'stepper-wrap', false);
      var stepperLongPress = fieldBool(input, opts, 'stepperLongPress', 'stepper-long-press', true);
      var stepperDelay = fieldNumber(input, opts, 'stepperDelay', 'stepper-delay', 420);
      var stepperInterval = fieldNumber(input, opts, 'stepperInterval', 'stepper-interval', 90);
      var minusLabel = opts.stepperDownLabel || fieldOption(input, opts, 'stepperDownLabel', 'stepper-down-label', 'Decrease value');
      var plusLabel = opts.stepperUpLabel || fieldOption(input, opts, 'stepperUpLabel', 'stepper-up-label', 'Increase value');

      var makeStepButton = function (direction) {
        var isUp = direction > 0;
        var button = el('button', 'zs-stepper-btn zs-stepper-btn--' + (isUp ? 'up' : 'down'), {
          type: 'button',
          'aria-label': isUp ? plusLabel : minusLabel,
          'data-zs-step': direction
        });
        var glyph = iconNode(isUp ? 'plus' : 'minus', 'zs-stepper-glyph');
        if (glyph) button.appendChild(glyph);
        else button.textContent = isUp ? '+' : '\u2212';

        var holdTimer = null;
        var holdInterval = null;
        var stopHold = function () {
          if (holdTimer) global.clearTimeout(holdTimer);
          if (holdInterval) global.clearInterval(holdInterval);
          holdTimer = null;
          holdInterval = null;
        };
        var startHold = function (event) {
          if (event.button !== undefined && event.button !== 0) return;
          event.preventDefault();
          self._stepBy(direction);
          if (!stepperLongPress) return;
          holdTimer = global.setTimeout(function () {
            holdInterval = global.setInterval(function () { self._stepBy(direction); }, stepperInterval);
          }, stepperDelay);
        };
        self.on(button, 'pointerdown', startHold);
        self.on(button, 'mousedown', function (event) {
          // pointerdown is the primary path; mousedown keeps very old engines working
          if (typeof global.PointerEvent === 'undefined') startHold(event);
        });
        ['pointerup', 'pointercancel', 'pointerleave', 'mouseup', 'mouseleave', 'blur'].forEach(function (typeName) {
          self.on(button, typeName, stopHold);
        });
        self.on(button, 'keydown', function (event) {
          if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
          event.preventDefault();
          self._stepBy(direction);
        });
        return button;
      };

      var minusButton = makeStepButton(-1);
      var plusButton = makeStepButton(1);
      this.stepper = {
        mode: stepperMode,
        position: stepperPosition,
        wrap: stepperWrap,
        minus: minusButton,
        plus: plusButton
      };
      root.classList.add('zs-field--stepper', 'zs-field--stepper-' + stepperMode);
      if (stepperMode === 'split') {
        // minus sits before the field, plus after it
        shell.insertBefore(minusButton, iconPosition === 'left' && iconControl ? iconControl.nextSibling : input);
        shell.appendChild(plusButton);
      } else {
        stepperContainer = el('span', 'zs-stepper zs-stepper--' + stepperMode, { role: 'group', 'aria-label': 'Number stepper' });
        if (stepperMode === 'stacked') {
          stepperContainer.appendChild(plusButton);
          stepperContainer.appendChild(minusButton);
        } else {
          stepperContainer.appendChild(minusButton);
          stepperContainer.appendChild(plusButton);
        }
        if (stepperPosition === 'left') shell.insertBefore(stepperContainer, iconPosition === 'left' && iconControl ? iconControl.nextSibling : shell.firstChild);
        else shell.appendChild(stepperContainer);
      }
      addClass(input, 'zs-input-native--stepper');
    }

    /* ---------- explicit picker button ---------- */
    var pickerButtonOption = fieldBool(input, opts, 'pickerButton', 'picker-button', false);
    if (isPicker && pickerButtonOption && !iconControl) {
      var pickerIcon = opts.pickerIcon || fieldOption(input, opts, 'pickerIcon', 'picker-icon', iconForType(type) || 'calendar');
      var pickerControl = el('button', 'zs-input-icon zs-input-icon--action zs-input-picker', {
        type: 'button',
        'aria-label': opts.pickerLabel || ('Open ' + type.replace('-', ' ') + ' picker')
      });
      var pickerGlyph = iconNode(pickerIcon, 'zs-input-icon-glyph');
      if (pickerGlyph) pickerControl.appendChild(pickerGlyph);
      shell.appendChild(pickerControl);
      this.on(pickerControl, 'click', function (event) {
        event.preventDefault();
        self.openPicker();
      });
      this.pickerButton = pickerControl;
      root.classList.add('zs-field--custom-picker');
    } else if (isPicker && iconControl) {
      root.classList.add('zs-field--custom-picker');
    }

    /* right-positioned icon is appended after all actions */
    if (iconControl && iconPosition === 'right') {
      if (isRange) shell.insertBefore(iconControl, rangeWrap.nextSibling);
      else shell.appendChild(iconControl);
    }

    var showValidationIcon = fieldBool(input, opts, 'validationIcon', 'validation-icon', false);
    if (showValidationIcon) {
      var validIcon = iconNode('check', 'zs-input-validation zs-input-validation--valid');
      var invalidIcon = iconNode('alert', 'zs-input-validation zs-input-validation--invalid');
      if (validIcon) shell.appendChild(validIcon);
      if (invalidIcon) shell.appendChild(invalidIcon);
      root.classList.add('zs-field--validation-icon');
    }

    var hintText = opts.hint || input.getAttribute('data-zidan-hint');
    var counterMax = parseInt(opts.counter, 10) ||
      parseInt(input.getAttribute('data-zidan-counter'), 10) ||
      parseInt(input.getAttribute('maxlength'), 10) || 0;
    var meta = null;
    var counter = null;
    if (hintText || counterMax) {
      meta = el('div', 'zs-field__meta');
      if (hintText) meta.appendChild(el('p', 'zs-field__hint', { id: this.id + '-hint' }, hintText));
      else meta.appendChild(el('span', '', null, ''));
      if (counterMax) {
        counter = el('span', 'zs-counter', { 'aria-live': 'polite' });
        meta.appendChild(counter);
      }
      root.appendChild(meta);
    }

    this.label = label;
    this.shell = shell;
    this.clear = clear;
    this.counter = counter;
    this.counterMax = counterMax;
    this._restoreInput = function () {
      var parent = root.parentNode || originalParent;
      parent.insertBefore(input, root.parentNode ? root : null);
      input.classList.remove('zs-input-native', 'zs-input-native--stepper');
    };

    addClass(input, 'zs-input-native');
    addClass(root, 'zs-field--' + layout);

    var outputSelector = opts.output || input.getAttribute('data-zidan-output');
    if (isRange && outputSelector) {
      var out = null;
      try { out = doc.querySelector(outputSelector); } catch (err) { out = null; }
      if (out) {
        this.rangeOutput = out;
      }
    }

    var previousValue = input.value;
    this.on(input, 'input', function () {
      var current = input.value;
      self._syncRangeOutput(current);
      self.update();
      if (current !== previousValue) {
        previousValue = current;
        self.emit('input', { value: current });
        self.call('onInput', { value: current, instance: self });
      }
    });
    this.on(input, 'change', function () {
      self.update();
      self.emit('change', { value: input.value });
      self.call('onChange', { value: input.value, instance: self });
    });
    this.on(input, 'focus', function () { root.classList.add('zs-field--focused'); });
    this.on(input, 'blur', function () { root.classList.remove('zs-field--focused'); });

    this._bindValidity();
    input.__zidanField = this;
    this.update();
    this._syncRangeOutput(input.value);
    this.emit('init', { type: type, stepper: !!this.stepper, phone: !!this.phone, range: !!this.range });
    this.call('onInit', { instance: this, type: type });
    register(this);
  }

  ZidanTextField.prototype = Object.create(ZidanFieldBase.prototype);
  ZidanTextField.prototype.constructor = ZidanTextField;

  // phone/date/custom rules must also block native form submission
  ZidanTextField.prototype._setCustomValidity = function (message) {
    var input = this.el;
    if (!input.setCustomValidity) return;
    /* the cache lives on the field instance: two wrappers can share one
       native input, and a shared cache made the second wrapper skip updates */
    if (this._customValidityCache !== message) {
      input.setCustomValidity(message);
      this._customValidityCache = message;
    }
  };

  ZidanTextField.prototype._formatRangeValue = function (value) {
    var formatter = this.rangeFormat;
    if (typeof formatter === 'function') {
      try { return String(formatter(value, this)); } catch (err) { return String(value); }
    }
    if (typeof formatter === 'string' && formatter) {
      if (formatter.indexOf('%s') !== -1) return formatter.replace('%s', String(value));
      return fillTemplate(formatter, {
        value: value,
        min: this.el.min,
        max: this.el.max
      });
    }
    return String(value);
  };

  ZidanTextField.prototype._rangeBounds = function () {
    var input = this.el;
    var min = parseFloat(input.min);
    var max = parseFloat(input.max);
    if (!isFinite(min)) min = 0;
    if (!isFinite(max)) max = 100;
    return { min: min, max: max };
  };

  ZidanTextField.prototype._rangeLabelFor = function (value) {
    if (this.rangeLabelMap && this.rangeLabelMap[value] !== undefined) {
      return String(this.rangeLabelMap[value]);
    }
    return this._formatRangeValue(value);
  };

  ZidanTextField.prototype._renderRangeTicks = function () {
    if (!this.rangeTicksEl) return;
    var bounds = this._rangeBounds();
    var option = this.rangeTicksOption;
    var labelsOn = !!this.rangeTickLabels;
    this.rangeTicksEl.textContent = '';
    var values = [];
    if (Array.isArray(option)) {
      values = option.map(Number).filter(function (n) { return isFinite(n); });
    } else {
      var count = parseInt(option, 10);
      if (count > 1) {
        for (var i = 0; i < count; i += 1) values.push(bounds.min + ((bounds.max - bounds.min) * i) / (count - 1));
      }
    }
    /* Labeled ticks at both ends replace the min/max scale, so the start and end
       numbers are printed once instead of twice. */
    var coversEnds = labelsOn && !!this.rangeScale && values.length > 0 &&
      values.indexOf(bounds.min) !== -1 && values.indexOf(bounds.max) !== -1;
    if (this.rangeScale) this.rangeScale.classList.toggle('zs-range-scale--hidden', coversEnds);
    /* with no scale row, tick labels need their own room so they cannot overlap
       whatever follows the range */
    this.range.classList.toggle('zs-range--labels-no-scale', labelsOn && !this.rangeScale && values.length > 0);
    values.forEach(function (value) {
      var pct = bounds.max > bounds.min ? (value - bounds.min) / (bounds.max - bounds.min) : 0;
      var tick = el('span', 'zs-range-tick');
      tick.style.setProperty('--zs-range-tick-pct', (clamp(pct, 0, 1) * 100).toFixed(2) + '%');
      if (labelsOn) {
        tick.textContent = this._rangeLabelFor(value);
        tick.classList.add('zs-range-tick--labeled');
        if (pct <= 0) tick.classList.add('zs-range-tick--start');
        else if (pct >= 1) tick.classList.add('zs-range-tick--end');
      }
      this.rangeTicksEl.appendChild(tick);
    }, this);
  };

  ZidanTextField.prototype._syncRange = function (value) {
    if (!this.range) return;
    var bounds = this._rangeBounds();
    var numeric = parseFloat(value);
    if (!isFinite(numeric)) numeric = bounds.min;
    var pct = bounds.max > bounds.min ? (numeric - bounds.min) / (bounds.max - bounds.min) : 0;
    pct = clamp(pct, 0, 1);
    this.range.style.setProperty('--zs-range-pct', pct.toFixed(4));
    this.range.style.setProperty('--zs-range-fill', (pct * 100).toFixed(2) + '%');
    if (this.rangeBubble) {
      this.rangeBubble.textContent = this._formatRangeValue(numeric);
      /* at the ends, align the bubble inside the track instead of half outside it */
      this.rangeBubble.classList.toggle('zs-range-bubble--start', pct <= 0);
      this.rangeBubble.classList.toggle('zs-range-bubble--end', pct >= 1);
    }
    if (this.rangeScale) {
      this.rangeScale.firstChild.textContent = this.rangeMinLabel || this._formatRangeValue(bounds.min);
      this.rangeScale.lastChild.textContent = this.rangeMaxLabel || this._formatRangeValue(bounds.max);
    }
    /* the formatted value is what the user sees and what assistive tech should read */
    if (this.rangeFormat) this.el.setAttribute('aria-valuetext', this._formatRangeValue(numeric));
    else this.el.removeAttribute('aria-valuetext');
    var signature = [
      bounds.min, bounds.max, this.el.step, JSON.stringify(this.rangeTicksOption), this.rangeTickLabels,
      JSON.stringify(this.rangeLabelMap || null), this.rangeMinLabel, this.rangeMaxLabel,
      String(this.rangeFormat || '')
    ].join('|');
    if (signature !== this.rangeSignature) {
      this.rangeSignature = signature;
      this._renderRangeTicks();
    }
  };

  ZidanTextField.prototype._syncRangeOutput = function (value) {
    if (this.range) this._syncRange(value);
    if (this.rangeOutput) {
      var display = this.range ? this._formatRangeValue(value) : value;
      this.rangeOutput.textContent = display;
      this.rangeOutput.value = display;
    }
  };

  ZidanTextField.prototype._applyPhoneFormat = function (preserveCaret) {
    if (!this.phone) return this;
    var input = this.el;
    var raw = input.value;
    if (!digitsOnly(raw)) {
      /* no digits yet: leave the raw text alone — rewriting it to '+' on every
         format pass made the field impossible to type into */
      return this;
    }
    var caret = null;
    var digitCount = 0;
    var dialLength = this.phone.format === 'national'
      ? 0
      : String((PHONE_COUNTRIES[this.phone.country] || PHONE_COUNTRIES.US).dial).length;
    if (preserveCaret && typeof input.selectionStart === 'number') {
      caret = input.selectionStart;
      digitCount = digitsBefore(raw, caret);
      if (/^\s*\+/.test(raw)) digitCount = Math.max(0, digitCount - dialLength);
    }
    var formatted = formatPhone(raw, this.phone.country, this.phone.format);
    if (formatted === input.value) return this;
    input.value = formatted;
    if (preserveCaret && caret !== null) {
      var targetDigits = digitCount + (formatted.charAt(0) === '+' ? dialLength : 0);
      var position = caretAfterDigits(formatted, targetDigits);
      try { input.setSelectionRange(position, position); } catch (err) { /* unsupported */ }
    }
    return this;
  };

  ZidanTextField.prototype._applyMask = function () {
    if (!this.mask) return this;
    var input = this.el;
    var value = input.value;
    var caret = input.selectionStart === null || input.selectionStart === undefined ? value.length : input.selectionStart;
    var previousValue = this._maskValue || '';
    var previousRaw = this._maskRaw || '';
    var raw = maskRaw(value);
    var key = this._maskKey;
    var deletedLiteral = false;
    var consumedBefore = maskRaw(value.slice(0, caret)).length;
    this._maskKey = null;
    if (previousValue && value.length < previousValue.length && raw === previousRaw) {
      deletedLiteral = true;
      if (key === 'Delete') {
        if (consumedBefore < raw.length) raw = raw.slice(0, consumedBefore) + raw.slice(consumedBefore + 1);
      } else if (consumedBefore > 0) {
        raw = raw.slice(0, consumedBefore - 1) + raw.slice(consumedBefore);
      }
    }
    var result = maskBuild(this.mask.pattern, raw);
    if (result.value !== value) {
      input.value = result.value;
      var target;
      if (caret >= value.length && value.length > previousValue.length) {
        target = result.value.length;
      } else if (deletedLiteral) {
        target = maskCaret(result.map, key === 'Delete' ? consumedBefore : Math.max(0, consumedBefore - 1));
      } else {
        target = maskCaret(result.map, consumedBefore);
      }
      try { input.setSelectionRange(target, target); } catch (err) { /* older engines */ }
    }
    this._maskRaw = maskRaw(input.value);
    this._maskValue = input.value;
    return this;
  };

  ZidanTextField.prototype._autogrow = function () {
    if (!this.autogrow) return this;
    var input = this.el;
    if (!input || !input.scrollHeight) return this;
    var max = this.autogrow.max;
    input.style.height = 'auto';
    var next = input.scrollHeight;
    if (max > 0 && next > max) {
      next = max;
      input.style.overflowY = 'auto';
    } else {
      input.style.overflowY = '';
    }
    input.style.height = next + 'px';
    return this;
  };

  ZidanTextField.prototype.refreshAutogrow = function () {
    return this._autogrow();
  };

  ZidanTextField.prototype.getUnmaskedValue = function () {
    return this.mask ? maskRaw(this.el.value) : this.el.value;
  };

  ZidanTextField.prototype._stepBy = function (direction, times) {
    var input = this.el;
    if (!this.stepper || !direction || input.disabled || input.readOnly) return this;
    var count = Math.max(1, parseInt(times, 10) || 1);
    var step = parseFloat(this.opts.stepperStep || input.step);
    if (!isFinite(step) || step <= 0) step = 1;
    var bounds = this._rangeBounds();
    var min = parseFloat(input.min);
    var max = parseFloat(input.max);
    var hasValue = input.value !== '' && isFinite(parseFloat(input.value));
    var current = hasValue ? parseFloat(input.value) : (isFinite(min) ? min : 0);
    var next;
    if (!hasValue && direction > 0 && isFinite(min)) next = min;
    else next = current + direction * step * count;
    if (this.stepper.wrap && isFinite(min) && isFinite(max)) {
      var span = max - min;
      while (next > max) next -= span || step;
      while (next < min) next += span || step;
    } else {
      if (isFinite(min)) next = Math.max(min, next);
      if (isFinite(max)) next = Math.min(max, next);
    }
    var decimals = Math.max(decimalsOf(step), decimalsOf(next));
    var value = String(parseFloat(next.toFixed(Math.min(10, decimals))));
    if (value === input.value) {
      this._sync();
      return this;
    }
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    this.emit('step', { value: value, direction: direction, step: step });
    this.call('onStep', { value: value, direction: direction, instance: this });
    return this;
  };

  ZidanTextField.prototype.stepUp = function (times) {
    return this._stepBy(1, times);
  };

  ZidanTextField.prototype.stepDown = function (times) {
    return this._stepBy(-1, times);
  };

  ZidanTextField.prototype.setStepper = function (enabled) {
    var input = this.el;
    if (enabled) input.setAttribute('data-zidan-stepper', 'true');
    else input.removeAttribute('data-zidan-stepper');
    return this;
  };

  ZidanTextField.prototype.openPicker = function () {
    var input = this.el;
    try {
      if (typeof input.showPicker === 'function') input.showPicker();
      else if (input.focus) input.focus();
    } catch (err) {
      if (input.focus) input.focus();
    }
    this.emit('picker', { type: this.el.type });
    this.call('onPicker', { type: this.el.type, instance: this });
    return this;
  };

  ZidanTextField.prototype.showPicker = function () {
    return this.openPicker();
  };

  ZidanTextField.prototype.getPhoneCountry = function () {
    return this.phone ? this.phone.country : '';
  };

  ZidanTextField.prototype.setPhoneCountry = function (iso) {
    if (!this.phone) return this;
    iso = String(iso || '').toUpperCase();
    if (!PHONE_COUNTRIES[iso]) return this;
    this.phone.country = iso;
    if (this.phone.select) this.phone.select.value = iso;
    if (this.phone.syncPicker) this.phone.syncPicker();
    this._applyPhoneFormat(false);
    this.update();
    this.emit('phone-country', { country: iso });
    this.call('onPhoneCountry', { country: iso, instance: this });
    return this;
  };

  ZidanTextField.prototype.setPhoneFormat = function (format) {
    if (!this.phone) return this;
    var mode = String(format || '').toLowerCase();
    if (PHONE_FORMATS.indexOf(mode) === -1) return this;
    this.phone.format = mode;
    this._applyPhoneFormat(false);
    this.update();
    this.emit('phone-format', { format: mode });
    this.call('onPhoneFormat', { format: mode, instance: this });
    return this;
  };

  ZidanTextField.prototype.formatPhone = function (value) {
    if (!this.phone) return String(value === undefined ? this.el.value : value);
    return formatPhone(value === undefined ? this.el.value : value, this.phone.country, this.phone.format);
  };

  ZidanTextField.prototype._customError = function () {
    var input = this.el;
    var opts = this.opts;
    var messages = opts.messages;

    if (this.phone && this.phone.validate && input.value) {
      var country = PHONE_COUNTRIES[this.phone.country];
      var digits = phoneDigitsForCountry(input.value, this.phone.country, this.phone.format);
      if (digits && (digits.length < country.min || digits.length > country.max)) {
        return fillTemplate(messages.phone, { country: country.name, min: country.min, max: country.max });
      }
    }

    if (input.type === 'date' && input.value) {
      var weekend = fieldBool(input, opts, 'disableWeekends', 'disable-weekends', false);
      var disabledDates = opts.disabledDates || input.getAttribute('data-zidan-disabled-dates');
      var date = new Date(input.value + 'T00:00:00');
      if (!isNaN(date.getTime())) {
        if (weekend && (date.getDay() === 0 || date.getDay() === 6)) return messages.weekend;
        var blocked = false;
        if (typeof disabledDates === 'function') {
          try { blocked = disabledDates(input.value, date, this) === true; } catch (err) { blocked = false; }
        } else if (disabledDates) {
          var list = Array.isArray(disabledDates) ? disabledDates : String(disabledDates).split(',').map(function (item) { return item.trim(); });
          blocked = list.indexOf(input.value) !== -1;
        }
        if (blocked) return messages.dateDisabled;
      }
      if (typeof opts.validateDate === 'function') {
        var dateResult = opts.validateDate(input.value, date, this, this._asyncContext());
        if (dateResult === false) return messages.date;
        if (typeof dateResult === 'string' && dateResult) return dateResult;
        if (isThenable(dateResult)) return dateResult;
      }
    }

    if (typeof opts.validate === 'function') {
      var result = opts.validate(input.value, this, this._asyncContext());
      if (result === false) return messages.generic;
      if (typeof result === 'string' && result) return result;
      if (isThenable(result)) return result;
    }
    return '';
  };

  ZidanTextField.prototype._sync = function () {
    var input = this.el;
    var value = input.value === undefined ? '' : String(input.value);
    var hasValue = value.length > 0 || (input.type === 'range' && value !== '');
    this.root.classList.toggle('zs-field--filled', hasValue);
    this.root.classList.toggle('zs-field--disabled', !!input.disabled);
    this.root.classList.toggle('zs-field--readonly', !!input.readOnly);
    if (this.clear) this.clear.hidden = !hasValue || !!input.disabled || !!input.readOnly;
    if (this.counter) {
      var length = value.length;
      this.counter.textContent = length + ' / ' + this.counterMax;
      this.counter.classList.toggle('zs-counter--limit', length >= this.counterMax);
    }
    if (this.range) this._syncRange(value);
    if (this.rangeOutput) {
      var display = this.range ? this._formatRangeValue(value) : value;
      this.rangeOutput.textContent = display;
      this.rangeOutput.value = display;
    }
    if (this.stepper) {
      var min = parseFloat(input.min);
      var max = parseFloat(input.max);
      var current = parseFloat(value);
      if (!isFinite(current)) current = isFinite(min) ? min : 0;
      var blocked = !!input.disabled || !!input.readOnly;
      this.stepper.minus.disabled = blocked || (!this.stepper.wrap && isFinite(min) && current <= min);
      this.stepper.plus.disabled = blocked || (!this.stepper.wrap && isFinite(max) && current >= max);
    }
    if (this.autogrow) this._autogrow();
  };

  ZidanTextField.prototype.getValue = function () {
    return this.el.value;
  };

  ZidanTextField.prototype.setValue = function (value) {
    var next = value === null || value === undefined ? '' : String(value);
    if (this.mask) next = formatMasked(next, this.mask.pattern);
    this.el.value = next;
    if (this.mask) {
      this._maskRaw = maskRaw(next);
      this._maskValue = next;
    }
    if (this.phone) this._applyPhoneFormat(false);
    return this.update();
  };

  ZidanTextField.prototype._teardown = function () {
    if (this.range) this.el.removeAttribute('aria-valuetext');
    if (this._restoreInput) this._restoreInput();
  };

export { ZidanTextField, TEXT_TYPES, PICKER_TYPES, STEPPER_MODES, maskBuild, maskRaw, maskCaret, formatMasked };
