const STATE_KEY = 'satchel:v1';
const DB_NAME = 'satchel-photos';
const DB_STORE = 'photos';
export const SCHEMA_VERSION = 1;

export function freshState() {
  return {
    version: SCHEMA_VERSION,
    settings: { homeCurrency: 'INR', theme: 'auto', lastBackup: null, templates: [] },
    trips: [],
  };
}

export function normalizeTrip(t) {
  return {
    id: t.id,
    name: t.name || 'Untitled trip',
    origin: t.origin || '',
    start: t.start || '',
    end: t.end || '',
    homeCurrency: t.homeCurrency || 'INR',
    budget: Number(t.budget) || 0,
    notes: t.notes || '',
    rates: t.rates || {},
    stops: t.stops || [],
    todos: t.todos || [],
    packing: t.packing || [],
    expenses: t.expenses || [],
    purchases: t.purchases || [],
    photos: t.photos || [],
    createdAt: t.createdAt || new Date().toISOString(),
  };
}

export function normalizeState(raw) {
  const base = freshState();
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.trips)) return base;
  return {
    version: SCHEMA_VERSION,
    settings: { ...base.settings, ...(raw.settings || {}) },
    trips: raw.trips.filter((t) => t && t.id).map(normalizeTrip),
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return normalizeState(JSON.parse(raw));
  } catch (err) {
    console.error('Satchel: could not read saved data', err);
  }
  return freshState();
}

export function saveState(state) {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

let dbPromise;
function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(DB_STORE, mode);
    const req = fn(tx.objectStore(DB_STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const putPhoto = (id, blob) => run('readwrite', (s) => s.put(blob, id));
export const getPhoto = (id) => run('readonly', (s) => s.get(id));
export const deletePhoto = (id) => run('readwrite', (s) => s.delete(id));
export const clearPhotos = () => run('readwrite', (s) => s.clear());
