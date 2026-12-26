'use strict';

const el = id => document.getElementById(id);
const LANG_KEY = 'sub-radar.language';
const DATA_KEY = 'sub-radar.data';
const FEEDBACK_BASE = 'https://peterkuo.github.io/webApps/feedback/';
const BETA_LABEL = true;

const R = globalThis.SubRadar;
const languageSel = el('language');
const helpDialog = el('helpDialog');
const subDialog = el('subDialog');
const toastEl = el('toast');
const toastTextEl = el('toastText');
const toastUndoBtn = el('toastUndo');

let toastTimer = 0;
let undoCallback = null;
let editingId = null;
let activeCategory = '';
let searchQuery = '';
let sortMode = 'renewal';
let hasLoadError = false;
let clearAllArmed = false;
let clearAllTimer = 0;

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function tr(key, vars) {
  const lang = currentLang();
  const pack = (typeof appText === 'object' && appText) || {};
  let s = (pack[lang] && pack[lang][key]) || (pack.en && pack.en[key]) || key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll('{' + k + '}', String(v));
  }
  return s;
}

function renderBoldText(target, raw) {
  target.replaceChildren();
  const parts = String(raw).split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      target.append(strong);
    } else if (part) {
      target.append(document.createTextNode(part));
    }
  }
}

function showToast(message, options = {}) {
  if (!toastEl || !toastTextEl) return;
  const durationMs = typeof options.durationMs === 'number' ? options.durationMs : (options.onUndo ? 5000 : 1900);
  clearTimeout(toastTimer);
  undoCallback = typeof options.onUndo === 'function' ? options.onUndo : null;
  toastTextEl.textContent = String(message ?? '');
  toastUndoBtn.hidden = !undoCallback;
  toastUndoBtn.textContent = tr('undo');
  if (typeof toastEl.showPopover === 'function') {
    try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
    try { toastEl.showPopover(); } catch {}
  }
  toastEl.classList.add('show');
  toastTimer = setTimeout(hideToast, durationMs);
}

function hideToast() {
  clearTimeout(toastTimer);
  undoCallback = null;
  toastEl.classList.remove('show');
  if (typeof toastEl.hidePopover === 'function') {
    try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
  }
}

toastUndoBtn.onclick = () => {
  const fn = undoCallback;
  hideToast();
  if (fn) fn();
};

function showErrorBar() {
  const bar = el('errorBar');
  if (bar) bar.hidden = false;
}

window.addEventListener('error', () => showErrorBar());
window.addEventListener('unhandledrejection', () => showErrorBar());

function loadState() {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return R.createSampleState(currentLang());
    const parsed = JSON.parse(raw);
    const clean = R.sanitizeState(parsed, currentLang());
    if (!clean) {
      hasLoadError = true;
      return R.createSampleState(currentLang());
    }
    return clean;
  } catch {
    hasLoadError = true;
    return R.createSampleState(currentLang());
  }
}

let state = loadState();
if (hasLoadError) showErrorBar();

function cloneState(s) {
  return JSON.parse(JSON.stringify(s));
}

function saveState() {
  state.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(state));
  } catch {
    // Safari private mode / quota full: keep in-memory state working safely.
  }
}

function applyReleaseLabel() {
  const rel = typeof RELEASE === 'string' ? RELEASE : 'v001';
  el('version').textContent = BETA_LABEL ? rel + ' · ' + tr('betaBadge') : rel;
}

// Populate static selects
for (const code of R.CURRENCIES) {
  el('baseCurrency').add(new Option(code, code));
  el('subCurrency').add(new Option(code, code));
}
languageSel.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) {
  languageSel.add(new Option(text.name, code));
}

function buildCategorySelect() {
  const prev = el('subCategory').value;
  el('subCategory').replaceChildren();
  for (const cat of R.CATEGORIES) {
    el('subCategory').add(new Option(tr('cat_' + cat), cat));
  }
  el('subCategory').value = R.CATEGORIES.includes(prev) ? prev : 'streaming';
}

