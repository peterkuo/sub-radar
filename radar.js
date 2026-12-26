'use strict';

// Pure domain engine for Sub Radar: currency conversion, cycle normalization,
// renewal countdowns, RFC 5545 .ics export, and schema-versioned backup validation.
(function (root) {
  const SCHEMA_VERSION = 1;
  const DEFAULT_RATES = Object.freeze({
    USD: 1,
    TWD: 32.0,
    JPY: 152.0,
    EUR: 0.92,
    GBP: 0.79,
    HKD: 7.78,
    SGD: 1.34,
    CNY: 7.25,
    KRW: 1380.0,
    AUD: 1.54,
    CAD: 1.40
  });
  const CURRENCIES = Object.keys(DEFAULT_RATES);
  const ZERO_DECIMAL_CURRENCIES = new Set(['TWD', 'JPY', 'KRW']);
  const CYCLES = ['monthly', 'yearly', 'quarterly', 'weekly', 'custom'];
  const CATEGORIES = ['streaming', 'music', 'cloud', 'ai', 'productivity', 'gaming', 'news', 'fitness', 'other'];
  const CATEGORY_COLORS = Object.freeze({
    streaming: '#2f5d50',
    music: '#4f7c6f',
    cloud: '#5f7a91',
    ai: '#8a6240',
    productivity: '#6e7657',
    gaming: '#7b5f7a',
    news: '#9a7b4f',
    fitness: '#5a7f63',
    other: '#8c8a80'
  });

  const PRESETS = Object.freeze([
    { name: 'Netflix', amount: 15.49, currency: 'USD', cycle: 'monthly', category: 'streaming' },
    { name: 'Spotify', amount: 149, currency: 'TWD', cycle: 'monthly', category: 'music' },
    { name: 'YouTube Premium', amount: 199, currency: 'TWD', cycle: 'monthly', category: 'streaming' },
    { name: 'iCloud+', amount: 90, currency: 'TWD', cycle: 'monthly', category: 'cloud' },
    { name: 'ChatGPT Plus', amount: 20, currency: 'USD', cycle: 'monthly', category: 'ai' },
    { name: 'Notion', amount: 96, currency: 'USD', cycle: 'yearly', category: 'productivity' },
    { name: 'Google One', amount: 65, currency: 'TWD', cycle: 'monthly', category: 'cloud' },
    { name: 'Adobe CC', amount: 59.99, currency: 'USD', cycle: 'monthly', category: 'productivity' }
  ]);

  function pad2(n) { return String(n).padStart(2, '0'); }

  function formatDateISO(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function parseDateISO(str) {
    if (typeof str !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function addDays(date, days) {
    const dt = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    dt.setDate(dt.getDate() + days);
    return dt;
  }

  function addCycle(date, cycle, customDays) {
    const y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
    if (cycle === 'weekly') return addDays(date, 7);
    if (cycle === 'custom') return addDays(date, Math.max(1, Number(customDays) || 30));
    const months = cycle === 'yearly' ? 12 : cycle === 'quarterly' ? 3 : 1;
    const targetMonth = m + months;
    const candidate = new Date(y, targetMonth, 1);
    const maxDay = new Date(candidate.getFullYear(), candidate.getMonth() + 1, 0).getDate();
    return new Date(candidate.getFullYear(), candidate.getMonth(), Math.min(d, maxDay));
  }

  function nextOccurrence(dateStr, cycle, customDays, today = new Date()) {
    const start = parseDateISO(dateStr);
    if (!start) return null;
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    let cur = start;
    // Cap loop defensively for very old dates.
    let guard = 0;
    while (cur < todayStart && guard < 1200) {
      cur = addCycle(cur, cycle, customDays);
      guard++;
    }
    return cur;
  }

  function daysUntil(dateObj, today = new Date()) {
    const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    return Math.round((d - t) / 86400000);
  }

  function monthlyFactor(cycle, customDays) {
    switch (cycle) {
      case 'yearly': return 1 / 12;
      case 'quarterly': return 1 / 3;
      case 'weekly': return 52 / 12;
      case 'custom': return (365.25 / Math.max(1, Number(customDays) || 30)) / 12;
      case 'monthly':
      default: return 1;
    }
  }

  function safeRate(currency, rates) {
    const table = rates && typeof rates === 'object' ? rates : DEFAULT_RATES;
    const raw = Number(table[currency]);
    if (Number.isFinite(raw) && raw > 0) return raw;
    return DEFAULT_RATES[currency] || 1;
  }

  function convert(amount, fromCurrency, toCurrency, rates) {
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) return 0;
    if (fromCurrency === toCurrency) return value;
    const usd = value / safeRate(fromCurrency, rates);
    return usd * safeRate(toCurrency, rates);
  }

  function monthlyAmount(item, targetCurrency, rates) {
    const base = convert(item.amount, item.currency, targetCurrency, rates);
    return base * monthlyFactor(item.cycle, item.customDays);
  }

  function defaultBaseCurrency(lang) {
    if (lang === 'zh-TW') return 'TWD';
    if (lang === 'zh-CN') return 'CNY';
    if (lang === 'ja') return 'JPY';
    if (lang === 'ko') return 'KRW';
    if (lang === 'fr' || lang === 'de' || lang === 'it' || lang === 'es') return 'EUR';
    return 'USD';
  }

  function formatMoney(amount, currency, lang = 'en') {
    const val = Number.isFinite(amount) ? amount : 0;
    const digits = ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2;
    try {
      if (currency === 'TWD' && lang.startsWith('zh')) {
        return 'NT$' + new Intl.NumberFormat(lang, {
          minimumFractionDigits: 0,
          maximumFractionDigits: 0
        }).format(val);
      }
      return new Intl.NumberFormat(lang, {
        style: 'currency',
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      }).format(val);
    } catch {
      return currency + ' ' + val.toFixed(digits);
    }
  }

  function createSampleState(lang = 'en', today = new Date()) {
    const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const base = defaultBaseCurrency(lang);
    const items = [
      { id: 'sample-netflix', name: 'Netflix', amount: 15.49, currency: 'USD', cycle: 'monthly', customDays: 30, nextDate: formatDateISO(addDays(t, 2)), reminderDays: 3, category: 'streaming', note: 'Standard HD', active: true },
      { id: 'sample-chatgpt', name: 'ChatGPT Plus', amount: 20, currency: 'USD', cycle: 'monthly', customDays: 30, nextDate: formatDateISO(addDays(t, 4)), reminderDays: 3, category: 'ai', note: 'Personal workspace', active: true },
      { id: 'sample-spotify', name: 'Spotify', amount: 149, currency: 'TWD', cycle: 'monthly', customDays: 30, nextDate: formatDateISO(addDays(t, 6)), reminderDays: 1, category: 'music', note: 'Individual plan', active: true },
      { id: 'sample-icloud', name: 'iCloud+', amount: 90, currency: 'TWD', cycle: 'monthly', customDays: 30, nextDate: formatDateISO(addDays(t, 11)), reminderDays: 1, category: 'cloud', note: '200 GB storage', active: true },
      { id: 'sample-notion', name: 'Notion', amount: 96, currency: 'USD', cycle: 'yearly', customDays: 365, nextDate: formatDateISO(addDays(t, 19)), reminderDays: 7, category: 'productivity', note: 'Annual billing', active: true },
      { id: 'sample-nso', name: 'Nintendo Switch Online', amount: 2400, currency: 'JPY', cycle: 'yearly', customDays: 365, nextDate: formatDateISO(addDays(t, 38)), reminderDays: 7, category: 'gaming', note: '12-month plan', active: true }
    ];
    return {
      schemaVersion: SCHEMA_VERSION,
      baseCurrency: base,
      rates: { ...DEFAULT_RATES },
      isSample: true,
      items,
      updatedAt: new Date(t.getTime()).toISOString()
    };
  }

  function summarize(items, baseCurrency, rates, today = new Date()) {
    let monthlyTotal = 0;
    let activeCount = 0;
    let pausedCount = 0;
    let due30Total = 0;
    const byCategory = {};
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const horizon = addDays(todayStart, 30);

    for (const item of items) {
      if (!item.active) { pausedCount++; continue; }
      activeCount++;
      const mo = monthlyAmount(item, baseCurrency, rates);
      monthlyTotal += mo;
      const cat = CATEGORIES.includes(item.category) ? item.category : 'other';
      byCategory[cat] = (byCategory[cat] || 0) + mo;

      // Sum charges falling within [today, today + 30d]
      let occ = nextOccurrence(item.nextDate, item.cycle, item.customDays, todayStart);
      let guard = 0;
      while (occ && occ <= horizon && guard < 40) {
        due30Total += convert(item.amount, item.currency, baseCurrency, rates);
        occ = addCycle(occ, item.cycle, item.customDays);
        guard++;
      }
    }

    const categories = Object.entries(byCategory)
      .map(([category, amount]) => ({
        category,
        amount,
        share: monthlyTotal > 0 ? amount / monthlyTotal : 0,
        color: CATEGORY_COLORS[category] || CATEGORY_COLORS.other
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      monthlyTotal,
      annualTotal: monthlyTotal * 12,
      due30Total,
      activeCount,
      pausedCount,
      categories
    };
  }

  function sanitizeItem(raw, fallbackIdx = 0) {
    if (!raw || typeof raw !== 'object') return null;
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 80) : '';
    const amount = Number(raw.amount);
    if (!name || !Number.isFinite(amount) || amount <= 0 || amount > 1e9) return null;
    const currency = CURRENCIES.includes(raw.currency) ? raw.currency : 'USD';
    const cycle = CYCLES.includes(raw.cycle) ? raw.cycle : 'monthly';
    const customDays = Math.max(1, Math.min(3650, Math.round(Number(raw.customDays) || 30)));
    const nextDate = parseDateISO(raw.nextDate) ? raw.nextDate.trim() : formatDateISO(addDays(new Date(), 30));
    const reminderRaw = Number(raw.reminderDays);
    const reminderDays = [0, 1, 3, 7].includes(reminderRaw) ? reminderRaw : 3;
    const category = CATEGORIES.includes(raw.category) ? raw.category : 'other';
    const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 200) : '';
    const active = raw.active !== false;
    const id = typeof raw.id === 'string' && /^[\w-]{1,64}$/.test(raw.id)
      ? raw.id
      : 'sub-' + Date.now().toString(36) + '-' + fallbackIdx;
    return { id, name, amount, currency, cycle, customDays, nextDate, reminderDays, category, note, active };
  }

  function sanitizeRates(raw) {
    const clean = { ...DEFAULT_RATES };
    if (raw && typeof raw === 'object') {
      for (const code of CURRENCIES) {
        if (code === 'USD') { clean.USD = 1; continue; }
        const n = Number(raw[code]);
        if (Number.isFinite(n) && n > 0 && n < 1e7) clean[code] = n;
      }
    }
    return clean;
  }

  function sanitizeState(raw, fallbackLang = 'en') {
    if (!raw || typeof raw !== 'object') return null;
    const itemsRaw = Array.isArray(raw.items) ? raw.items : null;
    if (!itemsRaw) return null;
    const items = [];
    const seen = new Set();
    for (let i = 0; i < itemsRaw.length; i++) {
      const clean = sanitizeItem(itemsRaw[i], i);
      if (!clean) continue;
      if (seen.has(clean.id)) clean.id = clean.id + '-' + i;
      seen.add(clean.id);
      items.push(clean);
    }
    const baseCurrency = CURRENCIES.includes(raw.baseCurrency) ? raw.baseCurrency : defaultBaseCurrency(fallbackLang);
    return {
      schemaVersion: SCHEMA_VERSION,
      baseCurrency,
      rates: sanitizeRates(raw.rates),
      isSample: Boolean(raw.isSample),
      items,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString()
    };
  }

  // RFC 5545 text escaping + UTF-8 75-octet folding
  function escapeIcsText(str) {
    return String(str ?? '')
      .replaceAll('\\', '\\\\')
      .replaceAll(';', '\\;')
      .replaceAll(',', '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function foldIcsLine(line) {
    const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
    const byteLen = s => encoder ? encoder.encode(s).length : unescape(encodeURIComponent(s)).length;
    if (byteLen(line) <= 75) return line;
    const parts = [];
    let current = '';
    for (const ch of line) {
      const next = current + ch;
      const limit = parts.length === 0 ? 75 : 74;
      if (byteLen(next) > limit) {
        parts.push(current);
        current = ch;
      } else {
        current = next;
      }
    }
    if (current) parts.push(current);
    return parts.join('\r\n ');
  }

  function formatIcsDate(dateObj) {
    return dateObj.getFullYear() + pad2(dateObj.getMonth() + 1) + pad2(dateObj.getDate());
  }

  function formatIcsStamp(dateObj) {
    return dateObj.getUTCFullYear() +
      pad2(dateObj.getUTCMonth() + 1) +
      pad2(dateObj.getUTCDate()) + 'T' +
      pad2(dateObj.getUTCHours()) +
      pad2(dateObj.getUTCMinutes()) +
      pad2(dateObj.getUTCSeconds()) + 'Z';
  }

  function rruleFor(cycle, customDays) {
    switch (cycle) {
      case 'yearly': return 'FREQ=YEARLY';
      case 'quarterly': return 'FREQ=MONTHLY;INTERVAL=3';
      case 'weekly': return 'FREQ=WEEKLY';
      case 'custom': return 'FREQ=DAILY;INTERVAL=' + Math.max(1, Math.round(Number(customDays) || 30));
      case 'monthly':
      default: return 'FREQ=MONTHLY';
    }
  }

  function buildIcs(items, options = {}) {
    const now = options.now instanceof Date ? options.now : new Date();
    const baseCurrency = CURRENCIES.includes(options.baseCurrency) ? options.baseCurrency : 'USD';
    const rates = sanitizeRates(options.rates);
    const lang = options.lang || 'en';
    const stamp = formatIcsStamp(now);
    const activeItems = items.filter(it => it && it.active);
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//TaiOne//Sub Radar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Sub Radar Renewals'
    ];

    for (const item of activeItems) {
      const start = nextOccurrence(item.nextDate, item.cycle, item.customDays, now);
      if (!start) continue;
      const end = addDays(start, 1);
      const origPrice = formatMoney(item.amount, item.currency, lang);
      const moEq = formatMoney(monthlyAmount(item, baseCurrency, rates), baseCurrency, lang);
      const descParts = [
        'Price: ' + origPrice + ' (' + item.cycle + ')',
        'Monthly eq.: ' + moEq
      ];
      if (item.note) descParts.push('Note: ' + item.note);
      descParts.push('Exported from Sub Radar');

      lines.push('BEGIN:VEVENT');
      lines.push('UID:sub-radar-' + item.id.replace(/[^A-Za-z0-9_-]/g, '') + '@taione.local');
      lines.push('DTSTAMP:' + stamp);
      lines.push('DTSTART;VALUE=DATE:' + formatIcsDate(start));
      lines.push('DTEND;VALUE=DATE:' + formatIcsDate(end));
      lines.push('RRULE:' + rruleFor(item.cycle, item.customDays));
      lines.push('SUMMARY:' + escapeIcsText(item.name + ' (' + origPrice + ')'));
      lines.push('DESCRIPTION:' + escapeIcsText(descParts.join('\n')));
      if (item.reminderDays > 0) {
        lines.push('BEGIN:VALARM');
        lines.push('ACTION:DISPLAY');
        lines.push('DESCRIPTION:' + escapeIcsText('Renewal reminder: ' + item.name + ' (' + origPrice + ')'));
        lines.push('TRIGGER:-P' + item.reminderDays + 'D');
        lines.push('END:VALARM');
      }
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return {
      count: activeItems.length,
      text: lines.map(foldIcsLine).join('\r\n') + '\r\n'
    };
  }

  const api = {
    SCHEMA_VERSION,
    DEFAULT_RATES,
    CURRENCIES,
    CYCLES,
    CATEGORIES,
    CATEGORY_COLORS,
    PRESETS,
    formatDateISO,
    parseDateISO,
    addDays,
    addCycle,
    nextOccurrence,
    daysUntil,
    monthlyFactor,
    convert,
    monthlyAmount,
    defaultBaseCurrency,
    formatMoney,
    createSampleState,
    summarize,
    sanitizeItem,
    sanitizeRates,
    sanitizeState,
    escapeIcsText,
    foldIcsLine,
    rruleFor,
    buildIcs
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.SubRadar = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
