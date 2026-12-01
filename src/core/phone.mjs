/*
 * Phone formatting and country detection.
 * Extracted from zidan-form.js so text fields and the standalone phone entry
 * share one implementation.
 */
/* ---------------- phone formatting ---------------- */

  var PHONE_COUNTRIES = {
    US: { flag: '🇺🇸', name: 'United States', dial: '1', mask: '(###) ###-####', groups: [3, 3, 4], min: 10, max: 10 },
    CA: { flag: '🇨🇦', name: 'Canada', dial: '1', mask: '(###) ###-####', groups: [3, 3, 4], min: 10, max: 10 },
    GB: { flag: '🇬🇧', name: 'United Kingdom', dial: '44', mask: '##### ######', groups: [5, 6], intlGroups: [4, 6], min: 10, max: 11 },
    DE: { flag: '🇩🇪', name: 'Germany', dial: '49', mask: '#### #######', groups: [4, 7], min: 10, max: 11 },
    FR: { flag: '🇫🇷', name: 'France', dial: '33', mask: '# ## ## ## ##', groups: [1, 2, 2, 2, 2], min: 9, max: 10 },
    IN: { flag: '🇮🇳', name: 'India', dial: '91', mask: '##### #####', groups: [5, 5], min: 10, max: 10 },
    PK: { flag: '🇵🇰', name: 'Pakistan', dial: '92', mask: '### #######', groups: [3, 7], min: 10, max: 10 },
    AE: { flag: '🇦🇪', name: 'United Arab Emirates', dial: '971', mask: '## ### ####', groups: [2, 3, 4], min: 9, max: 9 },
    SA: { flag: '🇸🇦', name: 'Saudi Arabia', dial: '966', mask: '## ### ####', groups: [2, 3, 4], min: 9, max: 9 },
    AU: { flag: '🇦🇺', name: 'Australia', dial: '61', mask: '### ### ###', groups: [3, 3, 3], min: 9, max: 9 },
    BR: { flag: '🇧🇷', name: 'Brazil', dial: '55', mask: '(##) #####-####', groups: [2, 5, 4], min: 10, max: 11 },
    CN: { flag: '🇨🇳', name: 'China', dial: '86', mask: '### #### ####', groups: [3, 4, 4], min: 11, max: 11 },
    JP: { flag: '🇯🇵', name: 'Japan', dial: '81', mask: '## #### ####', groups: [2, 4, 4], min: 10, max: 11 },
    RU: { flag: '🇷🇺', name: 'Russia', dial: '7', mask: '### ###-##-##', groups: [3, 3, 2, 2], min: 10, max: 10 },
    ZA: { flag: '🇿🇦', name: 'South Africa', dial: '27', mask: '## ### ####', groups: [2, 3, 4], min: 9, max: 9 },
    NG: { flag: '🇳🇬', name: 'Nigeria', dial: '234', mask: '### ### ####', groups: [3, 3, 4], min: 10, max: 10 },
    EG: { flag: '🇪🇬', name: 'Egypt', dial: '20', mask: '## #### ####', groups: [2, 4, 4], min: 10, max: 10 },
    TR: { flag: '🇹🇷', name: 'Türkiye', dial: '90', mask: '### ### ## ##', groups: [3, 3, 2, 2], min: 10, max: 10 },
    ID: { flag: '🇮🇩', name: 'Indonesia', dial: '62', mask: '### ### ####', groups: [3, 3, 4], min: 9, max: 12 },
    MY: { flag: '🇲🇾', name: 'Malaysia', dial: '60', mask: '## ### ####', groups: [2, 3, 4], min: 9, max: 10 },
    PH: { flag: '🇵🇭', name: 'Philippines', dial: '63', mask: '### ### ####', groups: [3, 3, 4], min: 10, max: 10 },
    BD: { flag: '🇧🇩', name: 'Bangladesh', dial: '880', mask: '#### ######', groups: [4, 6], min: 10, max: 10 },
    IT: { flag: '🇮🇹', name: 'Italy', dial: '39', mask: '### ### ####', groups: [3, 3, 4], min: 9, max: 10 },
    ES: { flag: '🇪🇸', name: 'Spain', dial: '34', mask: '### ## ## ##', groups: [3, 2, 2, 2], min: 9, max: 9 },
    MX: { flag: '🇲🇽', name: 'Mexico', dial: '52', mask: '## #### ####', groups: [2, 4, 4], min: 10, max: 10 },
    AR: { flag: '🇦🇷', name: 'Argentina', dial: '54', mask: '## #### ####', groups: [2, 4, 4], min: 10, max: 10 },
    NZ: { flag: '🇳🇿', name: 'New Zealand', dial: '64', mask: '## ### ####', groups: [2, 3, 4], min: 8, max: 10 },
    SG: { flag: '🇸🇬', name: 'Singapore', dial: '65', mask: '#### ####', groups: [4, 4], min: 8, max: 8 },
    HK: { flag: '🇭🇰', name: 'Hong Kong', dial: '852', mask: '#### ####', groups: [4, 4], min: 8, max: 8 },
    KR: { flag: '🇰🇷', name: 'South Korea', dial: '82', mask: '## #### ####', groups: [2, 4, 4], min: 9, max: 10 },
    TH: { flag: '🇹🇭', name: 'Thailand', dial: '66', mask: '## ### ####', groups: [2, 3, 4], min: 9, max: 9 },
    VN: { flag: '🇻🇳', name: 'Vietnam', dial: '84', mask: '### ### ####', groups: [3, 3, 4], min: 9, max: 10 },
    NL: { flag: '🇳🇱', name: 'Netherlands', dial: '31', mask: '# ## ## ## ##', groups: [1, 2, 2, 2, 2], min: 9, max: 9 },
    BE: { flag: '🇧🇪', name: 'Belgium', dial: '32', mask: '### ## ## ##', groups: [3, 2, 2, 2], min: 9, max: 9 },
    CH: { flag: '🇨🇭', name: 'Switzerland', dial: '41', mask: '## ### ## ##', groups: [2, 3, 2, 2], min: 9, max: 9 },
    SE: { flag: '🇸🇪', name: 'Sweden', dial: '46', mask: '## ### ## ##', groups: [2, 3, 2, 2], min: 9, max: 9 },
    NO: { flag: '🇳🇴', name: 'Norway', dial: '47', mask: '### ## ###', groups: [3, 2, 3], min: 8, max: 8 },
    DK: { flag: '🇩🇰', name: 'Denmark', dial: '45', mask: '## ## ## ##', groups: [2, 2, 2, 2], min: 8, max: 8 },
    FI: { flag: '🇫🇮', name: 'Finland', dial: '358', mask: '## ### ####', groups: [2, 3, 4], min: 9, max: 10 },
    PL: { flag: '🇵🇱', name: 'Poland', dial: '48', mask: '### ### ###', groups: [3, 3, 3], min: 9, max: 9 },
    PT: { flag: '🇵🇹', name: 'Portugal', dial: '351', mask: '### ### ###', groups: [3, 3, 3], min: 9, max: 9 },
    IE: { flag: '🇮🇪', name: 'Ireland', dial: '353', mask: '## ### ####', groups: [2, 3, 4], min: 9, max: 9 },
    GR: { flag: '🇬🇷', name: 'Greece', dial: '30', mask: '### ### ####', groups: [3, 3, 4], min: 10, max: 10 },
    UA: { flag: '🇺🇦', name: 'Ukraine', dial: '380', mask: '## ### ####', groups: [2, 3, 4], min: 9, max: 9 },
    IL: { flag: '🇮🇱', name: 'Israel', dial: '972', mask: '##-###-####', groups: [2, 3, 4], min: 9, max: 9 },
    QA: { flag: '🇶🇦', name: 'Qatar', dial: '974', mask: '#### ####', groups: [4, 4], min: 8, max: 8 },
    KW: { flag: '🇰🇼', name: 'Kuwait', dial: '965', mask: '#### ####', groups: [4, 4], min: 8, max: 8 },
    BH: { flag: '🇧🇭', name: 'Bahrain', dial: '973', mask: '#### ####', groups: [4, 4], min: 8, max: 8 },
    OM: { flag: '🇴🇲', name: 'Oman', dial: '968', mask: '#### ####', groups: [4, 4], min: 8, max: 8 }
  };

  var PHONE_DEFAULT_COUNTRIES = ['US', 'CA', 'GB', 'AU', 'DE', 'FR', 'IN', 'PK', 'AE', 'SA', 'BR', 'CN', 'JP', 'RU', 'ZA', 'NG', 'TR', 'ID', 'MY', 'PH', 'BD', 'ES', 'IT', 'MX', 'NL', 'PL', 'PT', 'SE', 'CH', 'IE'];
  var PHONE_FORMATS = ['national', 'international', 'e164'];

  function digitsOnly(value) {
    return String(value === null || value === undefined ? '' : value).replace(/\D+/g, '');
  }

  function formatWithMask(digits, mask) {
    var out = '';
    var index = 0;
    for (var i = 0; i < mask.length; i += 1) {
      if (mask.charAt(i) === '#') {
        if (index >= digits.length) break;
        out += digits.charAt(index);
        index += 1;
      } else {
        out += mask.charAt(i);
      }
    }
    if (index < digits.length) out += digits.slice(index);
    return out;
  }

  function groupDigits(digits, groups) {
    var out = [];
    var index = 0;
    (groups || []).forEach(function (size) {
      if (index < digits.length) {
        out.push(digits.slice(index, index + size));
        index += size;
      }
    });
    if (index < digits.length) out.push(digits.slice(index));
    return out;
  }

  function formatPhone(value, countryIso, format) {
    var country = PHONE_COUNTRIES[countryIso] || PHONE_COUNTRIES.US;
    var mode = PHONE_FORMATS.indexOf(String(format)) === -1 ? 'national' : String(format);
    var digits = digitsOnly(value);
    if (mode !== 'national' && /^\s*\+/.test(String(value || ''))) {
      // a pasted +<dial> value is normalized to the selected country
      var detected = detectPhoneCountry(value);
      if (detected) digits = digits.slice(PHONE_COUNTRIES[detected].dial.length);
    }
    if (mode !== 'national' && digits.indexOf(country.dial) === 0 && digits.length > country.max) {
      digits = digits.slice(country.dial.length);
    }
    if (mode !== 'national' && digits.charAt(0) === '0') digits = digits.slice(1);
    digits = digits.slice(0, country.max);
    if (!digits) return '';
    if (mode === 'e164') return '+' + country.dial + digits;
    if (mode === 'international') return '+' + country.dial + ' ' + groupDigits(digits, country.intlGroups || country.groups).join(' ');
    return formatWithMask(digits, country.mask);
  }

  function phoneDigitsForCountry(value, countryIso, format) {
    var country = PHONE_COUNTRIES[countryIso] || PHONE_COUNTRIES.US;
    var digits = digitsOnly(value);
    if (format !== 'national' && /^\s*\+/.test(String(value || ''))) {
      var detected = detectPhoneCountry(value);
      if (detected) digits = digits.slice(PHONE_COUNTRIES[detected].dial.length);
    } else if (format !== 'national' && digits.indexOf(country.dial) === 0 && digits.length > country.max) {
      digits = digits.slice(country.dial.length);
    }
    if (format !== 'national' && digits.charAt(0) === '0') digits = digits.slice(1);
    return digits;
  }

  function detectPhoneCountry(value) {
    var digits = digitsOnly(value);
    if (!/^\s*\+/.test(String(value || ''))) return '';
    var best = '';
    Object.keys(PHONE_COUNTRIES).forEach(function (iso) {
      var dial = PHONE_COUNTRIES[iso].dial;
      if (digits.indexOf(dial) === 0 && dial.length > (PHONE_COUNTRIES[best] ? PHONE_COUNTRIES[best].dial.length : 0)) best = iso;
    });
    return best;
  }

  function digitsBefore(text, position) {
    return (String(text).slice(0, position).match(/\d/g) || []).length;
  }

  function caretAfterDigits(text, count) {
    if (count <= 0) return 0;
    var seen = 0;
    for (var i = 0; i < text.length; i += 1) {
      if (/\d/.test(text.charAt(i))) {
        seen += 1;
        if (seen === count) return i + 1;
      }
    }
    return text.length;
  }

export { PHONE_COUNTRIES, PHONE_DEFAULT_COUNTRIES, PHONE_FORMATS, digitsOnly, formatWithMask, groupDigits, formatPhone, phoneDigitsForCountry, detectPhoneCountry, digitsBefore, caretAfterDigits };