function buildPresetChips() {
  const wrap = el('presetChips');
  wrap.replaceChildren();
  for (const preset of R.PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-chip';
    btn.textContent = preset.name;
    btn.onclick = () => {
      el('subName').value = preset.name;
      el('subAmount').value = String(preset.amount);
      el('subCurrency').value = preset.currency;
      el('subCycle').value = preset.cycle;
      el('subCategory').value = preset.category;
      syncCustomDaysField();
      updateMonthlyPreview();
      el('formError').hidden = true;
    };
    wrap.append(btn);
  }
}

function buildRatesGrid() {
  const grid = el('ratesGrid');
  grid.replaceChildren();
  for (const code of R.CURRENCIES) {
    const row = document.createElement('label');
    row.className = 'rate-item';
    const label = document.createElement('span');
    label.textContent = code;
    const input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'decimal';
    input.step = 'any';
    input.min = '0.0001';
    input.value = String(state.rates[code] ?? R.DEFAULT_RATES[code]);
    input.disabled = code === 'USD';
    input.setAttribute('aria-label', code + ' per 1 USD');
    input.onchange = () => {
      const val = Number(input.value);
      if (Number.isFinite(val) && val > 0 && val < 1e7) {
        state.rates[code] = val;
        saveState();
        render();
      } else {
        input.value = String(state.rates[code] ?? R.DEFAULT_RATES[code]);
      }
    };
    row.append(label, input);
    grid.append(row);
  }
}

function translate() {
  const code = currentLang();
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = tr('appName');
  el('appTitle').textContent = tr('appName');
  applyReleaseLabel();

  languageSel.options[0].textContent = t.auto;
  languageSel.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  el('subCloseBtn').setAttribute('aria-label', t.close);
  el('baseCurrency').setAttribute('aria-label', tr('baseCurrency'));
  el('sortSelect').setAttribute('aria-label', tr('sortLabel'));
  el('searchInput').setAttribute('placeholder', tr('searchPlaceholder'));
  el('subName').setAttribute('placeholder', tr('fieldNamePlaceholder'));
  el('subNote').setAttribute('placeholder', tr('fieldNotePlaceholder'));
  el('exportIcsBtn').setAttribute('aria-label', tr('exportIcsAria'));

  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = t[node.dataset.text] || messages.en[node.dataset.text];
  }
  for (const node of document.querySelectorAll('[data-i18n]')) {
    node.textContent = tr(node.dataset.i18n);
  }

  renderBoldText(el('guideIntro'), tr('guideIntro'));
  renderBoldText(el('guideMulti'), tr('guideMulti'));
  renderBoldText(el('guideIcs'), tr('guideIcs'));
  renderBoldText(el('guidePrivacy'), tr('guidePrivacy'));

  el('otherApps').setAttribute('aria-label', tr('otherAppsAria'));
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'sub-radar', v: ver, lang: code });
    fb.setAttribute('href', FEEDBACK_BASE + '?' + params.toString());
  }

  buildCategorySelect();
  render();
}

function cycleLabel(item, short = false) {
  const prefix = short ? 'cycleShort_' : 'cycle_';
  if (item.cycle === 'custom') return tr(prefix + 'custom', { n: item.customDays || 30 });
  return tr(prefix + item.cycle);
}

function dueBadge(item, today) {
  if (!item.active) return { text: tr('paused'), cls: 'badge-paused' };
  const occ = R.nextOccurrence(item.nextDate, item.cycle, item.customDays, today);
  if (!occ) return { text: '', cls: '' };
  const d = R.daysUntil(occ, today);
  if (d === 0) return { text: tr('dueToday'), cls: 'badge-soon' };
  if (d === 1) return { text: tr('dueTomorrow'), cls: 'badge-soon' };
  if (d > 1 && d <= 3) return { text: tr('dueInDays', { n: d }), cls: 'badge-soon' };
  if (d > 3) return { text: tr('dueInDays', { n: d }), cls: '' };
  return { text: tr('overdueDays', { n: Math.abs(d) }), cls: 'badge-soon' };
}

