import * as store from './store.js';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'THB', 'IDR', 'MYR', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD', 'LKR', 'NPR', 'VND', 'HKD', 'CNY', 'KRW', 'QAR', 'SAR', 'TRY', 'ZAR'];
const PACK_CATS = ['Documents', 'Clothes', 'Toiletries', 'Electronics', 'Meds', 'Food & perishables', 'Misc'];
const SPEND_CATS = [
  ['stay', 'Stay'], ['transport', 'Transport'], ['food', 'Food & drink'], ['activities', 'Activities'],
  ['connectivity', 'SIM & fees'], ['shopping', 'Shopping'], ['other', 'Other'],
];
const EXPENSE_CATS = SPEND_CATS.filter(([id]) => id !== 'shopping');
const METHODS = ['Card', 'Cash', 'UPI', 'Other'];
const RETURN = [['back', 'Back'], ['used', 'Used up'], ['lost', 'Lost'], ['left', 'Left there'], ['gave', 'Gave away']];
const TABS = [['overview', 'Overview'], ['route', 'Route'], ['pack', 'Pack'], ['spend', 'Spend'], ['bought', 'Bought'], ['photos', 'Photos'], ['tally', 'Tally']];
const BACKUP_NUDGE_DAYS = 7;
const PHOTO_MAX_EDGE = 1600;
const PHOTO_QUALITY = 0.82;
const MAX_PER_DAY_QTY = 7;
const MS_DAY = 86400000;

const STARTER = [
  ['Passport', 'Documents'], ['Visa / permits', 'Documents'], ['Tickets & bookings (offline copy)', 'Documents'],
  ['ID card', 'Documents'], ['Travel insurance', 'Documents'], ['Cards + some cash', 'Documents'],
  ['T-shirts', 'Clothes', 'perDay'], ['Underwear', 'Clothes', 'perDay'], ['Socks', 'Clothes', 'perDay'],
  ['Trousers / shorts', 'Clothes', 2], ['Sleepwear', 'Clothes'], ['Light jacket', 'Clothes'],
  ['Walking shoes', 'Clothes'], ['Sandals', 'Clothes'],
  ['Toothbrush', 'Toiletries'], ['Toothpaste', 'Toiletries', 1, true], ['Shampoo', 'Toiletries', 1, true],
  ['Deodorant', 'Toiletries', 1, true], ['Sunscreen', 'Toiletries', 1, true], ['Moisturiser', 'Toiletries', 1, true], ['Razor', 'Toiletries'],
  ['Phone charger', 'Electronics'], ['Power bank', 'Electronics'], ['Universal adapter', 'Electronics'], ['Earphones', 'Electronics'],
  ['Prescription meds', 'Meds', 1, true], ['First-aid basics', 'Meds', 1, true], ['Motion-sickness tablets', 'Meds', 1, true],
  ['Snacks', 'Food & perishables', 1, true], ['Instant food packs', 'Food & perishables', 2, true],
  ['Water bottle', 'Misc'], ['Sunglasses', 'Misc'], ['Day bag', 'Misc'], ['Laundry bag', 'Misc'], ['Luggage lock', 'Misc'],
];

let state = store.loadState();
let lastRoute = '';
const ui = { packFilter: 'all', spendView: 'list' };

/* ---------------- utilities ---------------- */
const uid = () => crypto.randomUUID();
const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const dayNum = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / MS_DAY);
const addDays = (iso, n) => new Date((dayNum(iso) + n) * MS_DAY).toISOString().slice(0, 10);
const nightsBetween = (a, b) => (a && b ? Math.max(0, dayNum(b) - dayNum(a)) : 0);
const fmtDate = (iso, opts = { day: 'numeric', month: 'short' }) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, opts) : '—');
const fmtRange = (a, b) => (a ? `${fmtDate(a)}${b ? ` – ${fmtDate(b)}` : ''}` : 'Dates not set');
const code = (place) => (place || '···').replace(/[^\p{L}]/gu, '').slice(0, 3).toUpperCase() || '···';
const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
const byId = (list, id) => list.find((x) => x.id === id);

function money(n, cur, exact = false) {
  if (n == null || Number.isNaN(n)) return '—';
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency', currency: cur,
      maximumFractionDigits: exact || Math.abs(n) < 100 ? 2 : 0,
      minimumFractionDigits: 0,
    }).format(n);
  } catch {
    return `${cur} ${Number(n).toFixed(2)}`;
  }
}

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    else if (k === 'value' || k === 'checked' || k === 'selected') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const ICON_PATH = 'M6 9h20v16a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V9Zm5 0V7a5 5 0 0 1 10 0v2M6 15h20';
function logo() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', ICON_PATH);
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '2.4');
  p.setAttribute('stroke-linejoin', 'round');
  svg.append(p);
  return svg;
}

let toastTimer;
function toast(msg, action) {
  const el = document.getElementById('toast');
  el.replaceChildren(h('span', null, msg), action ? h('button', { onclick: () => { el.classList.remove('show'); action.fn(); } }, action.label) : null);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 6000 : 2600);
}

let persistAsked = false;
function commit(mutate) {
  mutate(state);
  try {
    store.saveState(state);
  } catch (err) {
    console.error('Satchel: save failed', err);
    toast('Could not save — device storage is full.');
  }
  if (!persistAsked && navigator.storage?.persist) {
    persistAsked = true;
    navigator.storage.persist().catch(() => {});
  }
  render();
}

function applyTheme() {
  const t = state.settings.theme;
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

/* ---------------- photos ---------------- */
const urlCache = new Map();
async function photoURL(id) {
  if (urlCache.has(id)) return urlCache.get(id);
  const blob = await store.getPhoto(id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urlCache.set(id, url);
  return url;
}
function photoImg(id, cls, alt = '') {
  const img = h('img', { class: cls, alt, decoding: 'async' });
  photoURL(id).then((u) => { if (u) img.src = u; }).catch((err) => console.error('Satchel: photo load failed', err));
  return img;
}
async function compress(file) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', PHOTO_QUALITY));
    return blob || file;
  } catch (err) {
    console.warn('Satchel: could not resize photo, storing original', err);
    return file;
  }
}
async function savePhotoFile(file) {
  const id = uid();
  await store.putPhoto(id, await compress(file));
  return id;
}
async function dropPhoto(id) {
  if (!id) return;
  const url = urlCache.get(id);
  if (url) URL.revokeObjectURL(url);
  urlCache.delete(id);
  await store.deletePhoto(id);
}
function photoIdsOf(trip) {
  return [
    ...trip.photos.map((p) => p.id),
    ...trip.expenses.map((e) => e.photoId),
    ...trip.purchases.map((p) => p.photoId),
  ].filter(Boolean);
}

/* ---------------- trip maths ---------------- */
function tripStatus(t) {
  const today = todayISO();
  if (!t.start) return 'draft';
  if (today < t.start) return 'upcoming';
  if (t.end && today > t.end) return 'past';
  return 'ongoing';
}
const STATUS_LABEL = { draft: 'Draft', upcoming: 'Upcoming', ongoing: 'On trip', past: 'Home' };

function toHome(t, amount, cur) {
  if (!cur || cur === t.homeCurrency) return amount;
  const rate = Number(t.rates?.[cur]);
  return rate > 0 ? amount * rate : null;
}

function spendLines(t) {
  return [
    ...t.expenses.map((e) => ({ ...e, kind: 'expense' })),
    ...t.purchases.map((p) => ({ ...p, kind: 'purchase', category: 'shopping', note: p.name })),
  ];
}

function totals(t) {
  const out = { home: 0, missing: new Set(), byCat: {}, byStop: {}, byDay: {}, foreign: new Set() };
  for (const line of spendLines(t)) {
    if (line.currency && line.currency !== t.homeCurrency) out.foreign.add(line.currency);
    const v = toHome(t, Number(line.amount) || 0, line.currency);
    if (v == null) { out.missing.add(line.currency); continue; }
    out.home += v;
    out.byCat[line.category || 'other'] = (out.byCat[line.category || 'other'] || 0) + v;
    const stopKey = line.stopId || '_none';
    out.byStop[stopKey] = (out.byStop[stopKey] || 0) + v;
    if (line.date) out.byDay[line.date] = (out.byDay[line.date] || 0) + v;
  }
  return out;
}

function stopForDate(t, iso) {
  const stops = sortedStops(t).filter((s) => s.arrive && iso >= s.arrive);
  const inside = stops.filter((s) => !s.depart || iso <= s.depart);
  return inside.at(-1)?.id || '';
}

function sortedStops(t) {
  return [...t.stops].sort((a, b) => (a.arrive || '9999').localeCompare(b.arrive || '9999'));
}

