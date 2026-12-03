/**
 * EPHEMERIS — Reactive State Store, URL-Hash Permalink Engine & Local-First IndexedDB Storage
 * Zero servers, zero cookies, zero external telemetry — 100% static GitHub Pages compatible.
 */

import { OBSERVATORIES } from '../data/observatories.js';

const PREFS_KEY = 'ephemeris.prefs.v1';
const JOURNAL_LS_KEY = 'ephemeris.journal.fallback.v1';
const CHECKLIST_LS_KEY = 'ephemeris.checklist.v1';
const DB_NAME = 'ephemeris_observatory_db';
const DB_VERSION = 1;
const STORE_JOURNAL = 'journal_entries';

const SEED_ENTRIES = [
  {
    id: 'seed-m42',
    objectId: 'M42',
    objectName: 'M42 — Great Orion Nebula',
    dateIso: '2026-01-18T22:40:00Z',
    location: 'Mauna Kea Observatory',
    instrument: '10×50 Binoculars',
    seeing: 5,
    bortle: 1,
    notes: 'Trapezium region crisp with sweeping greenish-grey nebulous wings stretching well beyond a full degree. M43 cleanly separated by the dark dust lane.'
  },
  {
    id: 'seed-saturn',
    objectId: 'saturn',
    objectName: 'Saturn (♄)',
    dateIso: '2026-09-12T04:15:00Z',
    location: 'Paranal Observatory (VLT)',
    instrument: '130mm APO Refractor @ 180×',
    seeing: 4,
    bortle: 1,
    notes: 'Razor-thin ring plane shadow cast cleanly across the equatorial belt; Titan and Rhea held steadily alongside faint Enceladus.'
  },
  {
    id: 'seed-m31',
    objectId: 'M31',
    objectName: 'M31 — Andromeda Galaxy',
    dateIso: '2026-10-21T23:10:00Z',
    location: 'Roque de los Muchachos',
    instrument: '8″ Dobsonian @ 48×',
    seeing: 5,
    bortle: 1,
    notes: 'Bright elongated nucleus spanning three eyepiece fields with both major northern dust lanes traced cleanly alongside companions M32 and M110.'
  }
];

function safeReadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJSON(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/** Parse compact URL hash params (#ch=orrery&t=2020-12-21T18:22Z&lat=19.82&lon=-155.47&b=2&th=vellum&p=saturn) */
export function parseHashState() {
  const hash = (window.location.hash || '').replace(/^#/, '');
  if (!hash || !hash.includes('=')) return {};
  const params = new URLSearchParams(hash);
  const parsed = {};
  if (params.has('th') && ['vellum', 'starlight', 'red'].includes(params.get('th'))) {
    parsed.theme = params.get('th');
  }
  if (params.has('t')) {
    const dt = new Date(params.get('t'));
    if (!Number.isNaN(dt.getTime())) {
      parsed.simTimeMs = dt.getTime();
      parsed.liveClock = false;
    }
  }
  if (params.has('lat') && params.has('lon')) {
    const lat = Number(params.get('lat'));
    const lon = Number(params.get('lon'));
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      parsed.lat = lat;
      parsed.lon = lon;
      parsed.locationName = params.get('loc') || `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
    }
  }
  if (params.has('b')) {
    const b = Number(params.get('b'));
    if (Number.isFinite(b) && b >= 1 && b <= 9) parsed.bortle = Math.round(b);
  }
  if (params.has('p')) parsed.selectedBodyId = params.get('p');
  if (params.has('ch')) parsed.activeChapter = params.get('ch');
  return parsed;
}

export function buildPermalink(state) {
  const params = new URLSearchParams();
  params.set('ch', state.activeChapter || 'orrery');
  params.set('th', state.theme);
  params.set('t', new Date(state.simTimeMs).toISOString().slice(0, 16) + 'Z');
  params.set('lat', state.lat.toFixed(3));
  params.set('lon', state.lon.toFixed(3));
  params.set('b', String(state.bortle));
  if (state.selectedBodyId) params.set('p', state.selectedBodyId);
  const base = window.location.href.split('#')[0];
  return `${base}#${params.toString()}`;
}

class ObservatoryStore {
  constructor() {
    const saved = safeReadJSON(PREFS_KEY, {});
    const fromHash = parseHashState();
    const defaultObs = OBSERVATORIES[0]; // Mauna Kea Observatory

    this.state = {
      theme: fromHash.theme || saved.theme || 'vellum',
      simTimeMs: fromHash.simTimeMs ?? Date.now(),
      liveClock: fromHash.liveClock ?? true,
      timeSpeedDaysPerSec: 0, // 0 = real-time when liveClock, otherwise paused/stepping
      playing: true,
      lat: fromHash.lat ?? saved.lat ?? defaultObs.lat,
      lon: fromHash.lon ?? saved.lon ?? defaultObs.lon,
      bortle: fromHash.bortle ?? saved.bortle ?? 2,
      locationId: saved.locationId || defaultObs.id,
      locationName: fromHash.locationName || saved.locationName || defaultObs.name,
      selectedBodyId: fromHash.selectedBodyId || 'earth',
      activeChapter: fromHash.activeChapter || 'orrery',
      reducedMotion: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    };

    this.listeners = new Set();
  }

  get() {
    return this.state;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  update(patch, { silent = false } = {}) {
    const prev = this.state;
    this.state = { ...prev, ...patch };

    // Persist stable user preferences
    if ('theme' in patch || 'lat' in patch || 'lon' in patch || 'bortle' in patch || 'locationId' in patch || 'locationName' in patch) {
      safeWriteJSON(PREFS_KEY, {
        theme: this.state.theme,
        lat: this.state.lat,
        lon: this.state.lon,
        bortle: this.state.bortle,
        locationId: this.state.locationId,
        locationName: this.state.locationName
      });
    }

    if (!silent) {
      for (const fn of this.listeners) {
        try {
          fn(this.state, patch, prev);
        } catch (err) {
          console.error('[Store listener error]', err);
        }
      }
    }
  }
}

export const store = new ObservatoryStore();

/**
 * Local-First IndexedDB Field Journal Repository (with seamless localStorage fallback).
 */
class JournalDB {
  constructor() {
    this.dbPromise = null;
  }

  _open() {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(STORE_JOURNAL)) {
            db.createObjectStore(STORE_JOURNAL, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  async getAll() {
    const db = await this._open();
    if (!db) {
      let items = safeReadJSON(JOURNAL_LS_KEY, null);
      if (!items) {
        items = [...SEED_ENTRIES];
        safeWriteJSON(JOURNAL_LS_KEY, items);
      }
      return items.sort((a, b) => (b.dateIso || '').localeCompare(a.dateIso || ''));
    }

    return new Promise((resolve) => {
      const tx = db.transaction(STORE_JOURNAL, 'readonly');
      const req = tx.objectStore(STORE_JOURNAL).getAll();
      req.onsuccess = async () => {
        let rows = req.result || [];
        if (rows.length === 0 && !safeReadJSON('ephemeris.seeded.v1', false)) {
          for (const seed of SEED_ENTRIES) {
            await this.put(seed);
          }
          safeWriteJSON('ephemeris.seeded.v1', true);
          rows = [...SEED_ENTRIES];
        }
        resolve(rows.sort((a, b) => (b.dateIso || '').localeCompare(a.dateIso || '')));
      };
      req.onerror = () => resolve([...SEED_ENTRIES]);
    });
  }

  async put(entry) {
    const clean = {
      id: entry.id || `obs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      objectId: String(entry.objectId || ''),
      objectName: String(entry.objectName || 'Untitled Target').trim(),
      dateIso: entry.dateIso || new Date().toISOString(),
      location: String(entry.location || 'Custom Observatory').trim(),
      instrument: String(entry.instrument || 'Unaided Eye').trim(),
      seeing: Number(entry.seeing) || 3,
      bortle: Number(entry.bortle) || 3,
      notes: String(entry.notes || '').trim()
    };

    const db = await this._open();
    if (!db) {
      const items = safeReadJSON(JOURNAL_LS_KEY, [...SEED_ENTRIES]).filter(e => e.id !== clean.id);
      items.unshift(clean);
      safeWriteJSON(JOURNAL_LS_KEY, items);
      return clean;
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_JOURNAL, 'readwrite');
      tx.objectStore(STORE_JOURNAL).put(clean);
      tx.oncomplete = () => resolve(clean);
      tx.onerror = () => reject(tx.error);
    });
  }

  async remove(id) {
    const db = await this._open();
    if (!db) {
      const items = safeReadJSON(JOURNAL_LS_KEY, []).filter(e => e.id !== id);
      safeWriteJSON(JOURNAL_LS_KEY, items);
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_JOURNAL, 'readwrite');
      tx.objectStore(STORE_JOURNAL).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async replaceAll(entries) {
    const db = await this._open();
    if (!db) {
      safeWriteJSON(JOURNAL_LS_KEY, entries);
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_JOURNAL, 'readwrite');
      const os = tx.objectStore(STORE_JOURNAL);
      os.clear();
      for (const e of entries) os.put(e);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  getObservedSet() {
    return new Set(safeReadJSON(CHECKLIST_LS_KEY, ['M42', 'M31', 'M45']));
  }

  toggleObserved(objectId) {
    const set = this.getObservedSet();
    if (set.has(objectId)) set.delete(objectId);
    else set.add(objectId);
    safeWriteJSON(CHECKLIST_LS_KEY, [...set]);
    return set;
  }

  setObservedList(ids) {
    const set = new Set(ids);
    safeWriteJSON(CHECKLIST_LS_KEY, [...set]);
    return set;
  }
}

export const journalDB = new JournalDB();