function render() {
  const lang = currentLang();
  const today = new Date();
  const summary = R.summarize(state.items, state.baseCurrency, state.rates, today);

  el('baseCurrency').value = state.baseCurrency;
  el('monthlyTotal').textContent = R.formatMoney(summary.monthlyTotal, state.baseCurrency, lang);
  el('annualTotal').textContent = R.formatMoney(summary.annualTotal, state.baseCurrency, lang);
  el('due30Total').textContent = R.formatMoney(summary.due30Total, state.baseCurrency, lang);
  el('activeCountLabel').textContent = String(summary.activeCount);
  el('pausedCountLabel').textContent = summary.pausedCount > 0 ? tr('pausedCount', { n: summary.pausedCount }) : '';
  el('exportIcsBtn').disabled = summary.activeCount === 0;
  el('sampleNotice').hidden = !state.isSample || state.items.length === 0;
  el('clearCatFilter').hidden = !activeCategory;

  // Category stacked bar & interactive legend chips
  const bar = el('categoryBar');
  const legend = el('categoryLegend');
  bar.replaceChildren();
  legend.replaceChildren();

  for (const row of summary.categories) {
    const seg = document.createElement('div');
    seg.className = 'category-seg';
    seg.style.width = (row.share * 100).toFixed(2) + '%';
    seg.style.background = row.color;
    seg.style.opacity = activeCategory && activeCategory !== row.category ? '0.28' : '1';
    bar.append(seg);

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'cat-chip';
    chip.setAttribute('aria-pressed', String(activeCategory === row.category));
    const dot = document.createElement('span');
    dot.className = 'cat-dot';
    dot.style.background = row.color;
    const label = document.createElement('span');
    label.textContent = tr('cat_' + row.category) + ' ' + Math.round(row.share * 100) + '%';
    chip.append(dot, label);
    chip.onclick = () => {
      activeCategory = activeCategory === row.category ? '' : row.category;
      render();
    };
    legend.append(chip);
  }

  // Filter & sort subscription list
  const q = searchQuery.trim().toLowerCase();
  const filtered = state.items.filter(item => {
    if (activeCategory && item.category !== activeCategory) return false;
    if (q) {
      const hay = (item.name + ' ' + item.note + ' ' + tr('cat_' + item.category)).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    if (sortMode === 'amount') {
      return R.monthlyAmount(b, state.baseCurrency, state.rates) - R.monthlyAmount(a, state.baseCurrency, state.rates);
    }
    if (sortMode === 'name') {
      return a.name.localeCompare(b.name, lang);
    }
    const da = R.nextOccurrence(a.nextDate, a.cycle, a.customDays, today) || new Date(9999, 0, 1);
    const db = R.nextOccurrence(b.nextDate, b.cycle, b.customDays, today) || new Date(9999, 0, 1);
    return da - db;
  });

  const list = el('subList');
  list.replaceChildren();
  const empty = el('emptyState');

  if (filtered.length === 0) {
    empty.hidden = false;
    if (state.items.length === 0) {
      el('emptyTitle').textContent = tr('emptyTitle');
      el('emptyDesc').textContent = tr('emptyHint');
      el('emptyActionBtn').textContent = tr('loadSamples');
    } else {
      el('emptyTitle').textContent = tr('emptyFilter');
      el('emptyDesc').textContent = '';
      el('emptyActionBtn').textContent = tr('resetFilter');
    }
    return;
  }
  empty.hidden = true;

  for (const item of filtered) {
    const li = document.createElement('li');
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'sub-card' + (item.active ? '' : ' is-paused');
    card.onclick = () => openSubDialog(item);

    const left = document.createElement('div');
    left.className = 'sub-left';

    const avatar = document.createElement('div');
    avatar.className = 'sub-avatar';
    avatar.style.background = R.CATEGORY_COLORS[item.category] || R.CATEGORY_COLORS.other;
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = Array.from(item.name.trim())[0]?.toUpperCase() || '•';

    const meta = document.createElement('div');
    meta.className = 'sub-meta';

    const titleRow = document.createElement('div');
    titleRow.className = 'sub-title-row';
    const nameSpan = document.createElement('span');
    nameSpan.className = 'sub-name';
    nameSpan.textContent = item.name;
    titleRow.append(nameSpan);

    const badgeInfo = dueBadge(item, today);
    if (badgeInfo.text) {
      const badge = document.createElement('span');
      badge.className = 'badge ' + badgeInfo.cls;
      badge.textContent = badgeInfo.text;
      titleRow.append(badge);
    }

    const details = document.createElement('div');
    details.className = 'sub-details';
    const occ = R.nextOccurrence(item.nextDate, item.cycle, item.customDays, today);
    const detailParts = [tr('cat_' + item.category), cycleLabel(item)];
    if (occ) detailParts.push(R.formatDateISO(occ));
    if (item.note) detailParts.push(item.note);
    details.textContent = detailParts.join(' · ');

    meta.append(titleRow, details);
    left.append(avatar, meta);

    const right = document.createElement('div');
    right.className = 'sub-right';
    right.setAttribute('dir', 'ltr');

    const price = document.createElement('span');
    price.className = 'sub-price';
    price.textContent = R.formatMoney(item.amount, item.currency, lang) + cycleLabel(item, true);

    const eq = document.createElement('span');
    eq.className = 'sub-eq';
    const moEq = R.monthlyAmount(item, state.baseCurrency, state.rates);
    if (item.currency !== state.baseCurrency || item.cycle !== 'monthly') {
      eq.textContent = '≈ ' + tr('perMonthEq', { amt: R.formatMoney(moEq, state.baseCurrency, lang) });
    }

    right.append(price, eq);
    card.append(left, right);
    li.append(card);
    list.append(li);
  }
}

function syncCustomDaysField() {
  el('customDaysWrap').hidden = el('subCycle').value !== 'custom';
}

function updateMonthlyPreview() {
  const amt = Number(el('subAmount').value);
  const cur = el('subCurrency').value;
  const cyc = el('subCycle').value;
  const days = Number(el('subCustomDays').value) || 30;
  if (!Number.isFinite(amt) || amt <= 0) {
    el('monthlyPreview').textContent = tr('monthlyPreview', {
      mo: R.formatMoney(0, state.baseCurrency, currentLang()),
      yr: R.formatMoney(0, state.baseCurrency, currentLang())
    });
    return;
  }
  const mo = R.monthlyAmount({ amount: amt, currency: cur, cycle: cyc, customDays: days }, state.baseCurrency, state.rates);
  el('monthlyPreview').textContent = tr('monthlyPreview', {
    mo: R.formatMoney(mo, state.baseCurrency, currentLang()),
    yr: R.formatMoney(mo * 12, state.baseCurrency, currentLang())
  });
}

function openSubDialog(item = null) {
  editingId = item ? item.id : null;
  el('formError').hidden = true;
  el('subDialogTitle').textContent = item ? tr('editSub') : tr('newSub');
  el('presetBlock').hidden = Boolean(item);
  el('subDeleteBtn').hidden = !item;

  el('subName').value = item ? item.name : '';
  el('subAmount').value = item ? String(item.amount) : '';
  el('subCurrency').value = item ? item.currency : state.baseCurrency;
  el('subCycle').value = item ? item.cycle : 'monthly';
  el('subCustomDays').value = String(item ? (item.customDays || 30) : 30);
  el('subNextDate').value = item ? item.nextDate : R.formatDateISO(R.addDays(new Date(), 30));
  el('subReminder').value = String(item ? item.reminderDays : 3);
  el('subCategory').value = item ? item.category : 'streaming';
  el('subNote').value = item ? item.note : '';
  el('subActive').checked = item ? item.active : true;

  syncCustomDaysField();
  updateMonthlyPreview();
  subDialog.showModal();
  el('subName').focus();
}

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Wire controls
el('help').onclick = () => {
  buildRatesGrid();
  helpDialog.showModal();
};

el('baseCurrency').onchange = () => {
  state.baseCurrency = el('baseCurrency').value;
  saveState();
  render();
};

el('addBtn').onclick = () => openSubDialog(null);
el('subCloseBtn').onclick = () => subDialog.close();
el('subCancelBtn').onclick = () => subDialog.close();

el('subCycle').onchange = () => { syncCustomDaysField(); updateMonthlyPreview(); };
el('subAmount').oninput = updateMonthlyPreview;
el('subCurrency').onchange = updateMonthlyPreview;
el('subCustomDays').oninput = updateMonthlyPreview;

el('subForm').onsubmit = event => {
  event.preventDefault();
  const name = el('subName').value.trim();
  const amount = Number(el('subAmount').value);
  const cycle = el('subCycle').value;
  const customDays = Math.round(Number(el('subCustomDays').value));
  const nextDate = el('subNextDate').value;

  const err = el('formError');
  if (!name) { err.textContent = tr('invalidName'); err.hidden = false; el('subName').focus(); return; }
  if (!Number.isFinite(amount) || amount <= 0) { err.textContent = tr('invalidAmount'); err.hidden = false; el('subAmount').focus(); return; }
  if (cycle === 'custom' && (!Number.isFinite(customDays) || customDays < 1 || customDays > 3650)) {
    err.textContent = tr('invalidDays'); err.hidden = false; el('subCustomDays').focus(); return;
  }
  if (!R.parseDateISO(nextDate)) { err.textContent = tr('invalidDate'); err.hidden = false; el('subNextDate').focus(); return; }

  const entry = R.sanitizeItem({
    id: editingId || ('sub-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6)),
    name,
    amount,
    currency: el('subCurrency').value,
    cycle,
    customDays: cycle === 'custom' ? customDays : 30,
    nextDate,
    reminderDays: Number(el('subReminder').value),
    category: el('subCategory').value,
    note: el('subNote').value.trim(),
    active: el('subActive').checked
  });

  if (!entry) return;
  const prev = cloneState(state);
  if (editingId) {
    const idx = state.items.findIndex(it => it.id === editingId);
    if (idx >= 0) state.items[idx] = entry;
  } else {
    state.items.push(entry);
  }
  // Once user actively edits/adds, clear the sample notice gently if empty replacement happened only on explicit clear.
  if (state.isSample && !editingId) state.isSample = false;
  saveState();
  subDialog.close();
  render();
  showToast(tr('savedMsg', { name: entry.name }), {
    onUndo: () => { state = prev; saveState(); render(); showToast(tr('restoredMsg')); }
  });
};

el('subDeleteBtn').onclick = () => {
  if (!editingId) return;
  const idx = state.items.findIndex(it => it.id === editingId);
  if (idx < 0) return;
  const prev = cloneState(state);
  const removed = state.items[idx];
  state.items.splice(idx, 1);
  saveState();
  subDialog.close();
  render();
  showToast(tr('deletedMsg', { name: removed.name }), {
    durationMs: 5000,
    onUndo: () => { state = prev; saveState(); render(); showToast(tr('restoredMsg')); }
  });
};

el('exportIcsBtn').onclick = () => {
  const result = R.buildIcs(state.items, {
    baseCurrency: state.baseCurrency,
    rates: state.rates,
    lang: currentLang(),
    now: new Date()
  });
  if (result.count === 0) {
    showToast(tr('icsEmpty'));
    return;
  }
  triggerDownload('sub-radar-renewals.ics', result.text, 'text/calendar;charset=utf-8');
  showToast(tr('icsExported', { n: result.count }));
};

el('clearSamplesBtn').onclick = () => {
  const prev = cloneState(state);
  const count = state.items.length;
  state.items = [];
  state.isSample = false;
  activeCategory = '';
  saveState();
  render();
  showToast(tr('clearedMsg', { n: count }), {
    durationMs: 5000,
    onUndo: () => { state = prev; saveState(); render(); showToast(tr('restoredMsg')); }
  });
};

el('searchInput').oninput = () => {
  searchQuery = el('searchInput').value;
  render();
};

el('sortSelect').onchange = () => {
  sortMode = el('sortSelect').value;
  render();
};

el('clearCatFilter').onclick = () => {
  activeCategory = '';
  render();
};

el('emptyActionBtn').onclick = () => {
  if (state.items.length === 0) {
    state = R.createSampleState(currentLang());
    activeCategory = '';
    searchQuery = '';
    el('searchInput').value = '';
    saveState();
    render();
  } else {
    activeCategory = '';
    searchQuery = '';
    el('searchInput').value = '';
    render();
  }
};

el('resetRatesBtn').onclick = () => {
  state.rates = { ...R.DEFAULT_RATES };
  saveState();
  buildRatesGrid();
  render();
  showToast(tr('ratesResetMsg'));
};

el('exportJsonBtn').onclick = () => {
  const filename = 'sub-radar-backup-' + R.formatDateISO(new Date()) + '.json';
  triggerDownload(filename, JSON.stringify(state, null, 2) + '\n', 'application/json;charset=utf-8');
  showToast(tr('backupExported'));
};

el('importJsonInput').onchange = async event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const clean = R.sanitizeState(parsed, currentLang());
    if (!clean) throw Error('Invalid backup');
    const prev = cloneState(state);
    state = clean;
    activeCategory = '';
    saveState();
    buildRatesGrid();
    render();
    showToast(tr('backupImported', { n: state.items.length }), {
      durationMs: 5000,
      onUndo: () => { state = prev; saveState(); buildRatesGrid(); render(); showToast(tr('restoredMsg')); }
    });
  } catch {
    showToast(tr('backupInvalid'), { durationMs: 3200 });
  }
};