function routeEnds(t) {
  const stops = sortedStops(t);
  const dest = stops.length ? stops[stops.length - 1].place : '';
  return { from: t.origin || '', to: dest, via: stops.length > 1 ? stops.length - 1 : 0 };
}

function packStats(t) {
  const items = t.packing;
  const packed = items.filter((i) => i.packed);
  return { total: items.length, packed: packed.length };
}

function perDayQty(t) {
  const nights = nightsBetween(t.start, t.end);
  return Math.max(1, Math.min(nights + 1, MAX_PER_DAY_QTY));
}

function starterItems(t) {
  return STARTER.map(([name, category, qty = 1, consumable = false]) => ({
    name, category, qty: qty === 'perDay' ? perDayQty(t) : qty, consumable,
  }));
}

function newPackItem(src) {
  return { id: uid(), name: src.name, category: src.category || 'Misc', qty: Number(src.qty) || 1, consumable: !!src.consumable, packed: false, returnStatus: null, note: src.note || '' };
}

function addItemsToTrip(t, items) {
  const have = new Set(t.packing.map((i) => i.name.trim().toLowerCase()));
  let added = 0;
  for (const it of items) {
    const key = it.name.trim().toLowerCase();
    if (have.has(key)) continue;
    have.add(key);
    t.packing.push(newPackItem(it));
    added += 1;
  }
  return added;
}

function parseQuick(text) {
  const m = text.trim().match(/^(\d{1,3})\s*[x×]?\s+(.+)$/i);
  return m ? { qty: Number(m[1]), name: m[2].trim() } : { qty: 1, name: text.trim() };
}

/* ---------------- sheet (dialog forms) ---------------- */
const sheet = () => document.getElementById('sheet');

function openSheet(title, ...body) {
  const d = sheet();
  d.replaceChildren(
    h('div', { class: 'sheet-head' },
      h('h2', { id: 'sheet-title' }, title),
      h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: () => d.close() }, '✕')),
    ...body,
  );
  if (!d.open) d.showModal();
  return d;
}

function fieldEl(f) {
  const id = `f-${f.name}`;
  const common = { id, name: f.name, required: f.required || null, placeholder: f.placeholder || null };
  let control;
  switch (f.type) {
    case 'textarea':
      control = h('textarea', { ...common, value: f.value ?? '' });
      break;
    case 'select':
      control = h('select', common, f.options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(f.value ?? '') }, l)));
      break;
    case 'chips':
      return h('fieldset', { class: 'chips full' }, h('legend', { class: 'label' }, f.label),
        f.options.map(([v, l]) => h('label', { class: 'chip-opt' },
          h('input', { type: 'radio', name: f.name, value: v, checked: String(v) === String(f.value ?? '') }), h('span', null, l))));
    case 'checkbox':
      return h('label', { class: `inline ${f.half ? '' : 'full'}` },
        h('input', { type: 'checkbox', class: 'check', id, name: f.name, checked: !!f.value }), f.label);
    case 'currency':
      control = h('input', { ...common, type: 'text', list: 'currency-list', value: f.value ?? '', autocapitalize: 'characters', maxlength: 3, pattern: '[A-Za-z]{3}' });
      break;
    case 'photo': {
      const file = h('input', { type: 'file', accept: 'image/*', id, name: f.name });
      const current = f.value ? h('div', { class: 'photo-field' }, photoImg(f.value, '', 'Current photo'),
        h('label', { class: 'inline' }, h('input', { type: 'checkbox', class: 'check', name: `${f.name}__remove` }), 'Remove')) : null;
      return h('div', { class: 'full' }, h('label', { for: id }, h('span', { class: 'label' }, f.label)), current, file);
    }
    case 'number':
      control = h('input', { ...common, type: 'number', inputmode: 'decimal', step: f.step || 'any', min: f.min ?? null, value: f.value ?? '' });
      break;
    default:
      control = h('input', { ...common, type: f.type || 'text', value: f.value ?? '', autocomplete: 'off' });
  }
  return h('label', { class: f.half ? '' : 'full' }, h('span', { class: 'label' }, f.label), control);
}

function formSheet({ title, fields, submitLabel = 'Save', onSubmit, onDelete, deleteLabel = 'Delete' }) {
  const datalist = h('datalist', { id: 'currency-list' }, CURRENCIES.map((c) => h('option', { value: c })));
  const form = h('form', { class: 'sheet-body', novalidate: null },
    datalist,
    fields.map(fieldEl),
    h('div', { class: 'sheet-foot' },
      onDelete ? h('button', { type: 'button', class: 'btn danger', onclick: async () => {
        if (!confirm(`${deleteLabel}? This can't be undone.`)) return;
        await onDelete();
        sheet().close();
      } }, deleteLabel) : null,
      h('button', { type: 'button', class: 'btn quiet', onclick: () => sheet().close() }, 'Cancel'),
      h('button', { type: 'submit', class: 'btn primary' }, submitLabel)));

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const values = {};
    for (const f of fields) {
      const el = form.elements[f.name];
      if (f.type === 'checkbox') values[f.name] = el.checked;
      else if (f.type === 'number') values[f.name] = el.value === '' ? null : Number(el.value);
      else if (f.type === 'photo') {
        values[f.name] = el.files?.[0] || null;
        values[`${f.name}__remove`] = !!form.elements[`${f.name}__remove`]?.checked;
      } else if (f.type === 'currency') values[f.name] = el.value.trim().toUpperCase();
      else values[f.name] = el.value.trim();
    }
    const submitBtn = form.querySelector('[type=submit]');
    submitBtn.disabled = true;
    try {
      await onSubmit(values);
      sheet().close();
    } catch (err) {
      console.error('Satchel: save failed', err);
      toast('Could not save that. Try again.');
    } finally {
      submitBtn.disabled = false;
    }
  });
  openSheet(title, form);
  form.querySelector('input:not([type=checkbox]):not([type=file]):not([type=radio]), select, textarea')?.focus();
  return form;
}

function rateField() {
  return { name: 'rate', label: 'Exchange rate', type: 'number', min: 0 };
}

function wireRate(t, form) {
  const cur = form.elements.currency;
  const rate = form.elements.rate;
  const wrap = rate.closest('label');
  const label = wrap.querySelector('.label');
  const sync = () => {
    const c = cur.value.trim().toUpperCase();
    const foreign = /^[A-Z]{3}$/.test(c) && c !== t.homeCurrency;
    wrap.hidden = !foreign;
    if (!foreign) return;
    label.textContent = `1 ${c} = ? ${t.homeCurrency}`;
    if (!rate.dataset.touched) rate.value = t.rates[c] ?? '';
  };
  rate.addEventListener('input', () => { rate.dataset.touched = '1'; });
  cur.addEventListener('input', sync);
  sync();
}

function applyRate(t, v) {
  if (v.currency !== t.homeCurrency && v.rate > 0) t.rates[v.currency] = v.rate;
}

async function resolvePhoto(oldId, file, remove) {
  if (file) {
    const id = await savePhotoFile(file);
    if (oldId) await dropPhoto(oldId);
    return id;
  }
  if (remove && oldId) { await dropPhoto(oldId); return null; }
  return oldId || null;
}

/* ---------------- forms ---------------- */
function tripForm(trip) {
  const t = trip || {};
  formSheet({
    title: trip ? 'Edit trip' : 'New trip',
    submitLabel: trip ? 'Save' : 'Create trip',
    fields: [
      { name: 'name', label: 'Trip name', value: t.name, required: true, placeholder: 'Bali & Singapore' },
      { name: 'origin', label: 'Leaving from', value: t.origin, placeholder: 'Bengaluru', half: true },
      !trip && { name: 'firstStop', label: 'First destination', placeholder: 'Ubud', half: true },
      { name: 'start', label: 'Depart', type: 'date', value: t.start, half: true },
      { name: 'end', label: 'Return', type: 'date', value: t.end, half: true },
      { name: 'homeCurrency', label: 'Home currency', type: 'currency', value: t.homeCurrency || state.settings.homeCurrency, required: true, half: true },
      { name: 'budget', label: 'Budget (home currency)', type: 'number', value: t.budget || '', half: true, min: 0 },
      !trip && { name: 'starter', label: 'Start with a packing list sized to the trip', type: 'checkbox', value: true },
    ].filter(Boolean),
    onDelete: trip ? async () => {
      await Promise.all(photoIdsOf(trip).map(dropPhoto));
      commit((s) => { s.trips = s.trips.filter((x) => x.id !== trip.id); });
      location.hash = '#/';
    } : null,
    deleteLabel: 'Delete trip',
    onSubmit: (v) => {
      if (v.start && v.end && v.end < v.start) throw new Error('Return is before departure');
      if (trip) {
        commit(() => Object.assign(trip, { name: v.name, origin: v.origin, start: v.start, end: v.end, homeCurrency: v.homeCurrency, budget: v.budget || 0 }));
        return;
      }
      const nt = store.normalizeTrip({ id: uid(), name: v.name, origin: v.origin, start: v.start, end: v.end, homeCurrency: v.homeCurrency, budget: v.budget || 0 });
      if (v.firstStop) nt.stops.push({ id: uid(), place: v.firstStop, arrive: v.start, depart: v.end, stay: '', notes: '' });
      if (v.starter) addItemsToTrip(nt, starterItems(nt));
      commit((s) => { s.trips.push(nt); });
      location.hash = `#/t/${nt.id}/overview`;
    },
  });
}

