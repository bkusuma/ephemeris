/**
 * EPHEMERIS — Master Observatory Bootstrap, Unified Clock Loop, Theme Engine & Offline PWA Registration
 */

import { store, buildPermalink } from './core/store.js';
import { dateToJD, lstDegrees, getMoonPosition, formatRA } from './core/astronomy.js';
import { initOrrery } from './modules/orrery.js';
import { initPlanisphere } from './modules/planisphere.js';
import { initGravityLab } from './modules/gravity-lab.js';
import { initEphemerisAlmanac } from './modules/ephemeris-almanac.js';
import { initFieldJournal } from './modules/field-journal.js';
import { initCommandPalette } from './modules/command-palette.js';
import { initStaticLedger } from './modules/static-ledger.js';

const THEME_META_COLORS = {
  vellum: '#f4efe4',
  starlight: '#111722',
  red: '#130c0b'
};

function createToastNotifier() {
  const stack = document.getElementById('toast-stack');
  return function notify(message) {
    if (!stack) return;
    while (stack.children.length >= 2) {
      stack.firstElementChild?.remove();
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 220ms ease';
      setTimeout(() => el.remove(), 240);
    }, 2800);
  };
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_META_COLORS[theme] || THEME_META_COLORS.vellum);
  document.querySelectorAll('[data-theme-pick]').forEach(btn => {
    const active = btn.dataset.themePick === theme;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function registerOfflineServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return;
  }
  window.addEventListener('load', () => {
    // Strictly relative URL so Service Worker scopes cleanly under /<repo>/ on GitHub Pages!
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Non-fatal in private browsing or restricted sandboxes
    });
  });
}

function initMastheadNavigation() {
  const links = [...document.querySelectorAll('.nav-chapter[data-chapter]')];
  const sections = links
    .map(l => document.getElementById(l.dataset.chapter))
    .filter(Boolean);

  if (!('IntersectionObserver' in window) || sections.length === 0) return;

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        links.forEach(l => l.classList.toggle('is-active', l.dataset.chapter === id));
        store.update({ activeChapter: id.replace('chapter-', '') }, { silent: true });
      }
    }
  }, { rootMargin: '-30% 0px -55% 0px' });

  sections.forEach(s => observer.observe(s));
}

function bootstrap() {
  const notify = createToastNotifier();

  // Apply initial theme & wire switcher
  applyTheme(store.get().theme);
  document.querySelectorAll('[data-theme-pick]').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.themePick;
      store.update({ theme: next });
      applyTheme(next);
      const label = next === 'vellum' ? 'Archival Vellum' : next === 'starlight' ? 'Starlight Ink' : 'Red-Light Night Vision';
      notify(`Viewing mode set to ${label}.`);
    });
  });

  // Share Permalink button in header
  document.getElementById('header-share-btn')?.addEventListener('click', async () => {
    const url = buildPermalink(store.get());
    try {
      await navigator.clipboard.writeText(url);
      notify('Copied shareable observatory permalink to clipboard.');
    } catch {
      window.location.hash = url.split('#')[1] || '';
      notify('Updated URL hash with shareable observatory permalink.');
    }
  });

  store.subscribe((st, patch) => {
    if ('theme' in patch) applyTheme(st.theme);
  });

  // Initialize Observatory Modules
  let planisphereApi = null;
  let journalApi = null;

  const orreryApi = initOrrery({
    notify,
    onLogTarget: (t) => journalApi?.prefillTarget(t)
  });

  planisphereApi = initPlanisphere({
    notify,
    onLogTarget: (t) => journalApi?.prefillTarget(t)
  });

  const gravityApi = initGravityLab({ notify });
  const almanacApi = initEphemerisAlmanac({ notify });

  journalApi = initFieldJournal({
    notify,
    onLocateOnSky: (id) => {
      document.getElementById('chapter-planisphere')?.scrollIntoView({ behavior: 'smooth' });
      const ok = planisphereApi?.focusObjectById(id);
      if (!ok) notify(`${id} is currently below the local horizon at this epoch.`);
    }
  });

  initCommandPalette({
    notify,
    onFocusSkyObject: (id) => planisphereApi?.focusObjectById(id)
  });

  initStaticLedger({ notify });
  initMastheadNavigation();
  registerOfflineServiceWorker();

  // Live Telemetry Ribbon DOM references
  const ribUtc = document.getElementById('rib-utc');
  const ribJd = document.getElementById('rib-jd');
  const ribLst = document.getElementById('rib-lst');
  const ribMoon = document.getElementById('rib-moon');
  const ribLoc = document.getElementById('rib-loc');

  function updateRibbon(st) {
    const dt = new Date(st.simTimeMs);
    const jd = dateToJD(st.simTimeMs);
    const lst = lstDegrees(jd, st.lon);
    const moon = getMoonPosition(jd);

    if (ribUtc) ribUtc.textContent = dt.toISOString().replace('T', ' ').slice(0, 19) + 'Z';
    if (ribJd) ribJd.textContent = jd.toFixed(4);
    if (ribLst) ribLst.textContent = formatRA(lst / 15);
    if (ribMoon) ribMoon.textContent = `${moon.phaseName} (${Math.round(moon.illumination * 100)}%)`;
    if (ribLoc) ribLoc.textContent = `${st.locationName} · B${st.bortle}`;
  }

  // Unified Animation Loop (pauses cleanly when tab is hidden)
  let lastFrame = performance.now();
  let lastRibbon = 0;

  function frame(now) {
    const dtSec = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;

    if (!document.hidden) {
      const st = store.get();
      if (st.playing) {
        if (st.liveClock && st.timeSpeedDaysPerSec === 0) {
          store.update({ simTimeMs: Date.now() }, { silent: true });
        } else if (st.timeSpeedDaysPerSec !== 0) {
          const nextMs = st.simTimeMs + st.timeSpeedDaysPerSec * 86400000 * dtSec;
          // Keep date inside valid J2000 ephemeris bounds (1600–2400 AD)
          const clamped = Math.max(Date.UTC(1600, 0, 1), Math.min(Date.UTC(2400, 11, 31), nextMs));
          store.update({ simTimeMs: clamped }, { silent: true });
        }
      }

      orreryApi?.draw(now);
      gravityApi?.draw(now);
      planisphereApi?.tick(now);
      almanacApi?.tick(now);

      if (now - lastRibbon > 250) {
        lastRibbon = now;
        updateRibbon(store.get());
      }
    }

    requestAnimationFrame(frame);
  }

  updateRibbon(store.get());
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