function resetClearAllBtn() {
  clearAllArmed = false;
  clearTimeout(clearAllTimer);
  el('clearAllBtn').textContent = tr('clearAll');
}

el('clearAllBtn').onclick = () => {
  if (!clearAllArmed) {
    clearAllArmed = true;
    el('clearAllBtn').textContent = tr('confirmClearAll');
    clearAllTimer = setTimeout(resetClearAllBtn, 4500);
    return;
  }
  resetClearAllBtn();
  const prev = cloneState(state);
  const count = state.items.length;
  state.items = [];
  state.isSample = false;
  activeCategory = '';
  saveState();
  render();
  showToast(tr('clearedMsg', { n: count }), {
    durationMs: 5000,
    onUndo: () => { state = prev; saveState(); render(); showToast(tr('restoredMsg')); }
  });
};

el('shareBtn').onclick = async () => {
  const shareUrl = location.protocol === 'file:'
    ? 'https://peterkuo.github.io/sub-radar/'
    : location.origin + location.pathname;
  const text = tr('shareText');
  if (navigator.share) {
    try {
      await navigator.share({ title: tr('appName'), text, url: shareUrl });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text + '\n' + shareUrl);
    showToast(tr('shareCopied'));
  } catch {
    showToast(tr('shareFailed'), { durationMs: 2800 });
  }
};

languageSel.onchange = () => {
  choice = matchLanguage(languageSel.value);
  try {
    if (choice) localStorage.setItem(LANG_KEY, choice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

el('reloadApp').onclick = () => history.go(0);
el('resetCorrupt').onclick = () => {
  try { localStorage.removeItem(DATA_KEY); } catch {}
  state = R.createSampleState(currentLang());
  saveState();
  el('errorBar').hidden = true;
  render();
  showToast(tr('restoredMsg'));
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });

// Keyboard shortcut: '?' opens Help when not typing in an input.
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (event.key === '?' && !helpDialog.open && !subDialog.open) {
    event.preventDefault();
    buildRatesGrid();
    helpDialog.showModal();
  }
});

buildPresetChips();
translate();