function stopForm(t, stop) {
  const s = stop || {};
  const last = sortedStops(t).at(-1);
  formSheet({
    title: stop ? 'Edit stop' : 'Add stop',
    fields: [
      { name: 'place', label: 'Place', value: s.place, required: true, placeholder: 'Singapore' },
      { name: 'arrive', label: 'Arrive', type: 'date', value: s.arrive ?? (last?.depart || t.start), half: true },
      { name: 'depart', label: 'Leave', type: 'date', value: s.depart ?? '', half: true },
      { name: 'stay', label: 'Staying at', value: s.stay, placeholder: 'Hotel, Airbnb…', half: true },
      { name: 'currency', label: 'Local currency', type: 'currency', value: s.currency, placeholder: 'THB', half: true },
      { name: 'notes', label: 'Notes', type: 'textarea', value: s.notes, placeholder: 'Booking refs, check-in time, things to do…' },
    ],
    onDelete: stop ? () => commit(() => {
      t.stops = t.stops.filter((x) => x.id !== stop.id);
      for (const e of [...t.expenses, ...t.purchases, ...t.photos]) if (e.stopId === stop.id) e.stopId = '';
    }) : null,
    deleteLabel: 'Delete stop',
    onSubmit: (v) => commit(() => {
      if (stop) Object.assign(stop, v);
      else t.stops.push({ id: uid(), ...v });
    }),
  });
}

function stopOptions(t) {
  return [['', '—'], ...sortedStops(t).map((s) => [s.id, s.place])];
}

function currencyGuess(t, stopId) {
  const recent = [...t.expenses, ...t.purchases].filter((x) => x.stopId === stopId && x.currency).at(-1);
  return recent?.currency || byId(t.stops, stopId)?.currency || t.homeCurrency;
}

function expenseForm(t, exp) {
  const e = exp || {};
  const date = e.date || (tripStatus(t) === 'ongoing' ? todayISO() : t.start || todayISO());
  const stopId = e.stopId ?? stopForDate(t, date);
  const form = formSheet({
    title: exp ? 'Edit expense' : 'Add expense',
    fields: [
      { name: 'amount', label: 'Amount', type: 'number', value: e.amount, required: true, min: 0, half: true },
      { name: 'currency', label: 'Currency', type: 'currency', value: e.currency || currencyGuess(t, stopId), required: true, half: true },
      rateField(),
      { name: 'category', label: 'Category', type: 'chips', value: e.category || 'food', options: EXPENSE_CATS },
      { name: 'note', label: 'What for (optional)', value: e.note, placeholder: 'Dinner at the night market' },
      { name: 'method', label: 'Paid by', type: 'chips', value: e.method || 'Card', options: METHODS.map((m) => [m, m]) },
      { name: 'date', label: 'Date', type: 'date', value: date, half: true },
      { name: 'stopId', label: 'Where', type: 'select', value: stopId, options: stopOptions(t), half: true },
      { name: 'photo', label: 'Receipt photo', type: 'photo', value: e.photoId },
    ],
    onDelete: exp ? async () => {
      await dropPhoto(exp.photoId);
      commit(() => { t.expenses = t.expenses.filter((x) => x.id !== exp.id); });
    } : null,
    onSubmit: async (v) => {
      const photoId = await resolvePhoto(e.photoId, v.photo, v.photo__remove);
      const data = { amount: v.amount, currency: v.currency, note: v.note, category: v.category, method: v.method, date: v.date, stopId: v.stopId, photoId };
      commit(() => {
        applyRate(t, v);
        if (exp) Object.assign(exp, data);
        else t.expenses.push({ id: uid(), ...data });
      });
      maybeAskRate(t, v.currency);
    },
  });
  wireRate(t, form);
}

function purchaseForm(t, item) {
  const p = item || {};
  const date = p.date || (tripStatus(t) === 'ongoing' ? todayISO() : t.start || todayISO());
  const stopId = p.stopId ?? stopForDate(t, date);
  const form = formSheet({
    title: item ? 'Edit purchase' : 'Bought something',
    fields: [
      { name: 'name', label: 'What', value: p.name, required: true, placeholder: 'Kopi Luwak beans' },
      { name: 'qty', label: 'Qty', type: 'number', value: p.qty ?? 1, min: 1, step: 1, half: true },
      { name: 'forWho', label: 'For', value: p.forWho, placeholder: 'Me, or a name', half: true },
      { name: 'amount', label: 'Paid (total)', type: 'number', value: p.amount, required: true, min: 0, half: true },
      { name: 'currency', label: 'Currency', type: 'currency', value: p.currency || currencyGuess(t, stopId), required: true, half: true },
      rateField(),
      { name: 'date', label: 'Date', type: 'date', value: date, half: true },
      { name: 'stopId', label: 'Bought in', type: 'select', value: stopId, options: stopOptions(t), half: true },
      { name: 'shop', label: 'Shop', value: p.shop, placeholder: 'Ubud Art Market' },
      { name: 'photo', label: 'Photo', type: 'photo', value: p.photoId },
      { name: 'inBag', label: 'Packed in my bag for home', type: 'checkbox', value: p.inBag },
    ],
    onDelete: item ? async () => {
      await dropPhoto(item.photoId);
      commit(() => { t.purchases = t.purchases.filter((x) => x.id !== item.id); });
    } : null,
    onSubmit: async (v) => {
      const photoId = await resolvePhoto(p.photoId, v.photo, v.photo__remove);
      const data = { name: v.name, qty: v.qty || 1, forWho: v.forWho, amount: v.amount, currency: v.currency, date: v.date, stopId: v.stopId, shop: v.shop, inBag: v.inBag, photoId };
      commit(() => {
        applyRate(t, v);
        if (item) Object.assign(item, data);
        else t.purchases.push({ id: uid(), ...data });
      });
      maybeAskRate(t, v.currency);
    },
  });
  wireRate(t, form);
}

function maybeAskRate(t, cur) {
  if (cur && cur !== t.homeCurrency && !(Number(t.rates[cur]) > 0)) {
    toast(`Set a ${cur} → ${t.homeCurrency} rate to count it`, { label: 'Set rate', fn: () => rateForm(t, cur) });
  }
}

function rateForm(t, cur) {
  formSheet({
    title: `${cur} rate`,
    fields: [{ name: 'rate', label: `1 ${cur} = ? ${t.homeCurrency}`, type: 'number', value: t.rates[cur] ?? '', required: true, min: 0 }],
    onSubmit: (v) => commit(() => { t.rates[cur] = v.rate; }),
  });
}

function packItemForm(t, item) {
  const it = item || {};
  formSheet({
    title: item ? 'Edit item' : 'Add item',
    fields: [
      { name: 'name', label: 'Item', value: it.name, required: true },
      { name: 'qty', label: 'Qty', type: 'number', value: it.qty ?? 1, min: 1, step: 1, half: true },
      { name: 'category', label: 'Category', type: 'select', value: it.category || 'Misc', options: PACK_CATS.map((c) => [c, c]), half: true },
      { name: 'consumable', label: 'Consumable / perishable (gets used up)', type: 'checkbox', value: it.consumable },
      { name: 'packed', label: 'Packed', type: 'checkbox', value: it.packed },
      { name: 'note', label: 'Note', value: it.note, placeholder: 'In the blue pouch' },
    ],
    onDelete: item ? () => commit(() => { t.packing = t.packing.filter((x) => x.id !== item.id); }) : null,
    onSubmit: (v) => commit(() => {
      if (item) Object.assign(item, { ...v, qty: v.qty || 1 });
      else t.packing.push({ ...newPackItem(v), packed: v.packed });
    }),
  });
}

