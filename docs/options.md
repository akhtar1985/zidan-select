# Options & data attributes

Everything is opt-in. A control is enhanced only when it carries a `data-zidan*` attribute,
carries a marker class, sits inside a form scope, is matched by a configured target, or is
passed to `initZidanSelects()` / `initZidanForms()` / `zidanSelect()` / `zidanField()`.
`zidanField()` itself accepts any supported `<input>`/`<textarea>`, with or without a
`data-zidan*` attribute, which is how JS-only options are applied.

> **Prefer to click through the options?** The
> [field playground](https://akhtar1985.github.io/zidan-select/playground.html) exposes the main
> options for one control at a time and copies both supported HTML attributes and vanilla
> JavaScript. The [API lab](https://akhtar1985.github.io/zidan-select/#lab) is a reference and
> request playground; executable method controls and the live event console are in the demo at
> [index.html](https://akhtar1985.github.io/zidan-select/).

## Direct init by ID or class

The first argument of `zidanSelect()` accepts a CSS selector, an element, or a NodeList. Plain
selects are not auto-initialised, so you can enhance exactly the field you want. For complete
copy-paste pages (static HTML, WordPress, page builders) see the
[static HTML & WordPress cookbook](html-and-wordpress.md).

```html
<select id="mymov">…</select>
<select class="mymovclass">…</select>
<select class="mymovclass">…</select>
```

```js
const picker = zidanSelect('#mymov', {
  mode: 'combobox',
  label: 'Movie',
  placeholder: 'Search a movie…',
  searchable: true,
  clearable: true
});

const pickers = zidanSelect('.mymovclass', { mode: 'select', layout: 'soft-pill' });
// one match → instance, several → array
```

`initZidanSelects(scope, options)` still bulk-enhances every `[data-zidan-select]` and
`.zidan-select` inside a scope; use it when the markup can carry attributes. `zidanSelect()`
is the targeted form for IDs, classes and elements you already have a reference to.

Both bulk helpers skip elements that are already enhanced. Pass `{ force: true }`
(`initZidanForms(scope, { force: true })`, `ZidanForm.init(scope, { force: true })`) to
re-initialise them, for example after swapping markup. The same entry points are on the global
object as `ZidanForm.init()`, `ZidanForm.get()`, `ZidanForm.refresh()`,
`ZidanForm.observe()`, `ZidanForm.destroy(scope?)`, `ZidanForm.destroyAll()` and
`ZidanForm.version`.

### Read values and option details

```js
picker.getValue();                 // selected value; array for multiple/tags
picker.setValue('dune');
picker.getTags();                  // tags mode

const native = picker.el;          // the original <select>
native.selectedOptions;            // selected <option> elements
Array.from(native.options).map(option => ({
  value: option.value,
  label: option.text,
  disabled: option.disabled,
  group: option.parentElement.tagName === 'OPTGROUP' ? option.parentElement.label : null
}));

picker.setOptions([                // rebuilds listbox and native <option>s
  { value: 'inception', label: 'Inception' },
  { value: 'dune', label: 'Dune', group: 'Villeneuve' },
  { value: 'arrival', label: 'Arrival', disabled: true }
]);
```

Listen to the library callback in the options (`onChange: ({ instance, value }) => …`) or to the
native `change` event; the native `<select>` always holds the current value.

## No-JS init (IDs, classes, selectors, JSON)

For CMS templates where attributes are limited and custom scripts are unwelcome, init can be
entirely declarative. The same rules apply to the full build, the select-only bundle and the
file-only bundle.

| Path | Markup | What is enhanced |
| --- | --- | --- |
| Marker class | `<select class="zidan-select">` | That select, or a mount `<div>`. Mode comes from `data-zidan-options` / `data-zidan-mode`. |
| Marker class | `<input class="zidan-field">` | A checkbox, file or text/textarea input. Put it on the `<fieldset>` for a radio group. |
| Opt-in attribute | `data-zidan-checkbox`, `data-zidan-switch` | That checkbox input; `switch` renders a switch, `checkbox` a box. |
| Opt-in attribute | `data-zidan-radio` on an `<input type="radio">`, `data-zidan-radio-group` on its `<fieldset>` | That radio, or the group container. A lone radio without its group is skipped. |
| Opt-in attribute | `data-zidan-file`, `data-zidan-input`, `data-zidan-textarea` | That file input, supported text-ish input, or textarea. |
| Explicit kind | `data-zidan="checkbox"  /  "radio"  /  "radio-group"  /  "file"  /  "input"  /  "textarea"` | The value picks the field type; without a value the type is detected from the element. |
| Form wrapper | `<form class="zidan-form">` or `data-zidan-form` on any element | Every `<select>` and every `<input type="file">` inside, marked or not. |
| Config targets | `window.ZIDAN_FORM_CONFIG` (alias `ZIDAN_SELECT_CONFIG`) | Anything matched by an ID, class or full CSS selector. |

### `data-zidan-options` JSON

Plain options as JSON on the element itself, for selects and every field type:

```html
<select class="zidan-select" multiple
        data-zidan-options='{"mode":"tags","maxTags":3,"placeholder":"Add a tag…"}'>…</select>

<input type="file" class="zidan-field"
       data-zidan-options='{"variant":"gallery","maxFiles":4,"title":"Add images"}'>
```

Values must be literal JSON; callbacks, upload functions and raw SVG icon markup still need a
small JS block. Invalid JSON is ignored with one console warning.

### `window.ZIDAN_FORM_CONFIG`

| Key | Type | Effect |
| --- | --- | --- |
| `autoInit` | boolean | `false` disables every automatic pass (`data-zidan-auto-init="false"` does the same). |
| `targets` / `selectors` | string or array | CSS selectors, or `{ selector, options }` entries, initialised as selects. |
| `fieldTargets` | string or array | Selectors initialised as fields; plain text inputs and textareas are accepted. |
| `formTargets` | string or array | Extra form scopes: every select and file input inside is initialised. |
| `options` | object | Shared select defaults for the scan, including `theme`, `framework` and select `layout`. |
| `fieldOptions` | object | Shared field defaults for the scan, including `theme`, `framework` and field `layout`. |
| `fields` | object | Legacy alias of `fieldOptions`. |
| `selector` | string | Legacy: initialise only these selects and skip the attribute scan. |

Use `targets`, `fieldTargets` and `formTargets` for individual controls:

```js
window.ZIDAN_FORM_CONFIG = {
  targets: ['#country', 'select.product-variants',
            { selector: '#brands', options: { mode: 'tags', maxTags: 3 } }],
  fieldTargets: [
    { selector: '#avatar', options: { variant: 'avatar' } },
    { selector: 'input[name="email"]', options: { icon: 'mail' } }
  ],
  formTargets: ['#checkout']
};
```

### Set global theme, framework and layout

`options` applies to selects and `fieldOptions` applies to text, date, file, checkbox, switch,
radio and textarea controls. Field layouts and select layouts are different lists:

| Config key | Applies to | Accepted `layout` values |
| --- | --- | --- |
| `fieldOptions.layout` | text, date, file, checkbox, switch, radio, textarea | `stacked`, `inline`, `card`, `compact`, `floating`, `outlined` |
| `options.layout` | select, combobox, tags | `classic-clean`, `floating-label`, `soft-pill`, `bordered-brutalist`, `glass-elevated` |

```js
window.ZIDAN_FORM_CONFIG = {
 // Selects inherit theme, framework adapter and select layout from here.
 options: {
 theme: 'modern',
 framework: 'tailwind',
 layout: 'floating-label'
 },
 // Text, date, file, checkbox, switch, radio and textarea inherit this block.
 fieldOptions: {
 theme: 'modern',
 framework: 'tailwind',
 layout: 'outlined'
 },
 // Optional exceptions: per-target options are merged after the shared blocks.
 targets: [{ selector: '#brands', options: { mode: 'tags', maxTags: 3 } }],
 fieldTargets: [
 { selector: '#avatar', options: { variant: 'avatar' } },
 { selector: '#checkout-notes', options: { layout: 'compact' } }
 ]
};
```

Precedence for any single option: per-target `options` → shared `ZIDAN_FORM_CONFIG.options` /
`fieldOptions` → `data-zidan-options` JSON → individual `data-zidan-*` attribute → default.
Because the shared config is merged as options, it wins over matching markup values; use
`targets` / `fieldTargets` for a per-control exception. Config is read during the
`DOMContentLoaded` pass, so set it before the library script (or call `initZidanSelects()` /
`initZidanForms()` yourself with the same values). Explicit targets run first so their options
win over the generic scan.

## Field options

Applies to `ZidanCheckbox`, `ZidanRadioGroup`, `ZidanFileUpload`, `ZidanTextField`.

| JS option | Data attribute | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `variant` | `data-zidan-variant` | string | `default` | Checkbox: `default`, `switch`, `card`, `button`, `minimal`. Radio: `stacked`, `inline`, `card`, `button`, `tile`. File: `dropzone`, `button`, `avatar`, `gallery`, `compact`. Range uses `rangeVariant`. |
| `layout` | `data-zidan-layout` | string | `stacked` | `stacked`, `inline`, `compact`, `floating`, `outlined`, `card`. `floating` lifts the label on focus or value; `outlined` keeps it notched into the border. All six also frame checkbox, switch, radio and file controls. |
| `theme` | `data-zidan-theme`, `data-zs-theme` | string | `default` | `default`, `modern`, `minimal`, `dark`, `glass`, `auto`. Resolves element → ancestor → `<html>`; `auto` follows `prefers-color-scheme`. |
| `framework` | `data-zidan-framework`, `data-zs-framework` | string | `none` | `none`, `bootstrap`, `tailwind`, `bulma`, `foundation`, `vanilla`. |
| `label` | `data-zidan-label` | string | — | Used when the markup has no `<label>`; a generated label is `<label for>`. If the markup already has a `<label>`, the generated one replaces it and the original is hidden until `destroy()`. |
| `hint` | `data-zidan-hint` | string | — | Rendered under the control and linked via `aria-describedby`. |
| `description` | `data-zidan-description` | string | — | Second line for card, tile, button and minimal checkbox/radio variants. |
| `descriptions` | — | object | — | Radio group: `{ value: 'Description' }` fallback descriptions. |
| `messages` | — | object | — | Override built-in validation messages, including `required`, `phone`, `weekend` and `generic`. |
| `validate(value, field, context)` | — | function | — | Custom rule for text, checkbox, radio or file fields. Return `true`, `false`, a message string, Error or Promise; `context` is `{ signal, field, instance }`. |
| `showValidState` | — | boolean | `false` | Show a positive state after a successful async rule. |
| `validation` | `data-zidan-validation` | `valid`  /  `invalid` | — | Initial state; later states come from validity or `setValidation()`. A preset `invalid` survives `update()` / `refresh()` and internal mirrors until user input/change/blur or `setValidation(null)`; programmatic value helpers that dispatch `change`, and a non-empty select value, also clear it. |
| `alwaysValidate` | — | boolean | `false` | Mark invalid as soon as native validity fails instead of on blur. |
| `indeterminate` | `data-zidan-indeterminate` | boolean | `false` | Checkbox starts mixed. |
| `clearable` | `data-zidan-clear` | boolean | `search` only | Clear button for text inputs and textarea. |
| `mask` | `data-zidan-mask` | string | — | Input mask: `#` digit, `A` letter, `*` letter or digit; any other character is an auto-inserted literal (`(###) ###-####`). |
| `autogrow` | `data-zidan-autogrow` | boolean | `false` | Textarea grows to fit its content. |
| `autogrowMax` | `data-zidan-autogrow-max` | number | `0` (no cap) | Maximum height in px; beyond it the textarea scrolls. |
| `reveal` | `data-zidan-reveal` | boolean | `false` | Password show/hide toggle. |
| `prefix` | `data-zidan-prefix` | string | — | Static text before the input. |
| `suffix` | `data-zidan-suffix` | string | — | Static text after the input. |
| `counter` | `data-zidan-counter` | number | `maxlength` | Counter maximum; wins over the `maxlength` default. |
| `output` | `data-zidan-output` | selector | — | Range display value (formatted when `rangeFormat` is set) is mirrored into this element. |
| `title` | `data-zidan-title` | string | `Choose a file` | Dropzone headline. |
| `dropHint` | `data-zidan-drop-hint` | string | — | Dropzone subtitle. |
| `accept` | native `accept` | string | — | Validated on top of the native picker filter and shown in the dropzone hint. |
| `maxFiles` | `data-zidan-max-files` | number | — | Extra files are trimmed and reported. |
| `maxSize` | `data-zidan-max-size` | number | — | Bytes per file. |
| `maxSizeMB` | `data-zidan-max-size-mb` | number | — | Megabytes per file; `2` = 2 MB, decimals allowed. Ignored when `maxSize` is set. |
| `labels` | — | object | — | Radio group: `{ value: 'Label' }` fallback labels. |
| `clearLabel` | — | string | `Clear all` / `Clear field` | Button text/aria-label. |
| `showPasswordLabel` | — | string | `Show` | Password toggle labels. |
| `hidePasswordLabel` | — | string | `Hide` | Password toggle labels. |

### Field callbacks

| Callback | Payload |
| --- | --- |
| `onInit` | `{ instance, variant?, type? }` |
| `onChange` | `{ instance, value }` (text/radio), `{ instance, checked, value }` (checkbox), `{ instance, files }` (file) |
| `onInput` | `{ instance, value }` (text/range) |
| `onValidation` | `{ instance, state, message? }` where `state` is `valid`, `invalid` or `null` |
| `onIconClick` | `{ instance, icon, position }` |
| `onStep` | `{ instance, value, direction }` |
| `onPicker` | `{ instance, type }` |
| `onPhoneCountry` | `{ instance, country }` |
| `onPhoneFormat` | `{ instance, format }` |
| `onRemove` | `{ instance, file, index }` |
| `onUploadStart` / `onUploadProgress` / `onUploadSuccess` | `{ instance, file, name, ... }` with size, progress or result |
| `onUpload` | Alias of `onUploadSuccess`. |
| `onUploadError` / `onUploadCancel` | `{ instance, file, name, error?, message? }` |

DOM events with the same information: `zidan:init`, `zidan:change`, `zidan:input`,
`zidan:validation`, `zidan:async-validation`, `zidan:remove`, `zidan:reveal`, `zidan:clear`,
`zidan:icon-click`, `zidan:step`, `zidan:picker`, `zidan:phone-country`, `zidan:phone-format`,
`zidan:upload-*`, `zidan:destroy` and `zidan:error`.

## Checkbox, switch & radio variants

| Control | Option / attribute | Values | Notes |
| --- | --- | --- | --- |
| Checkbox / switch | `variant` / `data-zidan-variant` | `default`, `switch`, `card`, `button`, `minimal` | `button` is a filter-style pill; `minimal` removes the border for dense lists. |
| Switch | `switchStyle` / `data-zidan-switch-style` | `ios`, `material`, `square`, `labeled`, `icon` | Skin only — combine with `variant="switch"`. |
| Switch | `onLabel` / `data-zidan-on-label` | string | `labeled` and `icon` styles: checked text. |
| Switch | `offLabel` / `data-zidan-off-label` | string | `labeled` and `icon` styles: unchecked text. |
| Checkbox / radio | `description` / `data-zidan-description` | string | Second line under the label (card, tile, button, minimal). |
| Radio group | `variant` / `data-zidan-variant` | `stacked`, `inline`, `card`, `button`, `tile` | Applies to the `<fieldset>`. |
| Radio group | `deselectable` / `data-zidan-deselectable` | boolean | Clicking the selected radio clears the group. |

`ZidanForm.variants` exposes the accepted names:
`{ checkbox: [...], switch: [...], radio: [...], file: [...], range: [...] }`.

## Text input: icons

Supports `text`, `email`, `password`, `number`, `tel`, `url`, `search`, `date`, `time`,
`datetime-local`, `month`, `week`, `range`, `color` and `<textarea>`.

| JS option | Data attribute | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `autoIcon` | `data-zidan-auto-icon` | boolean | `false` | Uses the built-in icon for the input type (`mail`, `phone`, `calendar`, `clock`, `search`, `link`, `hash`, `palette`). |
| `icon` | `data-zidan-icon` | string | — | Any registered name, a raw `<path>`/SVG string, `"auto"` (same as `autoIcon`), or `"font:fa-solid fa-envelope"` for an icon font. |
| `fontIcon` | `data-zidan-font-icon` | string | — | Icon-font classes such as `fa-solid fa-envelope` (Font Awesome) or `bi bi-envelope` (Bootstrap Icons). Wins over `icon` and `autoIcon`. |
| `iconPosition` | `data-zidan-icon-position` | `left`  /  `right` | `left` | Right icons sit after suffix/actions. |
| `iconClickable` | `data-zidan-icon-clickable` | boolean | `false` | Renders a `<button>` and emits `zidan:icon-click`. Date/time pickers are always clickable. |
| `iconLabel` | `data-zidan-icon-label` | string | — | Accessible name for a decorative/custom icon. |
| `validationIcon` | `data-zidan-validation-icon` | boolean | `false` | Adds check/alert glyphs driven by `[data-zs-validation]`. |

```html
<!-- type-based icon -->
<input type="email" data-zidan="input" data-zidan-auto-icon="true" data-zidan-clear>

<!-- custom icon, right side, clickable -->
<input type="url" data-zidan="input" data-zidan-icon="link"
       data-zidan-icon-position="right" data-zidan-icon-clickable="true"
       data-zidan-icon-label="Open website">

<!-- icon font: load the font's CSS, then pass its classes -->
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
<input type="email" data-zidan="input" data-zidan-font-icon="fa-solid fa-envelope">
<input type="search" data-zidan="input" data-zidan-icon="font:bi bi-search">
```

```js
// register your own icon (path markup or a full <svg>), then use its name anywhere
ZidanForm.registerIcon('sparkle', '<path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17Z"/>');
ZidanSelect.registerIcon('heart', '<path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9Z"/>');
window.registerZidanIcon('star', '<path d="M12 2l3 6.3 6.9 1-5 4.9 1.2 6.8-6.1-3.2L5.9 21 7.1 14.2l-5-4.9 6.9-1Z"/>');

// or configure a plain input entirely from JavaScript
zidanField('#brand', {
  icon: 'palette',
  iconPosition: 'right',
  iconClickable: true,
  iconLabel: 'Pick a brand colour'
});

// icon-font classes are rendered on a sized <span class="zs-font-icon …">
zidanField('#email', { fontIcon: 'fa-solid fa-envelope' });
zidanField('#search', { icon: 'font:bi bi-search', iconPosition: 'left' });

// font classes also work anywhere an icon name is accepted
ZidanForm.registerIcon('mail-fa', 'font:fa-solid fa-envelope');
zidanField('#newsletter', { icon: 'mail-fa' });
```

Built-in names: `text`, `mail`, `phone`, `user`, `lock`, `search`, `calendar`, `clock`, `link`,
`hash`, `palette`, `sliders`, `file`, `upload`, `eye`, `eye-off`, `check`, `x`, `plus`, `minus`,
`chevron-down`, `chevron-up`, `chevron-left`, `chevron-right`, `alert`, `info`, `globe`,
`map-pin`, `image`, `refresh`, `trash`. `icon` also accepts raw `<path>` or `<svg>` markup.

**Icon fonts.** Load the icon font's stylesheet yourself, then pass the classes it expects. The
library renders a `<span class="zs-font-icon …">` (aria-hidden, 16 px box) and does not bundle or
load any font. `fontIcon` / `data-zidan-font-icon` is the shorthand for the input icon; the
`font:` prefix also works in `icon`, `pickerIcon`, `uploadIcon` and `registerIcon()`:

```js
zidanField('#date', { pickerIcon: 'font:fa-regular fa-calendar' });
zidanField('#avatar', { uploadIcon: 'font:bi bi-cloud-arrow-up' });
```

SVG icons are sanitised with `DOMParser`: only SVG shape elements and safe attributes survive.
Font classes are assigned as a plain class attribute (never parsed as HTML), so user-supplied
classes cannot inject markup.

## Masks and textarea autogrow

| JS option | Data attribute | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `mask` | `data-zidan-mask` | string | — | `#` digit, `A` letter, `*` letter or digit; every other character is an auto-inserted literal. |
| `autogrow` | `data-zidan-autogrow` | boolean | `false` | Textarea height follows its content. |
| `autogrowMax` | `data-zidan-autogrow-max` | number | `0` | Maximum height in px (0 = unlimited); longer content scrolls. |

```html
<input type="tel" data-zidan="input" data-zidan-mask="(###) ###-####"
       placeholder="(555) 123-4567">
<textarea data-zidan="textarea" data-zidan-autogrow="true" data-zidan-autogrow-max="220"></textarea>
```

```js
const card = zidanField('#card', { mask: '#### #### #### ####' });
card.getUnmaskedValue();            // digits only, no spaces
ZidanForm.mask('4111111111111111', '#### #### #### ####'); // '4111 1111 1111 1111'
ZidanForm.unmask('(555) 123-4567'); // '5551234567'
```

The caret is preserved while typing and when a backspace/delete removes an
auto-inserted literal. Invalid characters are discarded instead of stored.
Call `field.refreshAutogrow()` after changing a textarea's value outside the field.

## Number stepper (− / +)

| JS option | Data attribute | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `stepper` | `data-zidan-stepper` | boolean  /  mode | `false` | `true` = `stacked`; or `stacked`, `split`, `inline`. Any value except `false`/`"false"` enables it. |
| `stepperPosition` | `data-zidan-stepper-position` | `left`  /  `right` | `right` | `inline` mode only. |
| `stepperWrap` | `data-zidan-stepper-wrap` | boolean | `false` | Adds a wrapping border around the field (theme hook). |
| `stepperLongPress` | `data-zidan-stepper-long-press` | boolean | `true` | Press and hold repeats. |
| `stepperDelay` | `data-zidan-stepper-delay` | number | `420` | Hold delay before repeating, ms. |
| `stepperInterval` | `data-zidan-stepper-interval` | number | `90` | Repeat interval, ms. |
| `stepperUpLabel` | `data-zidan-stepper-up-label` | string | `Increase value` | Aria-label of “+”. |
| `stepperDownLabel` | `data-zidan-stepper-down-label` | string | `Decrease value` | Aria-label of “−”. |
| `stepperStep` | — | number | native `step` | Increment used by the stepper buttons and `stepUp()` / `stepDown()`. |

```html
<input type="number" min="0" max="10" value="3" data-zidan="input"
       data-zidan-stepper="stacked">
<input type="number" min="0" max="99" data-zidan="input"
       data-zidan-stepper="split">
<input type="number" step="0.5" data-zidan="input"
       data-zidan-stepper="inline" data-zidan-stepper-position="left">
```

Methods: `stepUp(times = 1)`, `stepDown(times = 1)`, `setStepper(enabled)`.
`setStepper()` toggles the source attribute; destroy and reinitialise the field to add or remove
the generated stepper buttons.
Event: `zidan:step` → `{ value, direction, instance }`.

## Phone formatting

| JS option | Data attribute | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `phone` | `data-zidan-phone` | boolean  /  object | `false` | Enables formatting. Object form: `{ country, format, showCountry, countries, validate }`. |
| `phoneCountry` | `data-zidan-phone-country` | ISO-2 | `US` | One of `ZidanForm.phoneCountries`. |
| `phoneFormat` | `data-zidan-phone-format` | `national`  /  `international`  /  `e164` | `national` | Three styles per country. |
| `phoneCountrySelect` | `data-zidan-phone-country-select` | boolean | `true` | Show the searchable country picker (the native select stays as the value holder). |
| `phoneCountries` | `data-zidan-phone-countries` | list | common set | Comma-separated ISO codes for the selector. |
| `phoneCountryLabel` | — | string | `Country code` | Aria-label for the picker. |
| `phoneCountrySearchText` | — | string | `Search country or code` | Search field placeholder/label. |
| `phoneCountryEmptyText` | — | string | `No countries found` | Empty state for a search with no match. |
| `phone.validate` | — | boolean | `true` | Length check per country (uses `messages.phone`). |

```html
<input type="tel" data-zidan="input" data-zidan-phone="true"
       data-zidan-phone-country="GB" data-zidan-phone-format="international"
       data-zidan-phone-country-select="false">
```

Methods: `getPhoneCountry()`, `setPhoneCountry('GB')`, `setPhoneFormat('e164')`,
`formatPhone(value?)`.
Events: `zidan:phone-country` → `{ country }`, `zidan:phone-format` → `{ format }`.

Static helpers:

```js
ZidanForm.formatPhone('2025550134', 'US', 'e164');        // +12025550134
ZidanForm.detectPhoneCountry('+44 7700 900123');          // 'GB'
```

Formatting is caret-safe: digits are re-masked around the caret while typing, and a leading
national `0` is dropped in international/E.164 output.

## Range inputs

| JS option | Data attribute | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `rangeVariant` | `data-zidan-range-variant` | `default`  /  `gradient`  /  `stepped`  /  `minimal` | `default` | Visual skin. |
| `rangeBubble` | `data-zidan-range-bubble` | boolean | `true` | Master switch for the floating value bubble. |
| `rangeBubbleMode` | `data-zidan-range-bubble-mode` | `always`  /  `active`  /  `never` | `always` | `active` shows the bubble only on hover, focus or drag. |
| `rangeBubblePosition` | `data-zidan-range-bubble-position` | `top`  /  `bottom` | `top` | Bubble above the track or below the ticks/scale. |
| `rangeFill` | `data-zidan-range-fill` | boolean | `true` | Coloured progress fill; `false` keeps the neutral track (gradient skin keeps its gradient). |
| `rangeMinMax` | `data-zidan-range-minmax` | boolean | `true` | Min/max scale under the track. Hidden automatically when labeled ticks cover both ends, so 0 and the max print once. |
| `rangeMinLabel` / `rangeMaxLabel` | `data-zidan-range-min-label` / `-range-max-label` | string | — | Custom text for the scale ends (e.g. `Low` / `High`); `rangeFormat` is used when unset. |
| `rangeTicks` | `data-zidan-range-ticks` | number  /  array  /  string | `0` | Count, JS array, JSON array or comma list (`0,250,500`). Values are absolute and out-of-range ones sit at the nearest end. |
| `rangeTickLabels` | `data-zidan-range-tick-labels` | boolean | `false` | Text labels on ticks. Labels at both ends replace the min/max scale. |
| `rangeLabels` | — | object | — | Map `{ value: 'Label' }` used with labeled ticks. |
| `rangeFormat` | `data-zidan-range-format` | string  /  function | — | Template with `{value}`, `{min}`, `{max}` (or `%s`), or `function(value, field)` in JS. |
| `output` | `data-zidan-output` | selector | — | Mirrors the display value (formatted when `rangeFormat` is set) into a `<output>`/element; `input.value` keeps the raw value. |

```html
<input type="range" min="0" max="1000" step="50" value="400"
       data-zidan="input" data-zidan-range-variant="minimal"
       data-zidan-range-minmax="false" data-zidan-output="#budget">
```

```js
zidanField('#price', {
  rangeVariant: 'gradient',
  rangeTicks: [0, 250, 500, 750, 1000],
  rangeTickLabels: true,
  rangeLabels: { 0: 'Free', 1000: 'Top' },
  rangeFormat: value => '€' + Number(value).toLocaleString('en-US')
});

zidanField('#delivery', {
  rangeBubbleMode: 'active',      // 'always' | 'active' | 'never'
  rangeBubblePosition: 'bottom',  // 'top' | 'bottom'
  rangeFill: false,               // neutral track, no progress colour
  rangeTicks: '0,10,20,30',       // count, array, JSON or comma list
  rangeTickLabels: true,
  rangeMinLabel: 'Low',
  rangeMaxLabel: 'High'
});
```

The range keeps `input.value` native; only the visual chrome and bubble are added. Instance
properties `range`, `rangeBubble`, `rangeTicksEl` and `rangeScale` are exposed if you need to
re-render custom ticks.

Labeled ticks and the scale do not stack: when `rangeTickLabels` is on and the tick values
include both `min` and `max`, the scale row (`.zs-range-scale`) gets `zs-range-scale--hidden`
and the tick labels are the single endpoint readout. `rangeLabels` entries win over
`rangeFormat` for that value. Endpoint labels carry `zs-range-tick--start` / `--end` and the
bubble gets `zs-range-bubble--start` / `--end`, so both stay inside the track at 0 and max,
including in RTL. Without a scale row (`.zs-range--labels-no-scale`) the label height is
reserved so labels cannot overlap the next element.

Bubble behaviour is controlled by `rangeBubbleMode` (`always` / `active` / `never`) and
`rangeBubblePosition` (`top` / `bottom`), the coloured progress by `rangeFill`, and the scale
ends by `rangeMinLabel` / `rangeMaxLabel`. `rangeFill: false` keeps the neutral track but not
the gradient skin, and `rangeFormat` also feeds `aria-valuetext` so assistive tech reads the
formatted value.

## Date & time pickers

| JS option | Data attribute | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `pickerButton` | `data-zidan-picker-button` | boolean | `false` | Adds a picker button when no icon is present. |
| `pickerIcon` | `data-zidan-picker-icon` | string | per type | Any registered icon or `font:` classes (default `calendar`/`clock`). |
| `pickerLabel` | — | string | `Open <type> picker` | Aria-label for the picker button. |
| `disableWeekends` | `data-zidan-disable-weekends` | boolean | `false` | Sat/Sun fail validation with `messages.weekend`. |
| `disabledDates` | `data-zidan-disabled-dates` | list  /  function | — | Comma-separated ISO dates, array, or `(value, date, field) => true` in JS. |
| `validateDate` | — | function | — | `(value, date, field) => boolean  /  string`; return `false` for `messages.date` or a custom string. |

```html
<input type="date" value="2026-11-23" data-zidan="input"
       data-zidan-icon="calendar" data-zidan-icon-position="left"
       data-zidan-disable-weekends="true">
<input type="datetime-local" data-zidan="input" data-zidan-picker-button="true"
       data-zidan-picker-icon="calendar">
```

Methods: `openPicker()` / `showPicker()`. Event: `zidan:picker` → `{ type }`.

The native picker is used via `input.showPicker()` when available; icons keep the native input
reachable, so form values and validation stay native.

## File upload: variants, uploading and rendering

Variants are set with `fileVariant` / `data-zidan-file-variant` (defaults to `dropzone`):

| Variant | Design |
| --- | --- |
| `dropzone` | Full-width dashed target; thumbnail or extension badge in the list. |
| `button` | Entire target is a compact button, one row. |
| `avatar` | Circular 96 px target with a single-image preview (`--zs-avatar-size` to resize). |
| `gallery` | Wrap target plus a responsive thumbnail grid. |
| `compact` | One-line target for sidebars; combine with `showFileMeta: false`. |

| JS option | Data attribute | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `fileVariant` | `data-zidan-file-variant` | string | `dropzone` | `dropzone`, `button`, `avatar`, `gallery`, `compact`. |
| `uploadIcon` | `data-zidan-upload-icon` | string | `upload` | Icon in the drop target (registered name, SVG markup, or `font:` classes). |
| `upload` / `uploadHandler` | — | function | — | Custom uploader, see contract below. |
| `minFiles` | `data-zidan-min-files` | number | `0` | Minimum selection before the field reports an error; checked only after files exist. |
| `maxFiles` | `data-zidan-max-files` | number | `0` | Extra files are dropped when the list is already full. |
| `maxSize` / `maxSizeMB` | `data-zidan-max-size` / `-max-size-mb` | number | `0` | Per-file byte (or MB) limit. |
| `maxTotalSize` / `maxTotalSizeMB` | `data-zidan-max-total-size` / `-max-total-size-mb` | number | `0` | Combined selection limit; the list stays intact with an explanatory error. |
| `uploadUrl` | `data-zidan-upload-url` | string  /  function | — | XHR endpoint; `POST` multipart by default. |
| `uploadField` | `data-zidan-upload-field` | string | `file` | FormData field name. |
| `uploadMethod` | `data-zidan-upload-method` | string  /  function | `POST` | HTTP method, or `(file, field) => method`. |
| `uploadParams` | `data-zidan-upload-params` | object  /  string  /  function | — | Query-string params, or `(file, field) => object`. |
| `uploadData` | — | object  /  function | — | Extra FormData fields (`(file, field) => object`); array values append repeated keys. |
| `uploadHeaders` / `headers` | — | object  /  function | — | Extra request headers (`(file, field) => object`); array values become comma-joined headers. |
| `uploadResponsePath` | `data-zidan-upload-response-path` | string | — | Dot path into the JSON response, e.g. `data.url`. |
| `uploadErrorPath` | `data-zidan-upload-error-path` | string | — | Dot path used to read a failure message from the JSON body. |
| `uploadTimeout` | `data-zidan-upload-timeout` | number | `0` | Abort and report a timeout after this many ms; `0` disables it. |
| `uploadRetries` | `data-zidan-upload-retries` | number | `0` | Automatic retries for network errors, timeouts, `408`, `429` and `5xx`. |
| `uploadRetryDelay` | `data-zidan-upload-retry-delay` | number | `700` | Delay before an automatic retry, ms. |
| `uploadConcurrency` | `data-zidan-upload-concurrency` | number | `0` | Maximum parallel uploads; `0` means unlimited. Extra files wait as `queued`. |
| `withCredentials` / `uploadWithCredentials` | `data-zidan-with-credentials` / `data-zidan-upload-with-credentials` | boolean | `false` | Send cookies and HTTP auth on the XHR. |
| `showClear` / `showRemove` / `showCancel` / `showRetry` | `data-zidan-show-clear` / `-remove` / `-cancel` / `-retry` | boolean | `true` | Hide individual generated actions while keeping the API available. |
| `showStatus` | `data-zidan-show-status` | boolean | `true` | Hide the shared live status line. |
| `allowPaste` | `data-zidan-allow-paste` | boolean | `false` | Paste clipboard files onto the drop target (where the browser exposes them). |
| `statusFormat` | — | function | — | `(context) => string`; receives `{ files, states, total, uploading, failed, done, error, field }`. |
| `queuedLabel` / `retryingLabel` | — | string | `Queued` / `Retrying attempt {attempt}…` | Per-file queue and retry text. |
| `simulateUpload` | `data-zidan-simulate-upload` | boolean | `false` | Visual upload only; files never leave the browser. |
| `simulateDuration` | `data-zidan-simulate-duration` | number | `900` | Simulation length, ms (min 120). |
| `autoUpload` | `data-zidan-auto-upload` | boolean | `true` | Start uploading as soon as files are picked. |
| `showFileMeta` | `data-zidan-show-file-meta` | boolean | `true` | Name + size line per file. |
| `showPreview` / `preview` | `data-zidan-preview` | boolean | `true` | Avatar preview for images. |
| `replaceTitle` | — | string | `Change image` | Avatar title once a preview exists. |
| `progressTemplate` | — | string | `Uploading {percent}%` | Progress text template. |
| `uploadedLabel` | — | string | `Uploaded` | Per-file success text. |
| `failedLabel` | — | string | `Upload failed` | Per-file error prefix. |
| `canceledLabel` | — | string | `Upload canceled` | Per-file canceled text. |
| `cancelLabel` / `retryLabel` | — | string | `Cancel` / `Retry` | Per-file action labels. |
| `renderFile` | — | function | — | `(itemElement, { file, index, state, field })` after the default row renders. |
| `downscale` | `data-zidan-downscale` | boolean  /  object | `false` | Resize images in the browser before upload; object form `{ maxWidth, maxHeight, quality, maxBytes, mime, force }`. |
| `downscaleMaxWidth` / `downscaleMaxHeight` | `data-zidan-downscale-max-width` / `-max-height` | number | `1920` | Longest-edge limits, px. |
| `downscaleQuality` | `data-zidan-downscale-quality` | number | `0.85` | JPEG/WebP quality, 0.1–1. |
| `downscaleMaxBytes` | `data-zidan-downscale-max-bytes` | number | `0` | Files at or below this size skip resizing. |
| `downscaleMime` | `data-zidan-downscale-mime` | string | image type | Output MIME; PNG stays PNG by default, other images become JPEG. |
| `downscaleForce` | `data-zidan-downscale-force` | boolean | `false` | Keep the resized file even when it is larger than the original. |

### Every file option in one object

```js
const upload = zidanField('#files', {
  /* Target by ID, class or element; no data-* attribute required */

  /* Variant & copy */
  variant: 'dropzone',              // dropzone | button | avatar | gallery | compact
  uploadIcon: 'upload',             // any registered icon name or SVG markup
  title: 'Choose a file',
  dropHint: 'Drag & drop or browse',
  layout: 'stacked',                // stacked | inline | compact | floating | outlined | card
  theme: 'default',
  framework: 'none',
  label: 'Attachments',
  hint: 'PDF or images up to 5 MB.',

  /* Rules */
  accept: 'image/*,.pdf',           // shown in the hint, checked against the picker
  minFiles: 1,
  maxFiles: 4,
  maxSizeMB: 5,                     // or maxSize: 5242880 (bytes)
  maxTotalSizeMB: 12,               // or maxTotalSize: 12582912 (bytes)
  showFileMeta: true,
  showPreview: true,
  replaceTitle: 'Change image',

  /* Upload pipeline */
  // upload: function (file, context) { … }, // custom uploader, contract below
  // uploadUrl: function (file) { return '/api/files/' + file.name; },
  uploadField: 'file',
  uploadMethod: 'POST',             // or (file, field) => 'PUT'
  uploadParams: { folder: 'avatars' },
  // uploadData: function (file, field) { return { folder: 'avatars' }; },
  // uploadHeaders: function (file, field) { return { 'X-Token': '…' }; },
  uploadResponsePath: 'data.url',   // dot path into the JSON response
  uploadErrorPath: 'error.message',
  uploadTimeout: 30000,             // abort after 30s; 0 disables
  uploadRetries: 2,                 // network, timeout, 408, 429 and 5xx
  uploadRetryDelay: 700,
  uploadConcurrency: 2,             // 0 = unlimited; extra files wait as queued
  withCredentials: false,
  autoUpload: true,
  simulateUpload: false,            // visual-only pipeline
  simulateDuration: 900,            // ms

  /* Per-file UI */
  progressTemplate: 'Uploading {percent}%',
  uploadedLabel: 'Uploaded',
  failedLabel: 'Upload failed',
  canceledLabel: 'Upload canceled',
  queuedLabel: 'Queued',
  retryingLabel: 'Retrying attempt {attempt}…',
  cancelLabel: 'Cancel',
  retryLabel: 'Retry',
  showClear: true,
  showRemove: true,
  showCancel: true,
  showRetry: true,
  showStatus: true,
  allowPaste: true,
  // statusFormat: function (context) { return context.done + '/' + context.total + ' uploaded'; },
  // renderFile: function (itemElement, state) { … },

  /* Callbacks — also zidan:upload-start/progress/success/error/cancel/queued/retry */
  onUploadStart: function (event) { console.log('start', event.file); },
  onUploadProgress: function (event) { console.log(event.progress); },
  onUploadSuccess: function (event) { console.log('done', event.result); },
  onUploadError: function (event) { console.log('failed', event.error); },
  onUploadCancel: function (event) { console.log('canceled', event.file); },
  onUploadQueued: function (event) { console.log('queued at', event.position); },
  onUploadRetry: function (event) { console.log('retry', event.nextAttempt, event.delay); }
});
```

Custom uploader contract:

```js
zidanField('#files', {
  upload(file, context) {
    // file: the File being uploaded
    // context: { file, field, formData, signal, onProgress, complete, fail }
    const xhr = new XMLHttpRequest();
    // ...or return a promise / call context.complete(result) / context.fail(error)
    context.onProgress(40);              // 0–99 while working
    fetch('/upload', { method: 'POST', body: context.formData, signal: context.signal })
      .then(res => res.ok ? res.json() : Promise.reject(res.status))
      .then(data => context.complete(data))
      .catch(err => context.fail(err));
  }
});
```

- A returned thenable resolves the upload; a non-`undefined` return value becomes the result.
- Returning nothing means *you* will call `context.complete()` / `context.fail()`.
- `context.signal` aborts when the user cancels or the field is destroyed.
- `input.files` is always authoritative; `DataTransfer` rebuilds it on remove/clear.

Methods: `getFiles()`, `getUploadState()` and `getFileState(fileOrNameOrIndex)`
(`{ file, name, size, status, progress, error, result, attempts }`),
`addFiles(files)`, `replaceFiles(files)`, `removeFile(fileOrNameOrIndex)`,
`removeFiles([fileOrNameOrIndex, …])`, `clear()`, `isUploading()`,
`whenUploaded()` (resolves all states after the queue drains), `uploadAll()`,
`uploadFile(file)`, `cancelUpload(file)`, `cancelAll()`, `retryUpload(file)`,
`retryAll()`, `setVariant(name)`, `setUploader(fnOrUrl)`, `setUploadUrl(url)`
and `setUploadOptions({ … })`.

`uploadAll()` returns the field for synchronous validation and a
`Promise<boolean>` when an async rule runs. `whenUploaded()` is the reliable way
to wait for AJAX uploads, retries and queued files.

Events: `zidan:upload-queued` `{ file, name, size, position }`,
`zidan:upload-start` `{ file, name, size }`, `zidan:upload-progress`
`{ file, name, progress }`, `zidan:upload-retry`
`{ file, name, attempt, nextAttempt, delay, error, message }`,
`zidan:upload-success` `{ file, name, result }`, `zidan:upload-error`
`{ file, name, error, message }`, `zidan:upload-cancel` `{ file, name }`,
plus the shared `zidan:change`, `zidan:remove` (`{ file, index }`) and `zidan:clear`.

Callbacks: `onUploadStart`, `onUploadProgress`, `onUploadSuccess` / `onUpload`,
`onUploadError`, `onUploadCancel`, `onUploadQueued`, `onUploadRetry`.

### AJAX transport, queue and retries

When `uploadUrl` is set, each file is sent as `FormData` with the configured
field name. `uploadParams` are appended to the URL as a query string (arrays
repeat the key), while `uploadData` and the file itself become multipart fields.
Array values in `uploadData` append repeated form keys. `uploadHeaders` may be
an object or a `(file, field) => object` function; array header values are joined
with `", "`.

The response is parsed as JSON when possible. `uploadResponsePath` selects a
nested value with dot notation (for example `data.url`); `uploadErrorPath` reads
a message from a failed body. HTTP statuses `408`, `429`, `5xx`, network errors
and timeouts are retryable. Automatic retries use `uploadRetries` and
`uploadRetryDelay`; a manual retry is available through the per-file button,
`retryUpload(file)` or `retryAll()`. Set `uploadConcurrency` to cap parallel
requests; the remaining files stay `queued` and start automatically.

```js
const field = zidanField('#files', {
  uploadUrl: 'https://httpbin.org/post',
  uploadMethod: 'POST',
  uploadParams: { demo: 'zidan-form' },
  uploadData: { source: 'demo' },
  uploadHeaders: { 'X-Demo': 'file-upload' },
  uploadTimeout: 30000,
  uploadRetries: 1,
  uploadConcurrency: 2,
  uploadResponsePath: 'url',
  autoUpload: false
});

field.uploadAll();
const states = await field.whenUploaded();
```

A custom `uploadHandler` still runs instead of XHR and keeps the same queue,
retry, cancel and `whenUploaded()` behaviour.

### Browser-side image downscale

Set `downscale: true` to resize images before any uploader runs. The default
caps the longest edge at 1920 px and re-encodes as JPEG (PNG stays PNG) at
quality 0.85, skipping files that are already small enough.

```js
zidanField('#avatar', {
  downscale: { maxWidth: 800, maxHeight: 800, quality: 0.8, maxBytes: 300 * 1024 },
  uploadUrl: '/api/avatar'
});

// standalone helper
const smaller = await ZidanForm.downscaleImage(file, { maxWidth: 1280 });
```

The compressed file keeps the original file's upload state row, name and
FormData field. If the browser has no canvas support, or the resized image would
be larger than the original, the original file is uploaded unchanged.

## Select options

`ZidanSelect` keeps its full 1.x option set.

### Core

| Option | Data attribute | Default | Description |
| --- | --- | --- | --- |
| `mode` | `data-zidan-select`, `data-zidan-mode` | `select` | `select`, `combobox`, `tags`. |
| `layout` | `data-zidan-layout` | `classic-clean` | Five select layouts (see theming doc). |
| `framework` | `data-zidan-framework` | `auto` | `auto`, `none`, `bootstrap`, `tailwind`, `bulma`, `foundation`; `themeFramework` is a deprecated alias, `vanilla` behaves like `none`. |
| `theme` | `data-zidan-theme` | `default` | Colour preset; `auto` follows `prefers-color-scheme` (see the search & scale section). |
| `id` | — | generated | Root id prefix. |
| `name` | `data-zidan-name` | native name | Name for hidden mirror input in mount mode. |
| `disabled` | `data-zidan-disabled` | native | Mirrors the native `disabled`. |
| `required` | `data-zidan-required` | native | Mirrors native `required`; mount mode gets a submit guard. |
| `validation` | `data-zidan-validation` | `null` | `valid`  /  `invalid`. |
| `scrollbar` | `data-zidan-scrollbar` | `default` | `default`, `thin`, `fancy`, `hover`, `hidden`. |
| `customClasses` | — | `{}` | Map of `root/control/input` → class names. |

### Data

| Option | Data attribute | Description |
| --- | --- | --- |
| `options` | — | Array of strings or `{value,label,disabled,group}`. |
| `suggestions` | — | Tags suggestions. |
| `value` | — | Initial value(s). |
| `label` | `data-zidan-label` | Floating label text. An author `<label>` for the same control is hidden while the field is enhanced and restored by `destroy()`. |
| `ariaLabel` | `data-zidan-aria-label` | Accessible name for the generated combobox input; defaults to `label`. |
| `placeholder` | `data-zidan-placeholder` | Trigger placeholder. |

### Behaviour

| Option | Data attribute | Default | Description |
| --- | --- | --- | --- |
| `multiple` | `data-zidan-multiple` | from `multiple` | Multi-select. |
| `searchable` | `data-zidan-searchable` | `true` except plain select | Type-to-filter. With `searchable: false` in `select` mode the text field is `readOnly`, so typing can never filter or hide the list — open it with a click, `Space`, `Enter` or `↓`. |
| `clearable` | `data-zidan-clearable` | `false` | Clear button. |
| `closeOnSelect` | `data-zidan-close-on-select` | single: `true` | Close after choosing; defaults to open for multi-select and tags. |
| `maxDropdownHeight` | — | `280` | Listbox max height in px. |
| `noResultsText` | — | `No results found` | Empty search message. |
| `emptyText` | — | `No options` | Empty source message. |
| `loadingText` | — | `Searching…` | Async loading message. |
| `clearText` | — | `Clear selection` | Clear button label. |
| `requiredText` | — | `Please select an option.` | Message shown when a required select blocks submit. |

### Combobox / async

| Option | Default | Description |
| --- | --- | --- |
| `fetchOptions(query, signal, context)` | — | Return an array of items, or a page `{ items, hasMore }` (or `{ items, total }`). `signal` aborts stale requests; `context` is `{ page, pageSize, append, instance }`, with a zero-based `page` (`0` is the first request). |
| `fetchPageSize` | `0` | Page size handed to `fetchOptions`. `0` keeps the legacy single-request behaviour. |
| `fetchUrl` | `null` | **Declarative AJAX.** GET this URL and the select builds its own `fetchOptions` — no JavaScript needed. Attribute: `data-zidan-fetch-url`. |
| `fetchQueryParam` | `'q'` | Query-string parameter that receives the search term (`''` omits it). |
| `fetchPageParam` | `'page'` | 1-based page number sent with every request (`''` omits it). |
| `fetchSkipParam` | `null` | Send `skip = page × pageSize` instead of `fetchPageParam`, for APIs that page by offset (dummyjson, Laravel, many REST APIs). |
| `fetchPageSizeParam` | `'limit'` | Parameter that receives `fetchPageSize`. |
| `fetchParams` | `null` | Extra query parameters merged into every request. Attribute: `data-zidan-fetch-params='{"tenant":"north"}'`. Values are stringified; `null`/`undefined` keys are skipped. |
| `fetchBody` | `null` | Body for `POST`/`PUT`/`PATCH` requests. Objects and arrays serialise to JSON and add `Content-Type: application/json` unless you supplied one; strings are sent unchanged. Ignored for `GET`/`HEAD`. Attribute: `data-zidan-fetch-body='{"query":"phone"}'`. |
| `fetchItemsPath` | `null` | Dot path to the array of rows in the JSON body (`products`, `data.items`). Without it the plugin looks for `items`, `data`, `results`, `options`, `rows`, `products` or `records`. |
| `fetchTotalPath` | `null` | Dot path to the total row count; with `fetchPageSize` it decides `hasMore`. Falls back to a top-level `total`. |
| `fetchHasMorePath` | `null` | Dot path to a boolean instead of a count. |
| `fetchMethod` | `'GET'` | HTTP method for `fetchUrl`; attribute: `data-zidan-fetch-method`. Pair with `fetchBody` for a JSON search endpoint. |
| `fetchHeaders` | `null` | JSON object of request headers; attribute: `data-zidan-fetch-headers='{"X-Tenant":"north"}'`. |
| `fetchCredentials` | `'same-origin'` | `omit`, `same-origin` or `include`; attribute: `data-zidan-fetch-credentials`. |
| `autoLoadMore` | `true` | Scrolling near the dropdown bottom fetches the next page automatically. |
| `loadMoreText` | `Load more` | Label of the footer button rendered while `hasMore` is true. |
| `cacheResults` | `true` | Cache pages per query + page. Clear with `select.clearCache()`. |
| `onLoadMore` | — | Called when a follow-up page starts loading: `{ page, query, instance }`. `page` is zero-based (`1` is the second request); only the declarative `fetchPageParam` is converted to a one-based request value. |
| `debounce` | `250` | Async debounce in ms. |
| `minChars` | `0` | Characters before fetching. |
| `allowFreeText` | tags: `true`; other modes: `false` | Allow values not in the list. |
| `searchValues` | `true` | Match against values as well as labels. |

Remote results are **not** filtered again on the client, so a server that already applied
the query is never double-filtered. Use `renderOption` for custom rows; keep values stable
across pages so the merge can de-duplicate them.

```js
const users = zidanSelect('#owner', {
  mode: 'combobox',
  fetchPageSize: 20,
  fetchOptions: async (query, signal, { page, pageSize }) => {
    const res = await fetch('/api/users?q=' + encodeURIComponent(query)
      + '&page=' + page + '&size=' + pageSize, { signal });
    const data = await res.json();
    return {
      items: data.rows.map(u => ({ value: u.id, label: u.name })),
      hasMore: data.page + 1 < data.pages
    };
  },
  onLoadMore: ({ page }) => console.log('loaded page', page)
});

users.loadMore();                 // manual next page
users.hasMoreResults();           // boolean
users.getAsyncState();            // { query, page, hasMore, loading, fetchingMore, error }
users.refreshOptions();           // clears the cache and refetches page 0
users.clearCache();               // drop cached pages only
```

`fetchOptions` may also reject: an initial failure shows an error state and
`getAsyncState().error` keeps the message; call `refreshOptions()` to retry. If an appended page
fails, the rows already loaded stay visible and the footer shows the error; clicking it retries.
Appended fetches emit `zidan:load-more` with `{ page, query }`; failures emit the usual
`zidan:error`.

The cache size is global: `ZidanSelect.cacheLimit = 50` pages (least-recently-used eviction).

### AJAX from markup only

One URL is enough to turn a combobox into a remote search. The plugin sends the query, page
and page size, reads the rows out of the JSON, and keeps every other behaviour (debounce,
abort, cache, load-more, errors) identical to a hand-written `fetchOptions`.

```html
<select id="product" name="product"
        data-zidan-select="combobox"
        data-zidan-fetch-url="/api/products/search"
        data-zidan-fetch-items-path="data.items"
        data-zidan-fetch-total-path="data.total"
        data-zidan-fetch-skip-param="skip"
        data-zidan-fetch-params='{"tenant":"north"}'
        data-zidan-fetch-page-size="20">
</select>
```

That markup calls `GET /api/products/search?q=…&limit=20&skip=0&tenant=north`, then `skip=20`
for the next page, and stops when `skip + limit >= data.total`. Rows map automatically:
`value` / `label`, or `id` / `slug` / `code` for the value and `name` / `title` / `full_name`
for the label. A live page with both modes, against a real API and a static JSON file, ships as
[`ajax.html`](https://akhtar1985.github.io/zidan-select/ajax.html).

For an endpoint that expects a JSON search body, keep the same declarative setup and add a
method, params and body — no `fetchOptions` function required:

```html
<select id="order" name="order"
        data-zidan-select="combobox"
        data-zidan-fetch-url="/api/orders/search"
        data-zidan-fetch-method="POST"
        data-zidan-fetch-params='{"scope":"open"}'
        data-zidan-fetch-body='{"status":["open","paid"]}'
        data-zidan-fetch-items-path="rows"
        data-zidan-fetch-total-path="total">
</select>
```

`POST /api/orders/search?q=…&scope=open` is sent with
`Content-Type: application/json` and the JSON body. Use the
[`api.html`](https://akhtar1985.github.io/zidan-select/api.html) request lab to inspect the exact
URL, headers and body the plugin builds before pointing it at your own endpoint.

### Tags

| Option | Data attribute | Default |
| --- | --- | --- |
| `maxTags` | `data-zidan-max-tags` | `Infinity` |
| `minTagLength` | `data-zidan-min-tag-length` | `1` |
| `maxTagLength` | `data-zidan-max-tag-length` | `Infinity` |
| `reorderable` | `data-zidan-reorderable` | `false` |
| `editable` | `data-zidan-editable` | `false` |
| `caseSensitive` | `data-zidan-case-sensitive` | `false` |
| `allowFreeText` | `data-zidan-allow-free-text` | `true` |
| `delimiters` | — | `[',']` |
| `commitOnTab` / `commitOnBlur` | — | `false` |
| `valueDelimiter` | — | `,` |

With `reorderable: true` a chip can be dragged with the mouse or moved with
<kbd>Alt</kbd> + <kbd>←</kbd>/<kbd>→</kbd> while it has focus. With `editable: true`, double-click a
chip (or press <kbd>F2</kbd>) to rename its label in place; <kbd>Enter</kbd> saves and
<kbd>Esc</kbd> cancels. Both changes keep the native `<option>` label in sync and emit
`zidan:tag-move` / `zidan:tag-edit`.

With `allowFreeText: false` a tag you type must match an option or a `suggestions` entry by
value or label (`caseSensitive` respected). Anything else is rejected: no tag is added and the
control shows `"…" is not in the list.` through the tag error slot. Leave the option at its
`true` default for free-form tags.

### Rendering hooks

| Option | Signature |
| --- | --- |
| `filterOption(item, query)` | return boolean |
| `renderOption(item, context)` | HTML string or element; `context` is `{ index, selected, active, query, instance }`. |
| `renderSelected(item, context)` | HTML string or element; `context` is `{ index, instance }`. |
| `renderTag(item, context)` | HTML string or element; `context` is `{ index, instance, disabled }`. |
| `validateTag(tag, tags, context)` | boolean or message string; `tag` is the formatted string, `tags` is the current tag list. |
| `formatTag(tag, context)` | display string; `context` is `{ instance, tags }`. |

### Select callbacks

| Callback | Payload |
| --- | --- |
| `onInit` | `{ instance, mode, value }` |
| `onChange` | `{ instance, value, previousValue? }` |
| `onSelect` | `{ instance, value, item }` |
| `onDeselect` | `{ instance, value, previousValue, item }`; user-driven multi-select removal only. |
| `onOpen` / `onClose` | `{ instance }` |
| `onTagAdd` | `{ instance, tag, value }` |
| `onTagRemove` | `{ instance, tag, value }` |
| `onTagMove` | `{ instance, tag, from, to, value }` |
| `onTagEdit` | `{ instance, tag, label, previousLabel, index }` |
| `onLoadMore` | `{ instance, page, query }`; `page` is zero-based. |
| `onError` | `{ instance, message, error?, callback? }`; fetch failures include `error`, and callback exceptions include `error` plus the callback name. |

Every callback receives a single payload object.

### Large lists, search quality and locales

#### Virtual window

Local lists with hundreds of rows render only the visible slice. Windowing is on by default
(`virtual: 'auto'`, from 150 rows) and skipped for grouped lists, custom `renderOption` renderers
and paged results, where row heights or extras change per row.

```js
zidanSelect('#city', { virtual: 'auto', virtualThreshold: 150, itemHeight: 38 });
```

- `virtual: 'auto'` (the default) windows once the filtered list reaches `virtualThreshold`;
  `true` always windows, `false` disables it, a number sets the threshold directly.
- `itemHeight` fixes the row height used for spacer math. Leave `0` to measure the first row.
- Rows keep `aria-setsize` / `aria-posinset`; keyboard `Home`, `End`, `↑`, `↓` and type-ahead
  scroll the window and keep `aria-activedescendant` on the active row.
- The dropdown must have a measured height (it opens with `maxDropdownHeight`); a hidden or
  zero-height list falls back to full rendering.

#### Accents and highlights

```js
zidanSelect('#city', { accentInsensitive: true, highlightMatches: true });
```

`accentInsensitive` (default `true`) folds diacritics in both the query and the option label/value,
so `cafe` finds `Café` and `zurich` finds `Zürich`. Set it to `false` for exact matching.
`highlightMatches` wraps the matched slice in `<mark class="zs-match">`; `--zs-match-bg` themes it.

#### Type-ahead

Selects that are not searchable are read-only, but printable keys still jump like a native
`<select>`: the buffer expires after `typeAheadTimeout` (default `600` ms), repeating the same
letter cycles through options starting with it, and `typeAhead: false` disables the behaviour.

#### Locales

```js
zidanSelect('#city', { locale: 'fr' });
ZidanSelect.locales.nl = { emptyText: 'Geen opties', noResultsText: 'Geen resultaten' };
```

Bundled packs: `en`, `es`, `fr`, `de`, `ar`. Pass a locale name or a partial pack; a pack only
fills values you have not overridden (including `requiredText` and the default placeholder).
`<html lang="…">` selects the pack automatically when `locale` is unset, and the root gets a
matching `lang` attribute. `ZidanForm.locales` is the same object, so registrations are global
and take effect for instances created afterwards.

#### Theme auto

```js
zidanSelect('#city', { theme: 'auto' });   // or data-zidan-theme="auto"
```

`auto` resolves to `dark` when `prefers-color-scheme: dark` matches and `default` otherwise. A
single shared `matchMedia` listener updates every auto root when the OS setting changes;
`setTheme('auto')` re-arms it and destroying the instance unregisters it. `ZidanForm.themes`
includes `auto`.

#### Option groups and getTags

Options with `group` render `<div role="group" aria-labelledby="…">` wrappers with a
`.zs-group-label` header, so the listbox exposes the grouping instead of flattening it. In
`tags` mode `getTags()` returns the tag **values** (`string[]`), matching its declaration.

### Every select option in one object

Copy the block, delete what you do not need. Values reflect the combobox shown, except the
tag-only section, which reflects tags mode; clauses that change the shape of the result
(options, value, callbacks) are commented out.

```js
const picker = zidanSelect('#mymov', {
  /* Core */
  mode: 'combobox',                 // 'select' | 'combobox' | 'tags' (default 'select')
  layout: 'classic-clean',          // 5 select layouts, see theming.md
  framework: 'none',                // 'auto' | 'none' | 'bootstrap' | 'tailwind' | 'bulma' | 'foundation'
  themeFramework: 'none',           // deprecated alias of framework, kept for compatibility
  theme: 'default',                 // 'default' | 'modern' | 'minimal' | 'dark' | 'glass'
  // id: 'mymov',                   // root id prefix; leave unset for class targets
  // name: 'movie',                 // defaults to the native name
  disabled: false,
  required: false,
  validation: null,                 // 'valid' | 'invalid' | null
  scrollbar: 'default',             // 'default' | 'thin' | 'fancy' | 'hover' | 'hidden'
  customClasses: { root: '', control: '', input: '' },

  /* Data — omit to use the native <option>s */
  // options: [
  //   { value: 'inception', label: 'Inception' },
  //   { value: 'dune', label: 'Dune', group: 'Villeneuve' },
  //   { value: 'arrival', label: 'Arrival', disabled: true }
  // ],
  // suggestions: ['Interstellar', 'Oppenheimer'],
  // value: 'inception',            // string, or array for multiple/tags
  label: 'Movie',
  ariaLabel: 'Choose a movie',
  placeholder: 'Search a movie…',

  /* Behaviour */
  multiple: false,                  // mirrors native multiple by default
  searchable: true,                 // false in plain 'select' mode
  clearable: true,
  closeOnSelect: true,              // single mode
  maxDropdownHeight: 280,           // px
  noResultsText: 'No results found',
  emptyText: 'No options',
  loadingText: 'Searching…',
  clearText: 'Clear selection',
  requiredText: 'Please select an option.',

  /* Search quality, scale & language */
  accentInsensitive: true,          // "cafe" matches "Café"
  highlightMatches: false,          // wrap the matched slice in <mark class="zs-match">
  typeAhead: true,                  // printable keys jump in a non-searchable select
  typeAheadTimeout: 600,            // ms before the type-ahead buffer resets
  virtual: 'auto',                  // 'auto' (default) | true | false | number (threshold)
  virtualThreshold: 150,            // 'auto' threshold, in options
  itemHeight: 0,                    // fixed virtual row height; 0 measures the first row
  locale: null,                     // 'en' | 'es' | 'fr' | 'de' | 'ar' or a custom pack

  /* Combobox / async */
  // fetchOptions: function (query, signal, context) {
  //   return fetch('/api/movies?q=' + encodeURIComponent(query) + '&page=' + context.page, { signal: signal })
  //     .then(function (response) { return response.json(); }); // items[] or { items, hasMore }
  // },
  fetchPageSize: 0,                 // >0 enables paged responses, load-more and scroll auto-load
  fetchUrl: null,                   // declarative AJAX endpoint; no fetchOptions needed
  fetchQueryParam: 'q',             // '' omits the search parameter
  fetchPageParam: 'page',           // 1-based; '' omits it
  fetchSkipParam: null,             // e.g. 'skip' sends page × fetchPageSize
  fetchPageSizeParam: 'limit',      // '' omits the page-size parameter
  fetchParams: null,                // extra query params, e.g. { tenant: 'north' }
  fetchBody: null,                  // POST/PUT/PATCH body; objects serialise to JSON
  fetchItemsPath: null,             // e.g. 'data.items'; common array names are auto-detected
  fetchTotalPath: null,             // row count used to calculate hasMore
  fetchHasMorePath: null,           // boolean path used instead of a total
  fetchMethod: 'GET',
  fetchHeaders: null,               // e.g. { Authorization: 'Bearer …' }
  fetchCredentials: 'same-origin',  // 'omit' | 'same-origin' | 'include'
  autoLoadMore: true,
  cacheResults: true,               // ZidanSelect.cacheLimit = 50 pages, LRU
  loadMoreText: 'Load more',
  debounce: 250,                    // ms
  minChars: 0,
  searchValues: true,               // match labels and values

  /* Tags (mode: 'tags') */
  maxTags: Infinity,
  minTagLength: 1,
  maxTagLength: Infinity,
  reorderable: false,               // drag chips or Alt+Arrow to reorder
  editable: false,                  // double-click / F2 renames a tag
  caseSensitive: false,
  allowFreeText: true,              // tags default; combobox/select default false
  delimiters: [','],
  commitOnTab: false,
  commitOnBlur: false,
  valueDelimiter: ',',

  /* Rendering hooks */
  // filterOption: function (item, query) { return item.label.toLowerCase().includes(query.toLowerCase()); },
  // renderOption: function (item, context) {
  //   return (context.selected ? '✓ ' : '') + item.label;
  // },
  // renderSelected: function (item, context) { return '◉ ' + item.label; },
  // renderTag: function (item, context) { return String(item.label).toUpperCase(); },
  // validateTag: function (tag, tags, context) { return tag.length <= 24 || 'Use 24 characters or fewer'; },
  // formatTag: function (tag, context) { return tag.toUpperCase(); },

  /* Callbacks */
  onInit: function (event) { console.log('init', event.instance); },
  onChange: function (event) { console.log('value', event.value); },
  // onSelect: function (event) { console.log('selected', event.item); },
  // onOpen: function (event) { console.log('opened', event.instance); },
  // onClose: function (event) { console.log('closed', event.instance); },
  // onTagAdd: function (event) { console.log('tag added', event.tag); },
  // onTagRemove: function (event) { console.log('tag removed', event.tag); },
  // onLoadMore: function (event) { console.log('loading page', event.page); },
  // onError: function (event) { console.log('error', event.message); }
});
```

Methods for paged data: `loadMore()`, `hasMoreResults()`, `getAsyncState()`,
`refreshOptions()`, `clearCache()`.

Data attributes remain available as a 1:1 fallback; the tables above list the matching
`data-zidan-*` name for each option, and `data-zidan-options` accepts any literal-value subset
as JSON.

### DOM data attributes

`data-zidan-select`, `data-zidan-mode`, `data-zidan-layout`, `data-zidan-framework`,
`data-zidan-theme`, `data-zidan-placeholder`, `data-zidan-label`, `data-zidan-aria-label`,
`data-zidan-name`, `data-zidan-required`, `data-zidan-multiple`, `data-zidan-searchable`,
`data-zidan-clearable`, `data-zidan-close-on-select`, `data-zidan-disabled`,
`data-zidan-allow-free-text`, `data-zidan-max-tags`, `data-zidan-min-tag-length`,
`data-zidan-max-tag-length`, `data-zidan-case-sensitive`, `data-zidan-validation`,
`data-zidan-scrollbar`, `data-zidan-accent-insensitive`, `data-zidan-highlight-matches`,
`data-zidan-type-ahead`, `data-zidan-type-ahead-timeout`, `data-zidan-virtual`,
`data-zidan-virtual-threshold`, `data-zidan-item-height`, `data-zidan-locale`,
`data-zidan-fetch-url`, `data-zidan-fetch-method`,
`data-zidan-fetch-headers`, `data-zidan-fetch-credentials`, `data-zidan-fetch-query-param`,
`data-zidan-fetch-page-param`, `data-zidan-fetch-skip-param`,
`data-zidan-fetch-page-size`, `data-zidan-fetch-page-size-param`, `data-zidan-fetch-items-path`,
`data-zidan-fetch-total-path`, `data-zidan-fetch-has-more-path`, and the JSON escape hatch
`data-zidan-options` (any JS option that takes a literal value). Marker classes:
`zidan-select`, `zidan-field`, `zidan-form`.

## Defaults

```js
ZidanForm.themes          // ['default','modern','minimal','dark','glass']
ZidanForm.frameworks      // ['auto','none','vanilla','bootstrap','tailwind','bulma','foundation']; vanilla = none
ZidanForm.fieldLayouts    // ['stacked','inline','card','compact','floating','outlined']
ZidanForm.variants        // { checkbox, switch, radio, file, range } accepted names
ZidanForm.stepperModes    // ['stacked','split','inline']
ZidanForm.phoneFormats    // ['national','international','e164']
ZidanForm.phoneCountries  // { US: { dial, mask, groups, min, max }, … }
ZidanForm.icons           // live icon registry (name → SVG markup)
ZidanForm.messages        // default validation messages
ZidanSelect.layouts       // five select layouts
ZidanSelect.scrollbars    // ['default','thin','fancy','hover','hidden']
ZidanSelect.icons         // live icon registry (also available in the select-only build)
ZidanSelect.registerIcon(name, markup)
```

`themes` and `fieldLayouts` are live arrays, so `ZidanForm.themes.push('brand')` registers a
custom preset that `theme` / `setTheme()` will accept (register before initialising fields).

`grid` is not a field layout value: add `class="zs-form-grid"` to the wrapper (and `zs-full`
to any field that should span the row) rather than putting it on a single field.

## Instance methods

### Fields

| Method | Description |
| --- | --- |
| `getValue()` | Text/textarea value, checked value, radio value or selected files. |
| `setValue(v)` | Writes to the native control and re-renders. |
| `update()` / `refresh()` | Re-read native state (checked, disabled, validity, value). |
| `validationTargets()` | Native element(s) whose constraints are mirrored. |
| `setValidation('valid' / 'invalid' / null)` | Mirrors state to classes and `aria-invalid`. A public `'invalid'` call survives `update()` / `refresh()` and internal mirrors; user input/change/blur, value helpers that dispatch `change`, a non-empty select value, or another public state call clears/replaces it. |
| `getValidation()` | Current validation state. |
| `setError(message)` / `clearError()` | Set or clear the rendered error and invalid state. |
| `checkAsync()` | Promise resolving to the custom-rule result; runs pending state and stale guards. |
| `validate()` | Promise resolving to overall validity after native and custom rules. |
| `isPending()` | Whether an async rule is currently running. |
| `setTheme(name)`, `setFramework(name)`, `setLayout(name)`, `setScrollbar(name)` | Scoped restyling; an unknown value is ignored with a `console.warn` and the current setting is kept. |
| `destroy()` | Restores the original DOM and removes every listener. |

Checkbox adds `setIndeterminate(bool)`, `setChecked(bool)` and `isChecked()`.

Text inputs add `stepUp(times?)`, `stepDown(times?)`, `setStepper(bool)`,
`getPhoneCountry()`, `setPhoneCountry(iso)`, `setPhoneFormat(format)`, `formatPhone(value?)`,
`getUnmaskedValue()`, `refreshAutogrow()` and `openPicker()` / `showPicker()`.

Fields are enhanced in place: the generated wrapper is inserted next to the original element,
so the element needs a parent node before `zidanField()`, `initZidanForms()` or auto-init
reaches it. A node built with `document.createElement()` throws until it is appended.

File adds `getFiles()`, `getUploadState()`, `getFileState()`, `addFiles()`,
`replaceFiles()`, `removeFile()`, `removeFiles()`, `clear()`, `setVariant()`,
`setUploader()`, `setUploadUrl()`, `setUploadOptions()`, `uploadAll()`, `uploadFile()`,
`isUploading()`, `whenUploaded()`, `cancelUpload()`, `cancelAll()`, `retryUpload()` and
`retryAll()`.

### Select

`open()`, `close()`, `toggle()`, `isOpen()`, `getValue()`, `setValue(value, config?)`,
`clear(config?)`, `setOptions(items)`, `addTag()`, `removeTag()`, `getTags()`, `enable()`,
`disable()`, `setTheme()`, `setLayout()`, `setFramework()`, `setScrollbar()`, `setValidation()`,
`refresh()`, `loadMore()`, `hasMoreResults()`, `getAsyncState()`, `refreshOptions()`,
`clearCache()`, `on(event, handler)`, `off(event, handler)`, `announce(message)`, `destroy()`.

Static select helpers: `ZidanSelect.get(target)` returns the instance for a native select,
`ZidanSelect.destroy(scope?)` restores only the selects inside a document/element/selector and
returns the count, and `ZidanSelect.destroyAll()` covers the whole document. Field teardown for
a subtree is `ZidanForm.destroy(scope?)`; see [Form-level helpers](#form-level-helpers).

Multiple helpers: `getSelectedItems()`, `selectAll(config?)`, `deselectAll(config?)`,
`toggleAll(config?)` and `areAllSelected()`. They cover every non-disabled option (not only
the rows matching the current search) and accept `{ silent: true }` like `setValue`.
Tag helpers: `moveTag(from, to)` and `editTag(tagOrIndex, label)` return a boolean and keep
the native options in sync.

`setValue(value, config?)` and `clear(config?)` take `{ silent: true }`, which updates the
value, the native `<select>` and the rendered control without emitting `zidan:change` or
calling `onChange`.

## Form-level helpers

`ZidanForm.serialize(form, options?)` returns an object built from `FormData`: repeated names
become arrays and file inputs are skipped unless `{ files: true }`.

`ZidanForm.validate(form, options?)` resolves `true`/`false` after every enhanced field's
`validate()` and the native form constraints run. It focuses the first invalid control (set
`{ focus: false }` to skip) and dispatches `zidan:validate` with `{ valid, form, fields }`.

```js
const form = document.querySelector('#signup');
const data = ZidanForm.serialize(form);
if (await ZidanForm.validate(form)) {
  await fetch('/signup', { method: 'POST', body: JSON.stringify(data) });
}
```

`ZidanForm.destroy(scope?)` restores only the fields and selects inside a document,
element or selector and returns the number of instances removed. It is the recommended cleanup
for component frameworks because a route or modal only owns its own subtree. With no argument it
covers the document, like `destroyAll()`.

`ZidanForm.mask(value, pattern)`, `ZidanForm.unmask(value)` and
`ZidanForm.downscaleImage(file, options)` are also available as standalone helpers.

## Events

Removing an already-selected option from a multi-select (the option row or its chip)
emits `zidan:deselect` and then `change`; a tag removed from a tag field emits
`zidan:tag-remove` and `change`. Programmatic `setValue()`, `clear()` and
`deselectAll()` do not emit `deselect`: it reports user intent only.

| Event | Detail |
| --- | --- |
| `zidan:init` | `{ instance, kind  /  mode, ... }` |
| `zidan:change` | `{ instance, value, previousValue? }`, `{ checked }`, `{ files }` |
| `zidan:input` | `{ instance, value }` (text/range) |
| `zidan:validation` | `{ instance, state, message? }` |
| `zidan:async-validation` | `{ instance, valid, message, error? }` |
| `zidan:open` / `zidan:close` | `{ instance }` (select) |
| `zidan:select` | `{ instance, value, item }` (select) |
| `zidan:deselect` | `{ instance, value, previousValue, item }` (multi-select user removal) |
| `zidan:no-results` | `{ instance, query }` (select) |
| `zidan:tag-add` / `zidan:tag-remove` | `{ instance, tag, value }` (select tags) |
| `zidan:tag-move` | `{ instance, tag, from, to, value }` (select tags) |
| `zidan:tag-edit` | `{ instance, tag, label, previousLabel, index }` (select tags) |
| `zidan:load-more` | `{ instance, page, query }` (select pagination) |
| `zidan:reveal` | `{ instance, visible }` (password) |
| `zidan:remove` | `{ instance, file, index? }` (file upload) |
| `zidan:step` | `{ instance, value, direction, step }` (number stepper) |
| `zidan:phone-country` | `{ instance, country }` |
| `zidan:phone-format` | `{ instance, format }` |
| `zidan:icon-click` | `{ instance, icon, position }` |
| `zidan:picker` | `{ instance, type }` |
| `zidan:upload-start` | `{ instance, file, name, size }` |
| `zidan:upload-progress` | `{ instance, file, name, progress }` |
| `zidan:upload-queued` | `{ instance, file, name, size, position }` |
| `zidan:upload-retry` | `{ instance, file, name, attempt, nextAttempt, delay, error, message }` |
| `zidan:upload-success` | `{ instance, file, name, result }` |
| `zidan:upload-error` | `{ instance, file, name, error, message }` |
| `zidan:upload-cancel` | `{ instance, file, name }` |
| `zidan:clear` | `{ instance }` |
| `zidan:destroy` | `{ instance }` |
| `zidan:validate` | `{ valid, form, fields }` on the `<form>` after `ZidanForm.validate()` |
| `zidan:error` | `{ error, message?, callback?, instance }` |


## Complete option type index

This index is the exhaustive type/default view behind the task-oriented tables above. Types and defaults are taken from the runtime and `zidan-form.d.ts`; a value in the *Supported values / notes* column is descriptive, not a runtime enum. Callback rows use the function signature as their value.

### Select options (86)

| Option | Type | Default | Supported values / notes |
| --- | --- | --- | --- |
| `accentInsensitive` | `boolean` | `true` | true  /  false |
| `allowFreeText` | `boolean` | `true` | true  /  false |
| `ariaLabel` | `string` | `null` | string (free-form) |
| `autoLoadMore` | `boolean` | `true` | true  /  false |
| `cacheResults` | `boolean` | `true` | true  /  false |
| `caseSensitive` | `boolean` | `false` | true  /  false |
| `clearable` | `boolean` | `false` | true  /  false |
| `clearText` | `string` | `'Clear selection'` | string (free-form) |
| `closeOnSelect` | `boolean  /  null` | `null` | true  /  false |
| `commitOnBlur` | `boolean` | `false` | true  /  false |
| `commitOnTab` | `boolean` | `false` | true  /  false |
| `customClasses` | `{ [key: string]: string }` | `{}` | { [key: string]: string } |
| `debounce` | `number` | `250` | number |
| `delimiters` | `string[]` | `[',']` | string (free-form) |
| `disabled` | `boolean` | `false` | true  /  false |
| `editable` | `boolean` | `false` | true  /  false |
| `emptyText` | `string` | `'No options'` | string (free-form) |
| `fetchBody` | `Record<string, unknown>  /  unknown[]  /  string  /  null` | `null` | array |
| `fetchCredentials` | `RequestCredentials` | `'same-origin'` | RequestCredentials |
| `fetchHasMorePath` | `string  /  null` | `null` | string (free-form) |
| `fetchHeaders` | `Record<string, string>  /  null` | `null` | object / function as declared |
| `fetchItemsPath` | `string  /  null` | `null` | string (free-form) |
| `fetchMethod` | `string` | `'GET'` | string (free-form) |
| `fetchOptions` | `FetchOptions  /  null` | `null` | object / function as declared |
| `fetchPageParam` | `string` | `'page'` | string (free-form) |
| `fetchPageSize` | `number` | `0` | number |
| `fetchPageSizeParam` | `string` | `'limit'` | string (free-form) |
| `fetchParams` | `Record<string, string  /  number  /  boolean  /  null  /  undefined>  /  null` | `null` | object / function as declared |
| `fetchQueryParam` | `string` | `'q'` | string (free-form) |
| `fetchSkipParam` | `string  /  null` | `null` | string (free-form) |
| `fetchTotalPath` | `string  /  null` | `null` | string (free-form) |
| `fetchUrl` | `string  /  null` | `null` | string (free-form) |
| `filterOption` | `function` | `null` | object / function as declared |
| `formatTag` | `function` | `null` | object / function as declared |
| `framework` | `string  /  Framework` | `'auto'` | auto  /  none  /  vanilla  /  bootstrap  /  tailwind  /  bulma  /  foundation |
| `highlightMatches` | `boolean` | `false` | true  /  false |
| `id` | `string` | `null` | string (free-form) |
| `itemHeight` | `number` | `0` | number |
| `label` | `string  /  null` | `null` | string (free-form) |
| `layout` | `string  /  SelectLayout  /  FieldLayout` | `'classic-clean'` | stacked  /  inline  /  compact  /  floating  /  outlined  /  card / five select layouts |
| `loadingText` | `string` | `'Searching…'` | string (free-form) |
| `loadMoreText` | `string` | `'Load more'` | string (free-form) |
| `locale` | `SelectLocale  /  string  /  null` | `null` | SelectLocale  /  string  /  null |
| `maxDropdownHeight` | `number` | `280` | number |
| `maxTagLength` | `number` | `Infinity` | number |
| `maxTags` | `number` | `Infinity` | number |
| `minChars` | `number` | `0` | number |
| `minTagLength` | `number` | `1` | number |
| `mode` | `SelectMode` | `null` | select  /  combobox  /  tags |
| `multiple` | `boolean` | `false` | true  /  false |
| `name` | `string` | `null` | string (free-form) |
| `noResultsText` | `string` | `'No results found'` | string (free-form) |
| `onChange` | `function` | `null` | object / function as declared |
| `onClose` | `function` | `null` | object / function as declared |
| `onDeselect` | `function` | `null` | object / function as declared |
| `onError` | `function` | `null` | object / function as declared |
| `onInit` | `function` | `null` | object / function as declared |
| `onLoadMore` | `function` | `null` | object / function as declared |
| `onOpen` | `function` | `null` | object / function as declared |
| `onSelect` | `function` | `null` | object / function as declared |
| `onTagAdd` | `function` | `null` | object / function as declared |
| `onTagEdit` | `function` | `null` | object / function as declared |
| `onTagMove` | `function` | `null` | object / function as declared |
| `onTagRemove` | `function` | `null` | object / function as declared |
| `options` | `SelectItemInput[]  /  SelectItemInput[]  /  null  /  SelectOptions  /  FieldOptions` | `null` | array |
| `placeholder` | `string  /  null` | `null` | string (free-form) |
| `renderOption` | `function` | `null` | object / function as declared |
| `renderSelected` | `function` | `null` | object / function as declared |
| `renderTag` | `function` | `null` | object / function as declared |
| `reorderable` | `boolean` | `false` | true  /  false |
| `required` | `boolean  /  string` | `false` | true  /  false |
| `requiredText` | `string` | `'Please select an option.'` | string (free-form) |
| `scrollbar` | `Scrollbar` | `'default'` | default  /  thin  /  fancy  /  hover  /  hidden |
| `searchable` | `boolean` | `null` | true  /  false |
| `searchValues` | `boolean` | `true` | true  /  false |
| `suggestions` | `SelectItemInput[]  /  null` | `null` | array |
| `theme` | `Theme  /  string` | `'default'` | default  /  modern  /  minimal  /  dark  /  glass  /  auto |
| `themeFramework` | `Framework` | `'auto'` | auto  /  none  /  vanilla  /  bootstrap  /  tailwind  /  bulma  /  foundation |
| `typeAhead` | `boolean` | `true` | true  /  false |
| `typeAheadTimeout` | `number` | `600` | number |
| `validateTag` | `function` | `null` | object / function as declared |
| `validation` | `ValidationState` | `null` | valid  /  invalid  /  null |
| `value` | `string  /  number  /  unknown  /  SelectItem[]  /  string  /  string[]  /  null` | `null` | string (free-form) |
| `valueDelimiter` | `string` | `','` | string (free-form) |
| `virtual` | `boolean  /  'auto'  /  number` | `'auto'` | true  /  false  /  auto |
| `virtualThreshold` | `number` | `150` | number |

### Field, text, file and form options (150)

| Option | Type | Default | Supported values / notes |
| --- | --- | --- | --- |
| `accept` | `string` | `not stated` | string (free-form) |
| `allowPaste` | `boolean` | `true` | true  /  false |
| `alwaysValidate` | `boolean` | `not stated` | true  /  false |
| `autogrow` | `boolean` | `false` | true  /  false |
| `autogrowMax` | `number` | `0` | number |
| `autoIcon` | `boolean` | `false` | true  /  false |
| `autoUpload` | `boolean` | `true` | true  /  false |
| `canceledLabel` | `string` | `'Upload canceled'` | string (free-form) |
| `cancelLabel` | `string` | `'Cancel'` | string (free-form) |
| `clearable` | `boolean` | `false` | true  /  false |
| `clearLabel` | `string` | `not stated` | string (free-form) |
| `counter` | `number` | `not stated` | number |
| `description` | `string` | `not stated` | string (free-form) |
| `descriptions` | `Record<string, string>` | `not stated` | object / function as declared |
| `deselectable` | `boolean` | `false` | true  /  false |
| `disabledDates` | `string[]  /  string  /  ((value: string, date: Date) => boolean)` | `not stated` | string (free-form) |
| `disableWeekends` | `boolean` | `false` | true  /  false |
| `downscale` | `boolean  /  DownscaleOptions` | `null` | true  /  false |
| `downscaleForce` | `boolean` | `!!downscaleConfig.force` | true  /  false |
| `downscaleMaxBytes` | `number` | `downscaleConfig.maxBytes > 0 ? downscaleConfig.maxBytes : 0` | number |
| `downscaleMaxHeight` | `number` | `downscaleConfig.maxHeight > 0 ? downscaleConfig.maxHeight : 1920` | number |
| `downscaleMaxWidth` | `number` | `downscaleConfig.maxWidth > 0 ? downscaleConfig.maxWidth : 1920` | number |
| `downscaleMime` | `string` | `downscaleConfig.mime  /  /  ''` | string (free-form) |
| `downscaleQuality` | `number` | `downscaleConfig.quality > 0 ? downscaleConfig.quality : 0.85` | number |
| `dropHint` | `string` | `'Drag & drop or browse'` | string (free-form) |
| `failedLabel` | `string` | `'Upload failed'` | string (free-form) |
| `fileVariant` | `string` | `not stated` | string (free-form) |
| `fontIcon` | `string` | `not stated` | string (free-form) |
| `framework` | `string  /  Framework` | `'auto'` | auto  /  none  /  vanilla  /  bootstrap  /  tailwind  /  bulma  /  foundation |
| `headers` | `Record<string, string  /  string[]>  /  ((file: File, field: ZidanFileUpload) => Record<string` | `not stated` | array |
| `hidePasswordLabel` | `string` | `not stated` | string (free-form) |
| `hint` | `string` | `'PDF or images up to 5 MB.'` | string (free-form) |
| `icon` | `string` | `'upload'` | string (free-form) |
| `iconClickable` | `boolean` | `false` | true  /  false |
| `iconLabel` | `string` | `not stated` | string (free-form) |
| `iconPosition` | `'left'  /  'right'` | `'left'` | left  /  right |
| `indeterminate` | `boolean` | `not stated` | true  /  false |
| `label` | `string  /  null` | `null` | string (free-form) |
| `labels` | `Record<string, string>` | `not stated` | object / function as declared |
| `layout` | `string  /  SelectLayout  /  FieldLayout` | `'classic-clean'` | stacked  /  inline  /  compact  /  floating  /  outlined  /  card / five select layouts |
| `mask` | `string` | `''` | string (free-form) |
| `maxFiles` | `number` | `4` | number |
| `maxSize` | `number` | `not stated` | number |
| `maxSizeMB` | `number` | `5` | number |
| `maxTotalSize` | `number` | `not stated` | number |
| `maxTotalSizeMB` | `number` | `12` | number |
| `messages` | `Partial<FieldMessages>` | `not stated` | object / function as declared |
| `minFiles` | `number` | `1` | number |
| `multiple` | `boolean` | `false` | true  /  false |
| `offLabel` | `string` | `not stated` | string (free-form) |
| `onChange` | `function` | `null` | object / function as declared |
| `onIconClick` | `function` | `null` | object / function as declared |
| `onInit` | `function` | `null` | object / function as declared |
| `onInput` | `function` | `null` | object / function as declared |
| `onLabel` | `function` | `null` | object / function as declared |
| `onPhoneCountry` | `function` | `null` | object / function as declared |
| `onPhoneFormat` | `function` | `null` | object / function as declared |
| `onPicker` | `function` | `null` | object / function as declared |
| `onRemove` | `function` | `null` | object / function as declared |
| `onStep` | `function` | `null` | object / function as declared |
| `onUpload` | `function` | `null` | object / function as declared |
| `onUploadCancel` | `function` | `null` | object / function as declared |
| `onUploadError` | `function` | `null` | object / function as declared |
| `onUploadProgress` | `function` | `null` | object / function as declared |
| `onUploadQueued` | `function` | `null` | object / function as declared |
| `onUploadRetry` | `function` | `null` | object / function as declared |
| `onUploadStart` | `function` | `null` | object / function as declared |
| `onUploadSuccess` | `function` | `null` | object / function as declared |
| `onValidation` | `function` | `null` | object / function as declared |
| `output` | `HTMLOutputElement  /  string` | `not stated` | HTMLOutputElement  /  string |
| `phone` | `boolean  /  string` | `not stated` | true  /  false |
| `phoneCountries` | `string[]  /  Record<string, { name: string; code: string; min: number; max: number }>` | `PHONE_DEFAULT_COUNTRIES` | string (free-form) |
| `phoneCountry` | `string` | `'US'` | string (free-form) |
| `phoneCountryEmptyText` | `string` | `not stated` | string (free-form) |
| `phoneCountryLabel` | `string` | `not stated` | string (free-form) |
| `phoneCountrySearchText` | `string` | `not stated` | string (free-form) |
| `phoneCountrySelect` | `boolean` | `true` | true  /  false |
| `phoneFormat` | `PhoneFormat` | `'national'` | national  /  international  /  e164 |
| `pickerButton` | `boolean` | `false` | true  /  false |
| `pickerIcon` | `string` | `iconForType(type)  /  /  'calendar'` | string (free-form) |
| `pickerLabel` | `string; uploadUrl?: UploadUrl` | `not stated` | string (free-form) |
| `prefix` | `string` | `not stated` | string (free-form) |
| `progressTemplate` | `string` | `'Uploading {percent}%'` | string (free-form) |
| `queuedLabel` | `string` | `'Queued'` | string (free-form) |
| `rangeBubble` | `boolean` | `true` | true  /  false |
| `rangeBubbleMode` | `'always'  /  'active'  /  'never'` | `'always'` | always  /  active  /  never |
| `rangeBubblePosition` | `'top'  /  'bottom'` | `'top'` | top  /  bottom |
| `rangeFill` | `boolean` | `true` | true  /  false |
| `rangeFormat` | `string  /  ((value: number, field: ZidanTextField) => string)` | `not stated` | string (free-form) |
| `rangeLabels` | `Record<string, string>` | `not stated` | object / function as declared |
| `rangeMaxLabel` | `string` | `''` | string (free-form) |
| `rangeMinLabel` | `string` | `''` | string (free-form) |
| `rangeMinMax` | `boolean` | `true` | true  /  false |
| `rangeTickLabels` | `boolean` | `false` | true  /  false |
| `rangeTicks` | `number[]  /  number  /  string` | `0` | number |
| `rangeVariant` | `'default'  /  'gradient'  /  'stepped'  /  'minimal'` | `'default'` | default  /  gradient  /  stepped  /  minimal |
| `renderFile` | `function` | `not stated` | object / function as declared |
| `replaceTitle` | `string` | `'Change image'` | string (free-form) |
| `retryingLabel` | `string` | `'Retrying attempt {attempt}…'` | string (free-form) |
| `retryLabel` | `string` | `'Retry'` | string (free-form) |
| `reveal` | `boolean` | `not stated` | true  /  false |
| `rows` | `number` | `not stated` | number |
| `showCancel` | `boolean` | `true` | true  /  false |
| `showClear` | `boolean` | `true` | true  /  false |
| `showFileMeta` | `boolean` | `true` | true  /  false |
| `showPasswordLabel` | `string` | `not stated` | string (free-form) |
| `showPreview` | `boolean` | `true` | true  /  false |
| `showRemove` | `boolean` | `true` | true  /  false |
| `showRetry` | `boolean` | `true` | true  /  false |
| `showStatus` | `boolean` | `true` | true  /  false |
| `showValidState` | `boolean` | `not stated` | true  /  false |
| `simulateDuration` | `number` | `900` | number |
| `simulateUpload` | `boolean` | `false` | true  /  false |
| `statusFormat` | `(context: UploadStatusContext) => string` | `not stated` | (context: UploadStatusContext) => string |
| `stepper` | `boolean  /  boolean  /  string` | `not stated` | true  /  false |
| `stepperDelay` | `number` | `420` | number |
| `stepperDownLabel` | `string` | `'Decrease value'` | string (free-form) |
| `stepperInterval` | `number` | `90` | number |
| `stepperLongPress` | `boolean` | `true` | true  /  false |
| `stepperPosition` | `'left'  /  'right'` | `'right'` | left  /  right |
| `stepperStep` | `number` | `not stated` | number |
| `stepperUpLabel` | `string` | `'Increase value'` | string (free-form) |
| `stepperWrap` | `boolean` | `false` | true  /  false |
| `suffix` | `string` | `not stated` | string (free-form) |
| `switchStyle` | `string` | `not stated` | string (free-form) |
| `theme` | `Theme  /  string` | `'default'` | default  /  modern  /  minimal  /  dark  /  glass  /  auto |
| `title` | `string` | `'Choose a file'` | string (free-form) |
| `upload` | `UploadHandler` | `not stated` | UploadHandler |
| `uploadConcurrency` | `number` | `2` | number |
| `uploadData` | `Record<string, unknown>  /  ((file: File, field: ZidanFileUpload) => Record<string, unknown>` | `not stated` | object / function as declared |
| `uploadedLabel` | `string` | `'Uploaded'` | string (free-form) |
| `uploadErrorPath` | `string` | `'error.message'` | string (free-form) |
| `uploadField` | `string` | `'file'` | string (free-form) |
| `uploadHandler` | `UploadHandler` | `not stated` | UploadHandler |
| `uploadHeaders` | `Record<string, string  /  string[]>  /  ((file: File, field: ZidanFileUpload) => Record<string` | `not stated` | array |
| `uploadIcon` | `string` | `'upload'` | string (free-form) |
| `uploadMethod` | `UploadMethod` | `'POST'` | UploadMethod |
| `uploadParams` | `UploadParams` | `{ folder: 'avatars' }` | UploadParams |
| `uploadResponsePath` | `string` | `'data.url'` | string (free-form) |
| `uploadRetries` | `number` | `2` | number |
| `uploadRetryDelay` | `number` | `700` | number |
| `uploadTimeout` | `number` | `30000` | number |
| `uploadUrl` | `UploadUrl` | `''` | UploadUrl |
| `uploadWithCredentials` | `boolean` | `false` | true  /  false |
| `validate` | `FieldRule` | `not stated` | FieldRule |
| `validateDate` | `DateRule` | `not stated` | DateRule |
| `validation` | `ValidationState` | `null` | valid  /  invalid  /  null |
| `validationIcon` | `boolean` | `false` | true  /  false |
| `variant` | `string` | `'dropzone'` | string (free-form) |
| `withCredentials` | `boolean` | `false` | true  /  false |

`previews` was removed from the declarations in 2.6.0. It had been declared in earlier types but was never implemented; use `showPreview` for image previews.

## Static property and registry index

These are live values on the exported constructors. Function-valued statics are listed in the method table below; this table covers the mutable registries, constants and arrays.

### ZidanSelect

| Property | Type | Current value / meaning |
| --- | --- | --- |
| `version` | `string` (readonly) | Running build version. |
| `cacheLimit` | `number` | 50 — maximum cached result pages, LRU eviction. |
| `defaults` | `SelectOptions` | Runtime defaults object; read it to inspect a default. |
| `locales` | `Record<string, SelectLocale>` | Built-in locale packs; add a key to register a pack. |
| `icons` | `Record<string, string>` | Shared icon registry; `registerIcon()` adds entries. |
| `layouts` | `SelectLayout[]` | `classic-clean`, `floating-label`, `soft-pill`, `bordered-brutalist`, `glass-elevated`. |
| `frameworks` | `Framework[]` | `auto`, `none`, `vanilla`, `bootstrap`, `tailwind`, `bulma`, `foundation`. |
| `scrollbars` | `Scrollbar[]` | `default`, `thin`, `fancy`, `hover`, `hidden`. |
| `instances` | `ZidanSelect[]` | Live instances; entries are removed on destroy. |

### ZidanForm

| Property | Type | Current value / meaning |
| --- | --- | --- |
| `version` | `string` | Running build version. |
| `themes` | `string[]` | `default`, `modern`, `minimal`, `dark`, `glass`, `auto`. |
| `frameworks` | `string[]` | `auto`, `none`, `vanilla`, `bootstrap`, `tailwind`, `bulma`, `foundation`. |
| `fieldLayouts` | `string[]` | `stacked`, `inline`, `card`, `compact`, `floating`, `outlined`. |
| `fields` | `ZidanFieldBase[]` | Live enhanced fields; entries are removed on destroy. |
| `messages` | `FieldMessages` | Built-in validation message strings. |
| `locales` | `Record<string, SelectLocale>` | Shared locale packs. |
| `icons` | `Record<string, string>` | Shared icon registry. |
| `variants` | `{ checkbox?: string[]; switch?: string[]; radio?: string[]; file?: string[]; range?: string[] }` | Accepted variant names per component. |
| `stepperModes` | `string[]` (optional) | `stacked`, `split`, `inline` when the stepper build is present. |
| `phoneCountries` | `Record<string, { name; code; min; max }>` (optional) | Phone country registry when the phone build is present. |
| `phoneFormats` | `PhoneFormat[]` (optional) | `national`, `international`, `e164`. |
| `field` | `typeof zidanField` | Alias for the `zidanField()` initializer. |
| `api` | `Record<string, unknown>  /  null` | Full-build API surface; `null` before initialization. |

## Method and static method signature index

Every public instance method and static method is listed here with its declaration signature. The prose sections above explain behavior; this table is the complete lookup for parameters and return types. Methods inherited from `ZidanFieldBase` are listed once under that class. Static constants and registries are listed above.

### ZidanSelect (41)

| Member | Kind | Signature |
| --- | --- | --- |
| `addTag` | instance | `addTag(label: string, data?: unknown): boolean` |
| `announce` | instance | `announce(message: string): this` |
| `areAllSelected` | instance | `areAllSelected(): boolean` |
| `call` | instance | `signature not found in zidan-form.d.ts` |
| `clear` | instance | `clear(config?: { silent?: boolean }): this` |
| `clearCache` | instance | `clearCache(): this` |
| `close` | instance | `close(): this` |
| `deselectAll` | instance | `deselectAll(config?: { silent?: boolean }): this` |
| `destroy` | instance | `destroy(): this` |
| `destroy` | static | `destroy(scope?: Document  /  Element  /  string): number` |
| `destroyAll` | static | `destroyAll(): void` |
| `disable` | instance | `disable(): this` |
| `editTag` | instance | `editTag(tagOrIndex: number  /  string, label: string): boolean` |
| `emit` | instance | `emit(name: string, detail?: Record<string, unknown>): this` |
| `enable` | instance | `enable(): this` |
| `get` | static | `get(target: string  /  Element  /  null): ZidanSelect  /  null` |
| `getAsyncState` | instance | `getAsyncState(): SelectAsyncState` |
| `getSelectedItems` | instance | `getSelectedItems(): Array<{ value: string; label: string }>` |
| `getTags` | instance | `getTags(): string[]` |
| `getValue` | instance | `getValue(): unknown` |
| `hasMoreResults` | instance | `hasMoreResults(): boolean` |
| `isOpen` | instance | `isOpen(): boolean` |
| `loadMore` | instance | `loadMore(): this  /  Promise<SelectItem[]>` |
| `moveTag` | instance | `moveTag(from: number  /  string, to: number): boolean` |
| `off` | instance | `off(eventName: string, handler?: (event: CustomEvent<Record<string, unknown>>) => void): this` |
| `on` | instance | `on(node: EventTarget  /  null, type: string, handler: EventListener, config?: boolean  /  AddEventListenerOptions): this` |
| `open` | instance | `open(): this` |
| `refresh` | instance | `refresh(): this` |
| `refreshOptions` | instance | `refreshOptions(): this  /  Promise<SelectItem[]>` |
| `registerIcon` | static | `registerIcon(name: string, markup: string): typeof ZidanSelect` |
| `removeTag` | instance | `removeTag(tagOrIndex: string  /  number): boolean` |
| `selectAll` | instance | `selectAll(config?: { silent?: boolean }): this` |
| `setFramework` | instance | `setFramework(framework: Framework): this` |
| `setLayout` | instance | `setLayout(layout: FieldLayout): this` |
| `setOptions` | instance | `setOptions(options: SelectItemInput[]  /  null): this` |
| `setScrollbar` | instance | `setScrollbar(scrollbar: Scrollbar): this` |
| `setTheme` | instance | `setTheme(theme: Theme  /  string): this` |
| `setValidation` | instance | `setValidation(state: ValidationState): this` |
| `setValue` | instance | `setValue(value: unknown): this` |
| `toggle` | instance | `toggle(): this` |
| `toggleAll` | instance | `toggleAll(config?: { silent?: boolean }): this` |

### ZidanForm (14)

| Member | Kind | Signature |
| --- | --- | --- |
| `destroy` | static | `destroy(scope?: Document  /  Element  /  string): number` |
| `destroyAll` | static | `destroyAll(): ZidanFormStatic` |
| `detectPhoneCountry` | static | `detectPhoneCountry(value: string): string` |
| `downscaleImage` | static | `downscaleImage(file: File, options?: DownscaleOptions): Promise<File>` |
| `formatPhone` | static | `formatPhone(value?: string): string` |
| `get` | static | `get(target: string  /  Element  /  null): ZidanFieldBase  /  null` |
| `init` | static | `init(scope?: Document  /  Element, options?: FieldOptions & { force?: boolean }): ZidanFieldBase[]` |
| `mask` | static | `mask(value: string, pattern: string): string` |
| `observe` | static | `observe(scope?: Element, options?: FieldOptions): MutationObserver  /  null` |
| `refresh` | static | `refresh(scope?: Document  /  Element): ZidanFieldBase[]` |
| `registerIcon` | static | `registerIcon(name: string, markup: string): typeof ZidanSelect  /  ZidanFormStatic  /  undefined` |
| `serialize` | static | `serialize(target: string  /  HTMLFormElement  /  Element, options?: { files?: boolean }): Record<string, FormDataEntryValue  /  FormDataEntryValue[]>` |
| `unmask` | static | `unmask(value: string): string` |
| `validate` | static | `validate(target: string  /  HTMLFormElement  /  Element, options?: { focus?: boolean }): Promise<boolean>` |
