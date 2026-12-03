/**
 * Universal Observatory Command Palette (Cmd/Ctrl+K or /)
 * Instant client-side search across planets, deep-sky objects, bright stars, world observatories,
 * historical astronomical epochs, chapters, and observatory viewing themes.
 */

import { SOLAR_BODIES, HISTORICAL_EPOCHS } from '../data/solar-system.js';
import { DEEP_SKY_OBJECTS } from '../data/deep-sky.js';
import { STARS } from '../data/stars.js';
import { OBSERVATORIES } from '../data/observatories.js';
import { store, buildPermalink } from '../core/store.js';

export function initCommandPalette({ notify, onFocusSkyObject }) {
  const backdrop = document.getElementById('cmd-backdrop');
  const input = document.getElementById('cmd-input');
  const resultsEl = document.getElementById('cmd-results');
  const triggerBtn = document.getElementById('cmd-open-btn');
  if (!backdrop || !input || !resultsEl) return null;

  let activeIdx = 0;
  let currentMatches = [];

  const CHAPTERS = [
    { id: 'chapter-orrery', title: 'Chapter I — Living Heliocentric Orrery', sub: 'Solar System & Time Machine' },
    { id: 'chapter-planisphere', title: 'Chapter II — Celestial Planisphere', sub: 'Live Star Map & SVG Export' },
    { id: 'chapter-gravity', title: 'Chapter III — Gravitational Mechanics & Transfers', sub: 'Symplectic N-Body & Hohmann Δv' },
    { id: 'chapter-almanac', title: 'Chapter IV — Lunar Ephemeris & Solar Analemma', sub: 'Lunations & Twilight Engine' },
    { id: 'chapter-journal', title: 'Chapter V — Field Observer’s Journal', sub: 'IndexedDB Log & Messier Catalog' },
    { id: 'chapter-colophon', title: 'Colophon — Free GitHub Pages Compliance Ledger', sub: 'Static Architecture & Offline Cache' }
  ];

  // Build unified index once
  const INDEX = [
    ...CHAPTERS.map(c => ({
      kind: 'Chapter',
      title: c.title,
      sub: c.sub,
      search: `${c.title} ${c.sub}`.toLowerCase(),
      run: () => document.getElementById(c.id)?.scrollIntoView({ behavior: 'smooth' })
    })),
    ...SOLAR_BODIES.map(b => ({
      kind: 'Solar Body',
      title: `${b.symbol} ${b.name}`,
      sub: `${b.category} · a = ${b.elements.a.toFixed(2)} AU`,
      search: `${b.name} ${b.category} planet orrery`.toLowerCase(),
      run: () => {
        store.update({ selectedBodyId: b.id });
        document.getElementById('chapter-orrery')?.scrollIntoView({ behavior: 'smooth' });
        notify(`Selected ${b.name} in the Heliocentric Orrery.`);
      }
    })),
    ...HISTORICAL_EPOCHS.map(ep => ({
      kind: 'Epoch',
      title: ep.label,
      sub: ep.iso ? ep.iso.slice(0, 10) : 'Live System UTC',
      search: `${ep.label} ${ep.note} date epoch time`.toLowerCase(),
      run: () => {
        if (ep.iso === null) {
          store.update({ simTimeMs: Date.now(), liveClock: true, timeSpeedDaysPerSec: 0, playing: true });
        } else {
          store.update({ simTimeMs: new Date(ep.iso).getTime(), liveClock: false, timeSpeedDaysPerSec: 0, playing: false });
        }
        notify(`Observatory jumped to ${ep.label}.`);
      }
    })),
    ...OBSERVATORIES.map(o => ({
      kind: 'Observatory',
      title: o.name,
      sub: `${o.region} · Bortle ${o.bortle}`,
      search: `${o.name} ${o.region} location city observatory`.toLowerCase(),
      run: () => {
        store.update({ locationId: o.id, locationName: o.name, lat: o.lat, lon: o.lon, bortle: o.bortle });
        document.getElementById('chapter-planisphere')?.scrollIntoView({ behavior: 'smooth' });
        notify(`Relocated to ${o.name}.`);
      }
    })),
    ...DEEP_SKY_OBJECTS.map(d => ({
      kind: 'Deep-Sky',
      title: `${d.id} — ${d.name}`,
      sub: `${d.type} (${d.con}) · ${d.mag.toFixed(1)}m`,
      search: `${d.id} ${d.name} ${d.type} ${d.con} messier ngc`.toLowerCase(),
      run: () => {
        document.getElementById('chapter-planisphere')?.scrollIntoView({ behavior: 'smooth' });
        const found = onFocusSkyObject?.(d.id);
        notify(found ? `Highlighted ${d.id} (${d.name}) on the sky chart.` : `${d.id} (${d.name}) is currently below the local horizon.`);
      }
    })),
    ...STARS.filter(s => s.mag < 2.2).map(s => ({
      kind: 'Bright Star',
      title: `${s.name} (${s.bayer})`,
      sub: `${s.spec} · ${s.mag.toFixed(2)}m · ${s.distLy} ly`,
      search: `${s.name} ${s.bayer} ${s.con} star`.toLowerCase(),
      run: () => {
        document.getElementById('chapter-planisphere')?.scrollIntoView({ behavior: 'smooth' });
        const found = onFocusSkyObject?.(s.id);
        notify(found ? `Highlighted ${s.name} on the Planisphere.` : `${s.name} is currently below your local horizon.`);
      }
    })),
    {
      kind: 'Theme',
      title: 'Switch Theme: Archival Vellum (Daylight Print)',
      sub: 'Warm cotton parchment & iron-gall ink',
      search: 'theme vellum light paper daylight'.toLowerCase(),
      run: () => store.update({ theme: 'vellum' })
    },
    {
      kind: 'Theme',
      title: 'Switch Theme: Starlight Ink (Nocturnal)',
      sub: 'Deep nocturnal slate & antique brass',
      search: 'theme starlight dark night'.toLowerCase(),
      run: () => store.update({ theme: 'starlight' })
    },
    {
      kind: 'Theme',
      title: 'Switch Theme: Red-Light Dark Adaptation',
      sub: 'Preserves scotopic vision for field astronomy',
      search: 'theme red night vision astronomy'.toLowerCase(),
      run: () => store.update({ theme: 'red' })
    },
    {
      kind: 'Action',
      title: 'Copy Shareable Observatory Permalink',
      sub: 'Encodes date, coordinates, Bortle class & theme in URL hash',
      search: 'share link permalink url copy'.toLowerCase(),
      run: async () => {
        const url = buildPermalink(store.get());
        try {
          await navigator.clipboard.writeText(url);
          notify('Copied stateless GitHub Pages permalink to clipboard.');
        } catch {
          window.location.hash = url.split('#')[1] || '';
          notify('Updated address bar hash with shareable observatory permalink.');
        }
      }
    }
  ];

  function open() {
    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
    input.value = '';
    activeIdx = 0;
    renderResults('');
    setTimeout(() => input.focus(), 10);
  }

  function close() {
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  function renderResults(q) {
    const query = q.trim().toLowerCase();
    currentMatches = query
      ? INDEX.filter(item => item.search.includes(query)).slice(0, 14)
      : INDEX.slice(0, 12);
    activeIdx = Math.min(activeIdx, Math.max(0, currentMatches.length - 1));

    if (currentMatches.length === 0) {
      resultsEl.innerHTML = `<div style="padding:1.25rem;text-align:center;color:var(--ink-muted);font-size:0.85rem;">No celestial objects, epochs, or commands matched “${q}”.</div>`;
      return;
    }

    resultsEl.innerHTML = currentMatches.map((item, idx) => `
      <button type="button" class="cmd-item ${idx === activeIdx ? 'is-selected' : ''}" data-cmd-idx="${idx}">
        <div>
          <div style="font-weight:500;font-size:0.88rem;">${item.title}</div>
          <div class="cmd-item-sub">${item.sub}</div>
        </div>
        <span class="cmd-kbd">${item.kind}</span>
      </button>
    `).join('');
  }

  function executeIdx(idx) {
    const item = currentMatches[idx];
    if (!item) return;
    close();
    item.run();
  }

  triggerBtn?.addEventListener('click', open);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  resultsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cmd-idx]');
    if (!btn) return;
    executeIdx(Number(btn.dataset.cmdIdx));
  });

  input.addEventListener('input', () => {
    activeIdx = 0;
    renderResults(input.value);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = (activeIdx + 1) % Math.max(1, currentMatches.length);
      renderResults(input.value);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = (activeIdx - 1 + Math.max(1, currentMatches.length)) % Math.max(1, currentMatches.length);
      renderResults(input.value);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeIdx(activeIdx);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  window.addEventListener('keydown', (e) => {
    const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (backdrop.classList.contains('is-open')) close();
      else open();
    } else if (!isTyping && e.key === '/') {
      e.preventDefault();
      open();
    } else if (e.key === 'Escape' && backdrop.classList.contains('is-open')) {
      close();
    }
  });

  return { open, close };
}