function templatePicker(t) {
  const others = state.trips.filter((x) => x.id !== t.id && x.packing.length);
  const options = [
    ['starter', `Starter list (${STARTER.length} items, sized to ${plural(nightsBetween(t.start, t.end), 'night')})`],
    ...state.settings.templates.map((tp) => [`tpl:${tp.id}`, `Template: ${tp.name} (${tp.items.length})`]),
    ...others.map((x) => [`trip:${x.id}`, `Copy from trip: ${x.name} (${x.packing.length})`]),
  ];
  formSheet({
    title: 'Add from a list',
    submitLabel: 'Add items',
    fields: [{ name: 'src', label: 'Source', type: 'select', value: 'starter', options }],
    onSubmit: (v) => {
      let items = [];
      if (v.src === 'starter') items = starterItems(t);
      else if (v.src.startsWith('tpl:')) items = byId(state.settings.templates, v.src.slice(4))?.items || [];
      else if (v.src.startsWith('trip:')) items = byId(state.trips, v.src.slice(5))?.packing || [];
      let added = 0;
      commit(() => { added = addItemsToTrip(t, items); });
      toast(added ? `Added ${plural(added, 'item')}` : 'Everything on that list is already here');
    },
  });
}

function saveTemplateForm(t) {
  formSheet({
    title: 'Save as template',
    fields: [{ name: 'name', label: 'Template name', value: `${t.name} list`, required: true }],
    onSubmit: (v) => commit((s) => {
      s.settings.templates.push({ id: uid(), name: v.name, items: t.packing.map(({ name, category, qty, consumable }) => ({ name, category, qty, consumable })) });
    }),
  });
}

async function addPhotos(t, files) {
  if (!files?.length) return;
  toast(`Saving ${plural(files.length, 'photo')}…`);
  const added = [];
  for (const file of files) {
    try {
      const id = await savePhotoFile(file);
      const date = todayISO();
      added.push({ id, caption: '', date, stopId: stopForDate(t, date) });
    } catch (err) {
      console.error('Satchel: photo save failed', err);
    }
  }
  commit(() => { t.photos.push(...added); });
  toast(added.length === files.length ? `Saved ${plural(added.length, 'photo')}` : `Saved ${added.length} of ${files.length} — storage may be full`);
}

function pickPhotos(t) {
  const input = h('input', { type: 'file', accept: 'image/*', multiple: true });
  input.addEventListener('change', () => addPhotos(t, [...input.files]));
  input.click();
}

function photoViewer(t, photo) {
  const idx = t.photos.indexOf(photo);
  const form = h('form', { class: 'sheet-body viewer' },
    h('div', { class: 'full' }, photoImg(photo.id, '', photo.caption || 'Trip photo')),
    h('label', { class: 'full' }, h('span', { class: 'label' }, 'Caption'), h('input', { type: 'text', name: 'caption', value: photo.caption || '' })),
    h('label', null, h('span', { class: 'label' }, 'Date'), h('input', { type: 'date', name: 'date', value: photo.date || '' })),
    h('label', null, h('span', { class: 'label' }, 'Where'), h('select', { name: 'stopId' }, stopOptions(t).map(([v, l]) => h('option', { value: v, selected: v === (photo.stopId || '') }, l)))),
    h('div', { class: 'sheet-foot' },
      h('button', { type: 'button', class: 'btn danger', onclick: async () => {
        if (!confirm('Delete this photo?')) return;
        await dropPhoto(photo.id);
        commit(() => { t.photos = t.photos.filter((p) => p.id !== photo.id); });
        sheet().close();
      } }, 'Delete'),
      idx > 0 ? h('button', { type: 'button', class: 'btn quiet', onclick: () => photoViewer(t, t.photos[idx - 1]) }, '‹ Prev') : null,
      idx < t.photos.length - 1 ? h('button', { type: 'button', class: 'btn quiet', onclick: () => photoViewer(t, t.photos[idx + 1]) }, 'Next ›') : null,
      h('button', { type: 'submit', class: 'btn primary' }, 'Save')));
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    commit(() => Object.assign(photo, { caption: form.elements.caption.value.trim(), date: form.elements.date.value, stopId: form.elements.stopId.value }));
    sheet().close();
  });
  openSheet(`Photo ${idx + 1} of ${t.photos.length}`, form);
}

/* ---------------- shared pieces ---------------- */
function ticket(t, { compact = false, link = false } = {}) {
  const st = tripStatus(t);
  const { from, to, via } = routeEnds(t);
  const tot = totals(t);
  const nights = nightsBetween(t.start, t.end);
  const tag = link ? 'a' : 'section';
  return h(tag, { class: `ticket ${compact ? 'compact' : ''}`, href: link ? `#/t/${t.id}/overview` : null },
    h('div', { class: 'ticket-main' },
      h('span', { class: `stamp ${st}` }, STATUS_LABEL[st]),
      compact ? h('h2', null, t.name) : h('h1', null, t.name),
      h('div', { class: 'route' },
        h('div', null, h('span', { class: 'label' }, 'From'), h('b', { class: 'code' }, code(from)), h('span', { class: 'place' }, from || '—')),
        h('div', { class: 'via' }, h('span', null, via ? `via ${plural(via, 'stop')}` : '✈')),
        h('div', null, h('span', { class: 'label' }, 'To'), h('b', { class: 'code' }, code(to)), h('span', { class: 'place' }, to || 'Add a stop')))),
    h('div', { class: 'ticket-stub' },
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Dates'), h('b', null, fmtRange(t.start, t.end))),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Nights'), h('b', null, t.start && t.end ? nights : '—')),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Spent'), h('b', null, money(tot.home, t.homeCurrency)))));
}

function tripHead(t) {
  const st = tripStatus(t);
  return h('section', { class: 'trip-head' },
    h('span', { class: `stamp ${st}` }, STATUS_LABEL[st]),
    h('h1', null, t.name),
    h('div', { class: 'label' }, `${fmtRange(t.start, t.end)} · ${money(totals(t).home, t.homeCurrency)} spent`));
}

function emptyState(title, text, action) {
  return h('div', { class: 'empty' }, h('h3', null, title), h('p', null, text), action || null);
}

function groupHead(title, right) {
  return h('div', { class: 'group-head' }, h('h3', null, title), right ? h('span', { class: 'label' }, right) : null);
}

function catLabel(id) {
  return SPEND_CATS.find(([k]) => k === id)?.[1] || 'Other';
}

function amountCell(t, amount, cur) {
  const home = toHome(t, Number(amount) || 0, cur);
  const foreign = cur && cur !== t.homeCurrency;
  return h('span', { class: 'amt' },
    money(foreign ? amount : home, foreign ? cur : t.homeCurrency),
    foreign ? h('small', null, home == null ? 'rate needed' : `≈ ${money(home, t.homeCurrency)}`) : null);
}

/* ---------------- views ---------------- */
function homeView() {
  const trips = [...state.trips];
  const days = state.settings.lastBackup ? Math.floor((Date.now() - Date.parse(state.settings.lastBackup)) / MS_DAY) : null;
  const needsBackup = trips.length && (days == null || days >= BACKUP_NUDGE_DAYS);
  const groups = { ongoing: [], upcoming: [], draft: [], past: [] };
  for (const t of trips) groups[tripStatus(t)].push(t);
  groups.upcoming.sort((a, b) => a.start.localeCompare(b.start));
  groups.past.sort((a, b) => (b.end || '').localeCompare(a.end || ''));

  const bar = h('header', { class: 'bar' },
    h('a', { class: 'brand', href: '#/' }, logo(), 'Satchel'),
    h('span', { class: 'spacer' }),
    h('a', { class: 'btn quiet small', href: '#/settings' }, 'Settings & backup'));

  if (!trips.length) {
    return h('div', { class: 'wrap' }, bar,
      h('section', { class: 'hero-empty' },
        h('h1', null, 'Where to next?'),
        h('p', null, 'Pack it, route it, spend it, bring it home. Every trip in one bag — and a tally at the end of what came back, what got used up and what you bought.'),
        h('div', { class: 'row-actions' },
          h('button', { class: 'btn primary', onclick: () => tripForm() }, 'Plan a trip'),
          h('button', { class: 'btn', onclick: loadSample }, 'Explore a sample trip'))));
  }

  const section = (key, title) => (groups[key].length ? [
    h('div', { class: 'section-title' }, h('h2', null, title), h('span', { class: 'label' }, String(groups[key].length))),
    h('div', { class: 'trip-list' }, groups[key].map((t) => ticket(t, { compact: true, link: true }))),
  ] : null);

  return h('div', { class: 'wrap' }, bar,
    h('h1', { class: 'home-title' }, 'Trips'),
    needsBackup ? h('div', { class: 'band warn' },
      h('p', null, days == null ? 'Your trips live only on this device. Save a backup file.' : `Last backup ${plural(days, 'day')} ago.`),
      h('button', { class: 'btn small', onclick: () => exportBackup(true) }, 'Back up now')) : null,
    section('ongoing', 'On the road'),
    section('upcoming', 'Coming up'),
    section('draft', 'Drafts'),
    section('past', 'Been there'),
    h('button', { class: 'fab', onclick: () => tripForm() }, '+ New trip'));
}

function overviewTab(t) {
  const st = tripStatus(t);
  const tot = totals(t);
  const ps = packStats(t);
  const today = todayISO();
  const nights = nightsBetween(t.start, t.end);
  let countdown = null;
  if (st === 'upcoming') {
    const n = dayNum(t.start) - dayNum(today);
    countdown = h('p', { class: 'countdown' }, n === 1 ? 'Leaving ' : 'Leaving in ', h('em', null, n === 1 ? 'tomorrow' : plural(n, 'day')));
  } else if (st === 'ongoing') {
    countdown = h('p', { class: 'countdown' }, 'Day ', h('em', null, String(dayNum(today) - dayNum(t.start) + 1)), t.end ? ` of ${nights + 1}` : '');
  } else if (st === 'past') {
    countdown = h('p', { class: 'countdown' }, 'Back home. ', h('a', { href: `#/t/${t.id}/tally` }, 'See the tally →'));
  }

  const overBudget = t.budget && tot.home > t.budget;
  const todaySpend = tot.byDay[today] || 0;
  const stat = (tab, label, big, of) => h('a', { class: 'stat', href: `#/t/${t.id}/${tab}` }, h('span', { class: 'label' }, label), h('span', { class: 'big' }, big), of ? h('span', { class: 'of' }, of) : null);
  const openTodos = t.todos.filter((x) => !x.done).length;

  const todoInput = h('input', { type: 'text', placeholder: 'Book airport cab, buy forex card…', 'aria-label': 'New to-do' });
  const addTodo = (ev) => {
    ev.preventDefault();
    const text = todoInput.value.trim();
    if (!text) return;
    commit(() => t.todos.push({ id: uid(), text, done: false }));
    document.querySelector('#todo-input')?.focus();
  };
  todoInput.id = 'todo-input';
  const notes = h('textarea', { 'aria-label': 'Trip notes', placeholder: 'Flight numbers, emergency contacts, wifi passwords for the villa…', value: t.notes });
  notes.addEventListener('change', () => commit(() => { t.notes = notes.value; }));

  return [
    countdown,
    h('div', { class: 'stats' },
      stat('pack', 'Packed', `${ps.packed}/${ps.total}`, ps.total ? `${Math.round((ps.packed / ps.total) * 100)}% done` : 'nothing listed'),
      stat('spend', 'Spent', money(tot.home, t.homeCurrency), t.budget ? `${overBudget ? 'over' : 'of'} ${money(t.budget, t.homeCurrency)}` : st === 'ongoing' ? `today ${money(todaySpend, t.homeCurrency)}` : null),
      stat('bought', 'Bought', String(t.purchases.reduce((n, p) => n + (Number(p.qty) || 1), 0)), plural(t.purchases.length, 'purchase')),
      stat('photos', 'Photos', String(t.photos.length), null)),
    tot.missing.size ? h('div', { class: 'band warn' }, h('p', null, `Spend in ${[...tot.missing].join(', ')} isn’t counted yet — add the rate.`),
      [...tot.missing].map((c) => h('button', { class: 'btn small', onclick: () => rateForm(t, c) }, `Set ${c}`))) : null,
    groupHead(st === 'upcoming' || st === 'draft' ? 'Before you go' : 'To-dos', openTodos ? `${openTodos} open` : t.todos.length ? 'all done' : null),
    h('form', { class: 'quick', onsubmit: addTodo }, todoInput, h('button', { class: 'btn', type: 'submit' }, 'Add')),
    t.todos.length ? h('ul', { class: 'list' }, t.todos.map((td) => h('li', { class: td.done ? 'done' : '' },
      h('input', { type: 'checkbox', class: 'check', checked: td.done, 'aria-label': td.text, onchange: () => commit(() => { td.done = !td.done; }) }),
      h('span', { class: 'grow title' }, td.text),
      h('button', { class: 'icon-btn', 'aria-label': `Remove ${td.text}`, onclick: () => commit(() => { t.todos = t.todos.filter((x) => x.id !== td.id); }) }, '✕')))) : null,
    groupHead('Notes'),
    notes,
    h('div', { class: 'row-actions no-print', style: { 'margin-top': '24px' } },
      h('button', { class: 'btn quiet', onclick: () => tripForm(t) }, 'Edit trip details')),
  ];
}

function routeTab(t) {
  const stops = sortedStops(t);
  const tot = totals(t);
  const today = todayISO();
  if (!stops.length) return emptyState('No stops yet', 'Add each city or place you’ll stay. Spend, purchases and photos get tagged to the stop automatically by date.', h('button', { class: 'btn primary', onclick: () => stopForm(t) }, 'Add first stop'));
  return [
    h('ol', { class: 'timeline' },
      t.origin ? h('li', null, h('span', { class: 'label' }, `Depart ${fmtDate(t.start)}`), h('p', { class: 'stop-name' }, t.origin)) : null,
      stops.map((s) => {
        const n = nightsBetween(s.arrive, s.depart);
        const isNow = s.arrive && today >= s.arrive && (!s.depart || today <= s.depart);
        return h('li', { class: isNow ? 'now' : '' },
          h('button', { class: 'link', onclick: () => stopForm(t, s) },
            h('span', { class: 'label' }, `${fmtRange(s.arrive, s.depart)}${n ? ` · ${plural(n, 'night')}` : ''}${isNow ? ' · you are here' : ''}`),
            h('p', { class: 'stop-name' }, s.place),
            s.stay ? h('div', null, s.stay) : null,
            s.notes ? h('div', { class: 'muted' }, s.notes) : null,
            tot.byStop[s.id] ? h('div', { class: 'mono muted' }, `Spent ${money(tot.byStop[s.id], t.homeCurrency)}`) : null));
      }),
      t.origin && t.end ? h('li', null, h('span', { class: 'label' }, `Return ${fmtDate(t.end)}`), h('p', { class: 'stop-name' }, t.origin)) : null),
  ];
}

function packTab(t) {
  const ps = packStats(t);
  const pct = ps.total ? (ps.packed / ps.total) * 100 : 0;
  const input = h('input', { type: 'text', id: 'pack-input', placeholder: '3 t-shirts', 'aria-label': 'Item to pack', autocomplete: 'off' });
  const cat = h('select', { 'aria-label': 'Category' }, PACK_CATS.map((c) => h('option', { value: c, selected: c === (ui.lastCat || 'Misc') }, c)));
  const onAdd = (ev) => {
    ev.preventDefault();
    if (!input.value.trim()) return;
    const { qty, name } = parseQuick(input.value);
    ui.lastCat = cat.value;
    commit(() => t.packing.push(newPackItem({ name, qty, category: cat.value, consumable: cat.value === 'Food & perishables' || cat.value === 'Meds' })));
    document.getElementById('pack-input')?.focus();
  };
  const filterBtn = (id, label) => h('button', { class: 'chip', 'aria-pressed': String(ui.packFilter === id), onclick: () => { ui.packFilter = id; render(); } }, label);
  const visible = t.packing.filter((i) => (ui.packFilter === 'todo' ? !i.packed : ui.packFilter === 'packed' ? i.packed : ui.packFilter === 'consumable' ? i.consumable : true));

  const tools = h('div', { class: 'row-actions no-print' },
    h('button', { class: 'btn small', onclick: () => templatePicker(t) }, 'Add from a list'),
    t.packing.length ? h('button', { class: 'btn small quiet', onclick: () => saveTemplateForm(t) }, 'Save as template') : null,
    ps.packed ? h('button', { class: 'btn small quiet', onclick: () => { if (confirm('Untick everything (e.g. to repack for the trip home)?')) commit(() => t.packing.forEach((i) => { i.packed = false; })); } }, 'Untick all') : null);

  if (!t.packing.length) {
    return [h('form', { class: 'quick pack-quick', onsubmit: onAdd }, input, cat, h('button', { class: 'btn', type: 'submit' }, 'Add')),
      emptyState('Nothing to pack yet', 'Type an item above, or start from the starter list — it sizes clothes to the number of nights.', tools)];
  }
  return [
    h('div', { class: 'label' }, `${ps.packed} of ${ps.total} packed`),
    h('div', { class: 'meter' }, h('i', { style: { '--pct': `${pct}%` } })),
    h('form', { class: 'quick pack-quick', onsubmit: onAdd }, input, cat, h('button', { class: 'btn', type: 'submit' }, 'Add')),
    h('div', { class: 'filters' }, filterBtn('all', 'All'), filterBtn('todo', 'To pack'), filterBtn('packed', 'Packed'), filterBtn('consumable', 'Consumables')),
    PACK_CATS.map((c) => {
      const items = visible.filter((i) => i.category === c);
      if (!items.length) return null;
      const done = items.filter((i) => i.packed).length;
      return [groupHead(c, `${done}/${items.length}`),
        h('ul', { class: 'list' }, items.map((i) => h('li', { class: i.packed ? 'done' : '' },
          h('input', { type: 'checkbox', class: 'check', checked: i.packed, 'aria-label': `Packed ${i.name}`, onchange: () => commit(() => { i.packed = !i.packed; }) }),
          h('button', { class: 'link', onclick: () => packItemForm(t, i) },
            h('span', { class: 'title' }, i.name, i.consumable ? h('span', { class: 'tag consumable' }, 'consumable') : null),
            i.note ? h('div', { class: 'sub' }, i.note) : null),
          i.qty > 1 ? h('span', { class: 'amt' }, `×${i.qty}`) : null)))];
    }),
    !visible.length ? h('p', { class: 'muted' }, 'Nothing matches this filter.') : null,
    h('div', { style: { 'margin-top': '24px' } }, tools),
  ];
}

function spendTab(t) {
  const tot = totals(t);
  const lines = spendLines(t).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (!lines.length) return emptyState('No spending logged', 'Log each expense in whatever currency you paid. Set the rate once and everything converts to your home currency.', h('button', { class: 'btn primary', onclick: () => expenseForm(t) }, 'Add expense'));
  const days = Math.max(1, Object.keys(tot.byDay).length);
  const over = t.budget && tot.home > t.budget;
  const maxCat = Math.max(...Object.values(tot.byCat), 1);
  const stops = sortedStops(t);
  const maxStop = Math.max(...Object.values(tot.byStop), 1);
  const byDate = {};
  for (const l of lines) (byDate[l.date || ''] ||= []).push(l);

  return [
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('span', { class: 'label' }, 'Total'), h('span', { class: 'big' }, money(tot.home, t.homeCurrency))),
      h('div', { class: 'stat' }, h('span', { class: 'label' }, 'Per day'), h('span', { class: 'big' }, money(tot.home / days, t.homeCurrency)), h('span', { class: 'of' }, `over ${plural(days, 'day')} with spend`)),
      t.budget ? h('div', { class: 'stat' }, h('span', { class: 'label' }, over ? 'Over budget' : 'Left'), h('span', { class: 'big' }, money(Math.abs(t.budget - tot.home), t.homeCurrency)), h('span', { class: 'of' }, `of ${money(t.budget, t.homeCurrency)}`)) : null),
    t.budget ? h('div', { class: `meter ${over ? 'over' : ''}` }, h('i', { style: { '--pct': `${Math.min(100, (tot.home / t.budget) * 100)}%` } })) : null,
    tot.missing.size ? h('div', { class: 'band warn' }, h('p', null, `Not counted until you add a rate: ${[...tot.missing].join(', ')}`),
      [...tot.missing].map((c) => h('button', { class: 'btn small', onclick: () => rateForm(t, c) }, `Set ${c}`))) : null,

    groupHead('By category'),
    h('div', { class: 'bars' }, SPEND_CATS.filter(([id]) => tot.byCat[id]).sort((a, b) => tot.byCat[b[0]] - tot.byCat[a[0]]).map(([id, label]) =>
      h('div', { class: 'bar-row' }, h('span', null, label), h('span', { class: 'track' }, h('i', { style: { '--pct': `${(tot.byCat[id] / maxCat) * 100}%` } })), h('span', { class: 'v' }, money(tot.byCat[id], t.homeCurrency))))),

    stops.length ? [groupHead('By stop'), h('div', { class: 'bars' }, [...stops, { id: '_none', place: 'Untagged' }].filter((s) => tot.byStop[s.id]).map((s) =>
      h('div', { class: 'bar-row' }, h('span', null, s.place), h('span', { class: 'track' }, h('i', { style: { '--pct': `${(tot.byStop[s.id] / maxStop) * 100}%` } })), h('span', { class: 'v' }, money(tot.byStop[s.id], t.homeCurrency)))))] : null,

    tot.foreign.size ? [groupHead('Exchange rates'), h('ul', { class: 'list' }, [...tot.foreign].map((c) => h('li', null,
      h('span', { class: 'grow mono' }, `1 ${c} = ${Number(t.rates[c]) > 0 ? `${t.rates[c]} ${t.homeCurrency}` : '?'}`),
      h('button', { class: 'btn small quiet', onclick: () => rateForm(t, c) }, 'Edit'))))] : null,

    Object.entries(byDate).map(([date, items]) => [
      groupHead(date ? fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' }) : 'No date', money(items.reduce((s, l) => s + (toHome(t, Number(l.amount) || 0, l.currency) || 0), 0), t.homeCurrency)),
      h('ul', { class: 'list' }, items.map((l) => h('li', null,
        l.photoId ? photoImg(l.photoId, 'thumb', '') : null,
        h('button', { class: 'link', onclick: () => (l.kind === 'purchase' ? purchaseForm(t, byId(t.purchases, l.id)) : expenseForm(t, byId(t.expenses, l.id))) },
          h('span', { class: 'title' }, l.note || catLabel(l.category)),
          h('div', { class: 'sub' }, [catLabel(l.category), l.method, byId(t.stops, l.stopId)?.place].filter(Boolean).join(' · '))),
        amountCell(t, l.amount, l.currency))))]),
  ];
}

function boughtTab(t) {
  if (!t.purchases.length) return emptyState('Nothing bought yet', 'Log souvenirs, gifts and shopping as you go — with a photo — so you know what to pack for home and what it all cost.', h('button', { class: 'btn primary', onclick: () => purchaseForm(t) }, 'Add a purchase'));
  const total = t.purchases.reduce((s, p) => s + (toHome(t, Number(p.amount) || 0, p.currency) || 0), 0);
  const inBag = t.purchases.filter((p) => p.inBag).length;
  const groups = {};
  for (const p of t.purchases) (groups[p.forWho?.trim() || 'Me'] ||= []).push(p);
  return [
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('span', { class: 'label' }, 'Spent shopping'), h('span', { class: 'big' }, money(total, t.homeCurrency))),
      h('div', { class: 'stat' }, h('span', { class: 'label' }, 'In the bag'), h('span', { class: 'big' }, `${inBag}/${t.purchases.length}`))),
    Object.entries(groups).sort(([a], [b]) => (a === 'Me' ? -1 : b === 'Me' ? 1 : a.localeCompare(b))).map(([who, items]) => [
      groupHead(who === 'Me' ? 'For me' : `For ${who}`, plural(items.length, 'item')),
      h('ul', { class: 'list' }, items.map((p) => h('li', null,
        h('input', { type: 'checkbox', class: 'check', checked: !!p.inBag, 'aria-label': `${p.name} packed for home`, title: 'Packed for home', onchange: () => commit(() => { p.inBag = !p.inBag; }) }),
        p.photoId ? photoImg(p.photoId, 'thumb', p.name) : null,
        h('button', { class: 'link', onclick: () => purchaseForm(t, p) },
          h('span', { class: 'title' }, p.qty > 1 ? `${p.name} ×${p.qty}` : p.name, who !== 'Me' ? h('span', { class: 'tag gift' }, 'gift') : null),
          h('div', { class: 'sub' }, [byId(t.stops, p.stopId)?.place, p.shop, p.date && fmtDate(p.date)].filter(Boolean).join(' · '))),
        amountCell(t, p.amount, p.currency))))]),
  ];
}

function photosTab(t) {
  if (!t.photos.length) return emptyState('No photos yet', 'Add photos from your camera roll. They stay on this device, resized to save space, and get tagged to the stop you were at.', h('button', { class: 'btn primary', onclick: () => pickPhotos(t) }, 'Add photos'));
  const groups = {};
  for (const p of t.photos) (groups[p.stopId || ''] ||= []).push(p);
  const stops = [...sortedStops(t), { id: '', place: 'Elsewhere' }];
  return stops.filter((s) => groups[s.id]).map((s) => [
    groupHead(s.place, plural(groups[s.id].length, 'photo')),
    h('div', { class: 'grid-photos' }, groups[s.id].map((p) => h('button', { 'aria-label': p.caption || 'Open photo', onclick: () => photoViewer(t, p) }, photoImg(p.id, '', p.caption || '')))),
  ]);
}

function tallyText(t) {
  const tot = totals(t);
  const packed = t.packing.filter((i) => i.packed);
  const missing = packed.filter((i) => i.returnStatus === 'lost' || i.returnStatus === 'left');
  const restock = packed.filter((i) => i.returnStatus === 'used');
  const lines = [`${t.name} · ${fmtRange(t.start, t.end)}`, `Spent: ${money(tot.home, t.homeCurrency)}${t.budget ? ` (budget ${money(t.budget, t.homeCurrency)})` : ''}`];
  if (t.purchases.length) lines.push('', `Bought (${t.purchases.length}):`, ...t.purchases.map((p) => `• ${p.name}${p.qty > 1 ? ` ×${p.qty}` : ''}${p.forWho ? ` — for ${p.forWho}` : ''} · ${money(p.amount, p.currency || t.homeCurrency)}`));
  if (missing.length) lines.push('', 'Missing:', ...missing.map((i) => `• ${i.name} (${RETURN.find(([k]) => k === i.returnStatus)[1].toLowerCase()})`));
  if (restock.length) lines.push('', 'Restock:', ...restock.map((i) => `• ${i.name}`));
  return lines.join('\n');
}

async function shareText(title, text) {
  try {
    if (navigator.share) { await navigator.share({ title, text }); return; }
    await navigator.clipboard.writeText(text);
    toast('Copied');
  } catch (err) {
    if (err?.name !== 'AbortError') toast('Could not share — try again');
  }
}

function tallyTab(t) {
  const packed = t.packing.filter((i) => i.packed);
  const count = (k) => packed.filter((i) => i.returnStatus === k).length;
  const unchecked = packed.filter((i) => !i.returnStatus).length;
  const missing = packed.filter((i) => i.returnStatus === 'lost' || i.returnStatus === 'left');
  const restock = packed.filter((i) => i.returnStatus === 'used');
  const notInBag = t.purchases.filter((p) => !p.inBag);
  const tot = totals(t);

  const markRest = () => commit(() => packed.forEach((i) => { if (!i.returnStatus) i.returnStatus = i.consumable ? 'used' : 'back'; }));

  return [
    h('p', { class: 'countdown' }, unchecked ? ['Packing up? ', h('em', null, `${unchecked} to check`)] : packed.length ? 'Everything accounted for.' : 'Nothing was ticked as packed.'),
    h('div', { class: 'tally-summary' },
      h('div', null, h('span', { class: 'label' }, 'Coming back'), h('b', null, String(count('back')))),
      h('div', null, h('span', { class: 'label' }, 'Used up'), h('b', null, String(count('used')))),
      h('div', null, h('span', { class: 'label' }, 'Missing'), h('b', null, String(missing.length))),
      h('div', null, h('span', { class: 'label' }, 'Gave away'), h('b', null, String(count('gave')))),
      h('div', null, h('span', { class: 'label' }, 'Bought'), h('b', null, String(t.purchases.length))),
      h('div', null, h('span', { class: 'label' }, 'Spent'), h('b', null, money(tot.home, t.homeCurrency)))),
    h('div', { class: 'row-actions no-print' },
      h('button', { class: 'btn primary', onclick: () => shareText(`${t.name} tally`, tallyText(t)) }, 'Share summary'),
      unchecked ? h('button', { class: 'btn', onclick: markRest }, 'Mark rest: back / used up') : null,
      h('button', { class: 'btn quiet', onclick: () => window.print() }, 'Print')),

    missing.length ? [groupHead('Missing'), h('ul', { class: 'list' }, missing.map((i) => h('li', null, h('span', { class: 'grow title' }, i.name), h('span', { class: 'tag' }, RETURN.find(([k]) => k === i.returnStatus)[1]))))] : null,
    restock.length ? [groupHead('Restock at home', plural(restock.length, 'item')),
      h('ul', { class: 'list' }, restock.map((i) => h('li', null, h('span', { class: 'grow title' }, i.name)))),
      h('button', { class: 'btn small quiet no-print', style: { 'margin-top': '8px' }, onclick: () => shareText('Restock', restock.map((i) => `• ${i.name}`).join('\n')) }, 'Share restock list')] : null,
    notInBag.length ? [groupHead('Bought — not in the bag yet', String(notInBag.length)), h('ul', { class: 'list' }, notInBag.map((p) => h('li', null,
      h('input', { type: 'checkbox', class: 'check', 'aria-label': `${p.name} packed for home`, onchange: () => commit(() => { p.inBag = true; }) }),
      h('span', { class: 'grow title' }, p.name, p.forWho ? h('span', { class: 'tag gift' }, p.forWho) : null))))] : null,

    packed.length ? [groupHead('What you took', `${packed.length - unchecked}/${packed.length} checked`),
      h('ul', { class: 'list' }, packed.map((i) => h('li', null,
        h('div', { class: 'grow' },
          h('span', { class: 'title' }, i.qty > 1 ? `${i.name} ×${i.qty}` : i.name, i.consumable ? h('span', { class: 'tag consumable' }, 'consumable') : null),
          h('div', { class: 'seg', role: 'group', 'aria-label': `Status of ${i.name}` }, RETURN.map(([k, label]) =>
            h('button', { 'data-v': k, 'aria-pressed': String(i.returnStatus === k), onclick: () => commit(() => { i.returnStatus = i.returnStatus === k ? null : k; }) }, label)))))))]
      : emptyState('Tick items as packed first', 'The tally works off what you actually took. Head to Pack and tick things off as they go in the bag.', h('a', { class: 'btn', href: `#/t/${t.id}/pack` }, 'Go to Pack')),
  ];
}

function tripView(t, tab) {
  const counts = { pack: t.packing.length, spend: t.expenses.length + t.purchases.length, bought: t.purchases.length, photos: t.photos.length, route: t.stops.length };
  const fabs = {
    overview: ['+ Expense', () => expenseForm(t)],
    route: ['+ Stop', () => stopForm(t)],
    pack: ['+ Item', () => packItemForm(t)],
    spend: ['+ Expense', () => expenseForm(t)],
    bought: ['+ Bought', () => purchaseForm(t)],
    photos: ['+ Photos', () => pickPhotos(t)],
  };
  const body = { overview: overviewTab, route: routeTab, pack: packTab, spend: spendTab, bought: boughtTab, photos: photosTab, tally: tallyTab }[tab](t);
  return h('div', { class: 'wrap' },
    h('header', { class: 'bar' },
      h('a', { class: 'back', href: '#/' }, '← All trips'),
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn quiet small', onclick: () => tripForm(t) }, 'Edit')),
    tab === 'overview' ? ticket(t) : tripHead(t),
    h('nav', { class: 'tabs', 'aria-label': 'Trip sections' }, TABS.map(([id, label]) =>
      h('a', { href: `#/t/${t.id}/${id}`, 'aria-current': id === tab ? 'page' : null }, label, counts[id] ? h('span', { class: 'count' }, String(counts[id])) : null))),
    h('main', null, body),
    fabs[tab] ? h('button', { class: 'fab no-print', onclick: fabs[tab][1] }, fabs[tab][0]) : null);
}

/* ---------------- settings & backup ---------------- */
function isStandalone() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

async function exportBackup(withPhotos) {
  try {
    const photos = {};
    if (withPhotos) {
      for (const t of state.trips) {
        for (const id of photoIdsOf(t)) {
          const b = await store.getPhoto(id);
          if (b) photos[id] = await blobToDataURL(b);
        }
      }
    }
    const payload = { app: 'satchel', version: store.SCHEMA_VERSION, exportedAt: new Date().toISOString(), state, photos };
    const name = `satchel-backup-${todayISO()}.json`;
    const file = new File([JSON.stringify(payload)], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Satchel backup' });
      } catch (err) {
        if (err?.name === 'AbortError') return;
        throw err;
      }
    } else {
      const a = h('a', { href: URL.createObjectURL(file), download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    commit((s) => { s.settings.lastBackup = new Date().toISOString(); });
    toast('Backup saved');
  } catch (err) {
    console.error('Satchel: export failed', err);
    toast('Backup failed — try without photos');
  }
}

async function dataURLToBlob(url) {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(url);
  if (!m || !m[2]) throw new Error('Unsupported photo encoding');
  const bin = atob(m[3]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] || 'image/jpeg' });
}

function importBackup() {
  const input = h('input', { type: 'file', accept: 'application/json,.json' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data?.app !== 'satchel' || !Array.isArray(data.state?.trips)) throw new Error('Not a Satchel backup');
      const incoming = store.normalizeState(data.state);
      const mode = state.trips.length
        ? (confirm(`Backup has ${plural(incoming.trips.length, 'trip')}.\n\nOK = merge into this device (trips with the same id are replaced)\nCancel = stop`) ? 'merge' : null)
        : 'replace';
      if (!mode) return;
      for (const [id, url] of Object.entries(data.photos || {})) {
        if (typeof url === 'string' && url.startsWith('data:image/')) await store.putPhoto(id, await dataURLToBlob(url));
      }
      commit((s) => {
        const ids = new Set(incoming.trips.map((t) => t.id));
        s.trips = [...s.trips.filter((t) => !ids.has(t.id)), ...incoming.trips];
        const tplIds = new Set(s.settings.templates.map((x) => x.id));
        s.settings.templates.push(...incoming.settings.templates.filter((x) => !tplIds.has(x.id)));
      });
      toast(`Imported ${plural(incoming.trips.length, 'trip')}`);
    } catch (err) {
      console.error('Satchel: import failed', err);
      toast('That file isn’t a Satchel backup');
    }
  });
  input.click();
}

function settingsView() {
  const s = state.settings;
  const usage = h('span', { class: 'mono' }, '…');
  navigator.storage?.estimate?.().then((e) => { usage.textContent = `${(e.usage / 1048576).toFixed(1)} MB used`; }).catch(() => { usage.textContent = 'unknown'; });
  const persisted = h('span', { class: 'mono' }, '…');
  navigator.storage?.persisted?.().then((p) => { persisted.textContent = p ? 'Protected' : isStandalone() ? 'Installed app' : 'Browser may clear it'; }).catch(() => { persisted.textContent = 'unknown'; });

  const cur = h('input', { type: 'text', list: 'currency-list-s', value: s.homeCurrency, maxlength: 3, 'aria-label': 'Default home currency', autocapitalize: 'characters' });
  cur.addEventListener('change', () => {
    const v = cur.value.trim().toUpperCase();
    if (/^[A-Z]{3}$/.test(v)) commit((st) => { st.settings.homeCurrency = v; });
  });
  const theme = h('select', { 'aria-label': 'Theme', onchange: (e) => { commit((st) => { st.settings.theme = e.target.value; }); applyTheme(); } },
    [['auto', 'Match device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => h('option', { value: v, selected: s.theme === v }, l)));

  return h('div', { class: 'wrap' },
    h('header', { class: 'bar' }, h('a', { class: 'back', href: '#/' }, '← All trips')),
    h('h1', { class: 'home-title' }, 'Settings'),

    h('section', { class: 'settings-block' },
      h('h2', null, 'Backup'),
      h('div', { class: 'kv' },
        h('span', null, 'Last backup'), h('span', { class: 'mono' }, s.lastBackup ? fmtDate(s.lastBackup.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' }) : 'never'),
        h('span', null, 'Storage'), usage,
        h('span', null, 'Status'), persisted),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn primary', onclick: () => exportBackup(true) }, 'Back up with photos'),
        h('button', { class: 'btn', onclick: () => exportBackup(false) }, 'Back up (no photos)'),
        h('button', { class: 'btn quiet', onclick: importBackup }, 'Restore / import'))),

    h('section', { class: 'settings-block' },
      h('h2', null, 'Preferences'),
      h('datalist', { id: 'currency-list-s' }, CURRENCIES.map((c) => h('option', { value: c }))),
      h('div', { class: 'kv' }, h('span', null, 'Home currency for new trips'), h('div', { style: { width: '110px' } }, cur), h('span', null, 'Theme'), h('div', { style: { width: '170px' } }, theme))),

    h('section', { class: 'settings-block' },
      h('h2', null, 'Packing templates'),
      s.templates.length ? h('ul', { class: 'list' }, s.templates.map((tp) => h('li', null,
        h('span', { class: 'grow title' }, tp.name, h('span', { class: 'tag' }, `${tp.items.length}`)),
        h('button', { class: 'btn small danger', onclick: () => { if (confirm(`Delete template “${tp.name}”?`)) commit((st) => { st.settings.templates = st.settings.templates.filter((x) => x.id !== tp.id); }); } }, 'Delete'))))
        : h('p', { class: 'muted' }, 'Save any trip’s packing list as a template from its Pack tab.')),

    h('section', { class: 'settings-block prose' },
      h('h2', null, 'Install on your devices'),
      isStandalone() ? h('p', null, 'You’re running the installed app.') : null,
      h('h3', null, 'iPhone / iPad'),
      h('ol', null, h('li', null, 'Open this page in Safari.'), h('li', null, 'Tap Share → Add to Home Screen → Add.'), h('li', null, 'Open Satchel from the Home Screen from then on — the installed app keeps its own data, separate from the Safari tab.')),
      h('h3', null, 'Mac'),
      h('ol', null, h('li', null, 'Safari: File → Add to Dock.'), h('li', null, 'Chrome: the install icon in the address bar.')),
      h('p', { class: 'muted' }, 'Each device keeps its own copy. Move trips between devices with Back up → Restore (AirDrop the file, or keep it in iCloud Drive).')),

    h('section', { class: 'settings-block' },
      h('h2', null, 'Danger zone'),
      h('button', { class: 'btn danger', onclick: async () => {
        if (!confirm('Erase every trip and photo on this device? Back up first — this can’t be undone.')) return;
        await store.clearPhotos();
        urlCache.forEach((u) => URL.revokeObjectURL(u));
        urlCache.clear();
        commit((st) => { st.trips = []; });
        toast('Erased');
      } }, 'Erase everything on this device')));
}

/* ---------------- sample trip ---------------- */
function loadSample() {
  const start = addDays(todayISO(), -3);
  const t = store.normalizeTrip({
    id: uid(), name: 'Bali & Singapore', origin: 'Bengaluru', start, end: addDays(start, 9), homeCurrency: 'INR', budget: 120000,
    rates: { IDR: 0.0053, SGD: 64 },
  });
  const ubud = { id: uid(), place: 'Ubud', arrive: start, depart: addDays(start, 3), stay: 'Villa near Monkey Forest', currency: 'IDR', notes: 'Check-in 2pm. Rice terraces at sunrise.' };
  const semi = { id: uid(), place: 'Seminyak', arrive: addDays(start, 3), depart: addDays(start, 6), stay: 'Beach hostel', currency: 'IDR', notes: '' };
  const sg = { id: uid(), place: 'Singapore', arrive: addDays(start, 6), depart: addDays(start, 9), stay: 'Chinatown hotel', currency: 'SGD', notes: 'MRT card at the airport.' };
  t.stops.push(ubud, semi, sg);
  addItemsToTrip(t, starterItems(t));
  t.packing.forEach((i, n) => { i.packed = n % 5 !== 4; });
  t.todos.push({ id: uid(), text: 'Buy forex card', done: true }, { id: uid(), text: 'Book airport cab', done: false });
  const e = (note, amount, currency, category, day, stop, method = 'Card') => ({ id: uid(), note, amount, currency, category, date: addDays(start, day), stopId: stop.id, method });
  t.expenses.push(
    e('Flights BLR → DPS', 21500, 'INR', 'transport', 0, ubud),
    e('Villa, 3 nights', 2400000, 'IDR', 'stay', 0, ubud),
    e('Dinner at warung', 180000, 'IDR', 'food', 1, ubud, 'Cash'),
    e('Scooter rental', 150000, 'IDR', 'transport', 2, ubud, 'Cash'),
    e('eSIM', 900, 'INR', 'connectivity', 0, ubud, 'UPI'),
  );
  t.purchases.push(
    { id: uid(), name: 'Kopi Luwak beans', qty: 2, forWho: '', amount: 350000, currency: 'IDR', date: addDays(start, 1), stopId: ubud.id, shop: 'Ubud market', inBag: true },
    { id: uid(), name: 'Batik shirt', qty: 1, forWho: 'Dad', amount: 220000, currency: 'IDR', date: addDays(start, 2), stopId: ubud.id, shop: '', inBag: false },
  );
  commit((s) => { s.trips.push(t); });
  location.hash = `#/t/${t.id}/overview`;
}

/* ---------------- router ---------------- */
function render() {
  const app = document.getElementById('app');
  const route = location.hash.replace(/^#\/?/, '').split('/');
  let view;
  if (route[0] === 't') {
    const t = byId(state.trips, route[1]);
    const tab = TABS.some(([id]) => id === route[2]) ? route[2] : 'overview';
    view = t ? tripView(t, tab) : homeView();
    document.title = t ? `${t.name} · Satchel` : 'Satchel';
  } else if (route[0] === 'settings') {
    view = settingsView();
    document.title = 'Settings · Satchel';
  } else {
    view = homeView();
    document.title = 'Satchel';
  }
  app.replaceChildren(view);
  const activeTab = app.querySelector('.tabs [aria-current="page"]');
  if (activeTab) activeTab.parentElement.scrollLeft = activeTab.offsetLeft - (activeTab.parentElement.clientWidth - activeTab.offsetWidth) / 2;
  if (location.hash !== lastRoute) {
    const sameTrip = route[0] === 't' && lastRoute.startsWith(`#/t/${route[1]}/`);
    if (!sameTrip) window.scrollTo(0, 0);
    lastRoute = location.hash;
  }
}

window.addEventListener('hashchange', render);
window.addEventListener('storage', (e) => {
  if (e.key && e.key.startsWith('satchel:')) { state = store.loadState(); render(); }
});

sheet().addEventListener('click', (e) => { if (e.target === sheet()) sheet().close(); });

applyTheme();
render();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) toast('Satchel was updated', { label: 'Reload', fn: () => location.reload() });
    hadController = true;
  });
  navigator.serviceWorker.register('sw.js').catch((err) => console.error('Satchel: offline mode unavailable', err));
}
