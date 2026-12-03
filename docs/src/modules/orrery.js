/**
 * Chapter I — Living Heliocentric Orrery (Interactive J2000.0 Keplerian Solar System)
 */

import { SOLAR_BODIES, HISTORICAL_EPOCHS } from '../data/solar-system.js';
import {
  dateToJD,
  getHeliocentricState,
  getOrbitPath,
  getPlanetEphemeris,
  formatRA,
  formatDec,
  AU_KM,
  DEG
} from '../core/astronomy.js';
import { store } from '../core/store.js';
import { orbitalAudio } from '../core/audio.js';

export function initOrrery({ notify, onLogTarget }) {
  const canvas = document.getElementById('orrery-canvas');
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  // Local view state
  let scaleMode = 'harmonic'; // 'harmonic' | 'inner' | 'outer'
  let frameMode = 'sun';      // 'sun' | 'earth'
  let showVectors = true;
  let showMinor = true;
  let showLabels = true;
  let zoom = 1.0;
  let panX = 0;
  let panY = 0;
  let dragging = false;
  let dragStart = { x: 0, y: 0, panX: 0, panY: 0 };
  let screenBodies = [];
  let cachedOrbits = new Map();
  let lastOrbitEpochYear = null;
  let prevLongitudes = new Map();
  let width = 800;
  let height = 560;

  // DOM references
  const bodyStripEl = document.getElementById('orrery-body-strip');
  const dossierEl = document.getElementById('orrery-dossier');
  const hudEl = document.getElementById('orrery-hud');
  const epochSelect = document.getElementById('orrery-epoch-select');
  const dateInput = document.getElementById('orrery-date-input');
  const playBtn = document.getElementById('orrery-play-btn');
  const speedSelect = document.getElementById('orrery-speed-select');
  const audioBtn = document.getElementById('orrery-audio-btn');
  const scaleSeg = document.getElementById('orrery-scale-seg');
  const frameSeg = document.getElementById('orrery-frame-seg');
  const toggleVectorsBtn = document.getElementById('orrery-toggle-vectors');
  const toggleMinorBtn = document.getElementById('orrery-toggle-minor');
  const toggleLabelsBtn = document.getElementById('orrery-toggle-labels');
  const zoomInBtn = document.getElementById('orrery-zoom-in');
  const zoomOutBtn = document.getElementById('orrery-zoom-out');
  const resetViewBtn = document.getElementById('orrery-reset-view');

  // Populate Epoch selector
  if (epochSelect) {
    epochSelect.innerHTML = HISTORICAL_EPOCHS.map(
      ep => `<option value="${ep.id}">${ep.label}</option>`
    ).join('');
    epochSelect.addEventListener('change', () => {
      const ep = HISTORICAL_EPOCHS.find(e => e.id === epochSelect.value);
      if (!ep) return;
      if (ep.iso === null) {
        store.update({ simTimeMs: Date.now(), liveClock: true, timeSpeedDaysPerSec: 0, playing: true });
        if (speedSelect) speedSelect.value = '0';
        notify('Clock synced to present UTC.');
      } else {
        const dt = new Date(ep.iso);
        store.update({ simTimeMs: dt.getTime(), liveClock: false, timeSpeedDaysPerSec: 0, playing: false });
        if (speedSelect) speedSelect.value = '0';
        notify(`${ep.label} — ${ep.note}`);
      }
      syncControls();
    });
  }

  // Populate Planet selector pills
  function renderBodyStrip() {
    if (!bodyStripEl) return;
    const { selectedBodyId, theme } = store.get();
    bodyStripEl.innerHTML = SOLAR_BODIES.map(b => {
      const sw = b.color[theme] || b.color.vellum;
      const sel = b.id === selectedBodyId ? 'is-selected' : '';
      return `<button type="button" class="body-pill ${sel}" data-body="${b.id}" aria-pressed="${b.id === selectedBodyId}">
        <span class="body-swatch" style="background:${sw}"></span>
        <span>${b.symbol} ${b.name}</span>
      </button>`;
    }).join('');
  }

  bodyStripEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-body]');
    if (!btn) return;
    const id = btn.dataset.body;
    store.update({ selectedBodyId: id });
    const body = SOLAR_BODIES.find(b => b.id === id);
    if (body && orbitalAudio.enabled) {
      orbitalAudio.playTone(body.harmonicNote, 1.0, 0.55);
    }
  });

  // Controls binding
  playBtn?.addEventListener('click', () => {
    const st = store.get();
    if (!st.playing && st.timeSpeedDaysPerSec === 0 && !st.liveClock) {
      store.update({ playing: true, timeSpeedDaysPerSec: 15 });
      if (speedSelect) speedSelect.value = '15';
    } else {
      store.update({ playing: !st.playing });
    }
    syncControls();
  });

  speedSelect?.addEventListener('change', () => {
    const val = Number(speedSelect.value);
    if (val === 0) {
      store.update({ timeSpeedDaysPerSec: 0, liveClock: true, simTimeMs: Date.now(), playing: true });
    } else {
      store.update({ timeSpeedDaysPerSec: val, liveClock: false, playing: true });
    }
    syncControls();
  });

  dateInput?.addEventListener('change', () => {
    if (!dateInput.value) return;
    const dt = new Date(dateInput.value + 'T12:00:00Z');
    if (!Number.isNaN(dt.getTime())) {
      store.update({ simTimeMs: dt.getTime(), liveClock: false, playing: false, timeSpeedDaysPerSec: 0 });
      if (speedSelect) speedSelect.value = '0';
      syncControls();
    }
  });

  audioBtn?.addEventListener('click', async () => {
    const on = await orbitalAudio.toggle();
    audioBtn.setAttribute('aria-pressed', String(on));
    audioBtn.classList.toggle('is-active', on);
    audioBtn.textContent = on ? '♫ Harmonics On' : '♫ Harmonics Off';
    notify(on ? 'Harmonices Mundi enabled — planetary passages sound harmonic intervals.' : 'Orbital harmonics muted.');
  });

  scaleSeg?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-scale]');
    if (!btn) return;
    scaleMode = btn.dataset.scale;
    zoom = 1.0;
    panX = 0;
    panY = 0;
    scaleSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  });

  frameSeg?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-frame]');
    if (!btn) return;
    frameMode = btn.dataset.frame;
    panX = 0;
    panY = 0;
    frameSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  });

  toggleVectorsBtn?.addEventListener('click', () => {
    showVectors = !showVectors;
    toggleVectorsBtn.setAttribute('aria-pressed', String(showVectors));
  });
  toggleMinorBtn?.addEventListener('click', () => {
    showMinor = !showMinor;
    toggleMinorBtn.setAttribute('aria-pressed', String(showMinor));
  });
  toggleLabelsBtn?.addEventListener('click', () => {
    showLabels = !showLabels;
    toggleLabelsBtn.setAttribute('aria-pressed', String(showLabels));
  });

  zoomInBtn?.addEventListener('click', () => { zoom = Math.min(4.5, zoom * 1.28); });
  zoomOutBtn?.addEventListener('click', () => { zoom = Math.max(0.45, zoom / 1.28); });
  resetViewBtn?.addEventListener('click', () => { zoom = 1.0; panX = 0; panY = 0; });

  // Canvas pointer pan, click-to-select & wheel zoom
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragStart = { x: e.clientX, y: e.clientY, panX, panY, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (Math.hypot(dx, dy) > 4) dragStart.moved = true;
    panX = dragStart.panX + dx;
    panY = dragStart.panY + dy;
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (!dragStart.moved) {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      let hit = null;
      let best = 24;
      for (const sb of screenBodies) {
        const d = Math.hypot(mx - sb.sx, my - sb.sy);
        if (d < best) {
          best = d;
          hit = sb.body;
        }
      }
      if (hit) {
        store.update({ selectedBodyId: hit.id });
        if (orbitalAudio.enabled) orbitalAudio.playTone(hit.harmonicNote, 0.9, 0.55);
      }
    }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    zoom = Math.max(0.45, Math.min(5.0, zoom * factor));
  }, { passive: false });

  function syncControls() {
    const st = store.get();
    if (playBtn) {
      playBtn.textContent = st.playing ? '❚❚ Pause' : '▶ Play';
      playBtn.setAttribute('aria-pressed', String(st.playing));
    }
    if (dateInput && document.activeElement !== dateInput) {
      const isoDate = new Date(st.simTimeMs).toISOString().slice(0, 10);
      dateInput.value = isoDate;
    }
  }

  // Coordinate projection from heliocentric/geocentric ecliptic AU to canvas px
  function projectAU(x, y, maxR) {
    const r = Math.hypot(x, y);
    if (r < 1e-8) return { sx: width / 2 + panX, sy: height / 2 + panY };
    let mappedR;
    if (scaleMode === 'harmonic') {
      // Smooth non-linear compression keeping inner & outer orbits harmoniously legible
      mappedR = (Math.log(1 + r * 2.2) / Math.log(1 + 42 * 2.2)) * maxR * 0.94;
    } else if (scaleMode === 'inner') {
      mappedR = (r / 3.1) * maxR * 0.92;
    } else {
      mappedR = (r / 34.0) * maxR * 0.92;
    }
    mappedR *= zoom;
    const ang = Math.atan2(y, x);
    // Standard astronomy top-down view: counter-clockwise prograde (y inverted for canvas)
    return {
      sx: width / 2 + panX + Math.cos(ang) * mappedR,
      sy: height / 2 + panY - Math.sin(ang) * mappedR
    };
  }

  function refreshOrbitsIfNeeded(jd) {
    const yr = Math.floor((jd - 2451545.0) / 365.25);
    if (lastOrbitEpochYear !== null && Math.abs(yr - lastOrbitEpochYear) < 5) return;
    lastOrbitEpochYear = yr;
    cachedOrbits.clear();
    for (const b of SOLAR_BODIES) {
      cachedOrbits.set(b.id, getOrbitPath(b, jd, b.comet ? 240 : 140));
    }
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(300, Math.floor(rect.width));
    height = Math.max(360, Math.min(590, Math.floor(width * 0.68)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  let lastDossierUpdate = 0;

  function renderDossier(jd, earthState, states) {
    if (!dossierEl) return;
    const { selectedBodyId, theme } = store.get();
    const body = SOLAR_BODIES.find(b => b.id === selectedBodyId) || SOLAR_BODIES[2];
    const eph = states.get(body.id) || getPlanetEphemeris(body, jd, earthState);
    const swatch = body.color[theme] || body.color.vellum;
    const lightStr = body.id === 'earth' ? '0.00 min (Origin)'
      : eph.lightMinutes >= 60
        ? `${(eph.lightMinutes / 60).toFixed(2)} hr`
        : `${eph.lightMinutes.toFixed(1)} min`;

    dossierEl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;">
        <div>
          <div class="eyebrow">${body.category}</div>
          <h3 style="margin-top:0.25rem;display:flex;align-items:center;gap:0.45rem;">
            <span style="color:${swatch}">${body.symbol}</span> ${body.name}
          </h3>
        </div>
        <button type="button" class="btn btn--sm btn--brass" id="orrery-log-body-btn">+ Log Observation</button>
      </div>
      <p style="font-size:0.86rem;color:var(--ink-secondary);line-height:1.58;">${body.summary}</p>
      <div class="spec-grid">
        <div class="spec-item">
          <span class="spec-label">Heliocentric Dist</span>
          <span class="spec-value">${eph.r.toFixed(4)} AU</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Million km (Sun)</span>
          <span class="spec-value">${((eph.r * AU_KM) / 1e6).toFixed(1)} M km</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Orbital Speed (Vis-Viva)</span>
          <span class="spec-value">${eph.speedKmS.toFixed(2)} km/s</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Light-Travel (Earth)</span>
          <span class="spec-value">${lightStr}</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Ecliptic Lon / Lat</span>
          <span class="spec-value">${eph.lon.toFixed(1)}° / ${eph.lat >= 0 ? '+' : ''}${eph.lat.toFixed(1)}°</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Geocentric RA / Dec</span>
          <span class="spec-value">${body.id === 'earth' ? 'Observer Origin' : `${formatRA(eph.ra).slice(0, 8)}`}</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Sidereal Period</span>
          <span class="spec-value">${body.periodDays >= 730 ? `${(body.periodDays / 365.25).toFixed(2)} yr` : `${body.periodDays.toFixed(1)} d`}</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Eccentricity / Tilt</span>
          <span class="spec-value">${eph.e.toFixed(4)} / ${body.obliquityDeg.toFixed(1)}°</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Mean Radius / Moons</span>
          <span class="spec-value">${body.radiusKm.toLocaleString()} km · ${body.moons}</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Apparent Mag / Elong</span>
          <span class="spec-value">${eph.mag != null ? `${eph.mag.toFixed(1)}m · ${eph.elongationDeg.toFixed(0)}°` : '—'}</span>
        </div>
      </div>
      <div style="font-family:var(--font-mono);font-size:0.71rem;color:var(--ink-muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
        <span>Dec: ${body.id === 'earth' ? '—' : formatDec(eph.dec)}</span>
        <span>Harmonic Ref: ${body.harmonicNote.toFixed(1)} Hz</span>
      </div>
    `;

    dossierEl.querySelector('#orrery-log-body-btn')?.addEventListener('click', () => {
      onLogTarget?.({ id: body.id, name: `${body.name} (${body.symbol})` });
    });
  }

  function draw(nowMs) {
    const st = store.get();
    const jd = dateToJD(st.simTimeMs);
    refreshOrbitsIfNeeded(jd);

    const theme = st.theme;
    const isRed = theme === 'red';
    const bg = isRed ? '#110605' : theme === 'starlight' ? '#0c111b' : '#131d2a';
    const ruleColor = isRed ? 'rgba(218, 78, 60, 0.16)' : 'rgba(229, 214, 186, 0.13)';
    const brassColor = isRed ? '#d85542' : '#d4a65a';
    const labelColor = isRed ? 'rgba(230, 108, 90, 0.88)' : 'rgba(241, 234, 218, 0.86)';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const maxR = Math.min(width, height) * (width < 480 ? 0.39 : 0.435);
    const cx = width / 2 + panX;
    const cy = height / 2 + panY;

    // 1. Engraved Brass Ecliptic Vernier Outer Ring (anchored to viewport center)
    const vernierR = Math.min(width, height) * (width < 480 ? 0.38 : 0.435);
    ctx.save();
    ctx.strokeStyle = isRed ? 'rgba(218, 78, 60, 0.24)' : 'rgba(212, 166, 90, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, vernierR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = isRed ? 'rgba(218, 86, 68, 0.56)' : 'rgba(226, 206, 170, 0.52)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cardinals = { 0: '0° ♈', 90: '90° ♋', 180: '180° ♎', 270: '270° ♑' };
    for (let deg = 0; deg < 360; deg += 15) {
      const a = -deg * DEG;
      const major = deg % 90 === 0;
      const rIn = vernierR - (major ? 9 : 4.5);
      ctx.beginPath();
      ctx.moveTo(width / 2 + Math.cos(a) * rIn, height / 2 + Math.sin(a) * rIn);
      ctx.lineTo(width / 2 + Math.cos(a) * vernierR, height / 2 + Math.sin(a) * vernierR);
      ctx.stroke();
      if (cardinals[deg]) {
        ctx.fillText(cardinals[deg], width / 2 + Math.cos(a) * (vernierR + 18), height / 2 + Math.sin(a) * (vernierR + 18));
      }
    }
    ctx.restore();

    // Compute planetary states
    const earthBody = SOLAR_BODIES.find(b => b.id === 'earth');
    const earthState = getHeliocentricState(earthBody, jd);
    const states = new Map();
    for (const b of SOLAR_BODIES) {
      states.set(b.id, getPlanetEphemeris(b, jd, earthState));
    }

    const offsetX = frameMode === 'earth' ? earthState.x : 0;
    const offsetY = frameMode === 'earth' ? earthState.y : 0;

    // 2. Reference AU concentric hairline rings (heliocentric mode)
    if (frameMode === 'sun') {
      const auTicks = scaleMode === 'inner' ? [0.5, 1, 1.5, 2, 2.5] : scaleMode === 'outer' ? [5, 10, 20, 30] : [1, 5, 10, 30];
      ctx.save();
      ctx.strokeStyle = ruleColor;
      ctx.setLineDash([3, 5]);
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = isRed ? 'rgba(218, 78, 60, 0.42)' : 'rgba(229, 214, 186, 0.34)';
      for (const au of auTicks) {
        const pt = projectAU(au, 0, maxR);
        const rr = Math.abs(pt.sx - cx);
        if (rr < 16 || rr > Math.max(width, height)) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillText(`${au} AU`, cx + rr + 4, cy - 5);
      }
      ctx.restore();
    }

    // 3. Draw Keplerian Orbits
    const visibleBodies = SOLAR_BODIES.filter(b => showMinor || !b.minor);
    for (const b of visibleBodies) {
      const pts = cachedOrbits.get(b.id);
      if (!pts) continue;
      const isSelected = b.id === st.selectedBodyId;
      ctx.save();
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const sp = projectAU(p.x - offsetX, p.y - offsetY, maxR);
        if (idx === 0) ctx.moveTo(sp.sx, sp.sy);
        else ctx.lineTo(sp.sx, sp.sy);
      });
      ctx.closePath();
      ctx.strokeStyle = isSelected
        ? brassColor
        : b.minor
          ? (isRed ? 'rgba(205, 76, 58, 0.24)' : 'rgba(182, 198, 214, 0.22)')
          : (isRed ? 'rgba(218, 86, 68, 0.34)' : 'rgba(229, 214, 186, 0.25)');
      ctx.lineWidth = isSelected ? 1.65 : 0.95;
      if (b.comet) ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Draw Sun
    const sunPt = projectAU(-offsetX, -offsetY, maxR);
    ctx.save();
    const sunGlow = ctx.createRadialGradient(sunPt.sx, sunPt.sy, 2, sunPt.sx, sunPt.sy, 26);
    if (isRed) {
      sunGlow.addColorStop(0, 'rgba(236, 98, 72, 0.95)');
      sunGlow.addColorStop(0.4, 'rgba(196, 56, 40, 0.35)');
      sunGlow.addColorStop(1, 'rgba(196, 56, 40, 0)');
    } else {
      sunGlow.addColorStop(0, 'rgba(255, 232, 174, 0.98)');
      sunGlow.addColorStop(0.35, 'rgba(224, 166, 74, 0.42)');
      sunGlow.addColorStop(1, 'rgba(224, 166, 74, 0)');
    }
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunPt.sx, sunPt.sy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isRed ? '#f06e58' : '#fff0c2';
    ctx.beginPath();
    ctx.arc(sunPt.sx, sunPt.sy, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. Draw Planets, Velocity Vectors, Saturn Rings, Halley Ion Tail & Harmonic Crossings
    screenBodies = [];
    for (const b of visibleBodies) {
      const eph = states.get(b.id);
      const sp = projectAU(eph.x - offsetX, eph.y - offsetY, maxR);
      const isSelected = b.id === st.selectedBodyId;
      screenBodies.push({ body: b, sx: sp.sx, sy: sp.sy });

      // Detect 0° vernal equinox crossing for Harmonices Mundi audio
      const prevLon = prevLongitudes.get(b.id);
      if (prevLon !== undefined && orbitalAudio.enabled && st.playing && Math.abs(st.timeSpeedDaysPerSec) > 0) {
        if ((prevLon > 330 && eph.lon < 30) || (prevLon < 30 && eph.lon > 330)) {
          orbitalAudio.playTone(b.harmonicNote, 0.9, 0.35);
        }
      }
      prevLongitudes.set(b.id, eph.lon);

      // Halley's Comet anti-solar tail when inside 5.5 AU
      if (b.comet && eph.r < 6.5) {
        const dx = sp.sx - sunPt.sx;
        const dy = sp.sy - sunPt.sy;
        const len = Math.hypot(dx, dy) || 1;
        const tailLen = Math.min(44, 52 / Math.max(0.6, eph.r));
        const tx = sp.sx + (dx / len) * tailLen;
        const ty = sp.sy + (dy / len) * tailLen;
        const grad = ctx.createLinearGradient(sp.sx, sp.sy, tx, ty);
        grad.addColorStop(0, isRed ? 'rgba(226, 98, 76, 0.72)' : 'rgba(155, 224, 238, 0.75)');
        grad.addColorStop(1, 'rgba(155, 224, 238, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sp.sx, sp.sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }

      // Tangential velocity vector arrow
      if (showVectors && !b.minor) {
        const tangentAngle = -((eph.lon + 90) * DEG);
        const vLen = Math.min(28, 7 + eph.speedKmS * 0.42);
        const vx = sp.sx + Math.cos(tangentAngle) * vLen;
        const vy = sp.sy + Math.sin(tangentAngle) * vLen;
        ctx.strokeStyle = isSelected ? brassColor : (isRed ? 'rgba(218, 92, 74, 0.48)' : 'rgba(224, 210, 184, 0.42)');
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sp.sx, sp.sy);
        ctx.lineTo(vx, vy);
        ctx.stroke();
      }

      // Planet dot size
      const rDot = b.minor ? 3.2 : b.id === 'jupiter' ? 7.2 : b.id === 'saturn' ? 6.2 : b.id === 'uranus' || b.id === 'neptune' ? 5.0 : 4.2;

      // Selection crosshair reticle
      if (isSelected) {
        ctx.save();
        ctx.strokeStyle = brassColor;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(sp.sx, sp.sy, rDot + 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Saturn's iconic ring ellipse
      if (b.hasRings) {
        ctx.save();
        ctx.translate(sp.sx, sp.sy);
        ctx.rotate(-0.42);
        ctx.strokeStyle = isRed ? 'rgba(222, 108, 86, 0.75)' : 'rgba(232, 208, 152, 0.78)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, rDot * 2.15, rDot * 0.75, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = isRed ? b.color.red : b.color.starlight;
      ctx.beginPath();
      ctx.arc(sp.sx, sp.sy, rDot, 0, Math.PI * 2);
      ctx.fill();

      // Label (flip left near right canvas boundary so outer planets never clip on narrow screens)
      if (showLabels && (!b.minor || isSelected || zoom > 1.2)) {
        ctx.font = isSelected ? '600 11px "Plus Jakarta Sans", sans-serif' : '500 10.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = isSelected ? brassColor : labelColor;
        const nearRight = sp.sx > width - 68;
        ctx.textAlign = nearRight ? 'right' : 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.name, nearRight ? sp.sx - rDot - 7 : sp.sx + rDot + 7, sp.sy - 2);
      }
    }

    // Update HUD & Dossier at ~8 Hz to keep DOM crisp and lightweight
    if (nowMs - lastDossierUpdate > 125) {
      lastDossierUpdate = nowMs;
      const dt = new Date(st.simTimeMs);
      if (hudEl) {
        hudEl.textContent = `EPOCH ${dt.toISOString().replace('T', ' ').slice(0, 19)} UTC  ·  JD ${jd.toFixed(2)}  ·  FRAME: ${frameMode.toUpperCase()}  ·  SCALE: ${scaleMode.toUpperCase()} (${zoom.toFixed(1)}×)`;
      }
      renderDossier(jd, earthState, states);
      syncControls();
    }
  }

  // Subscribe to store updates for immediate UI sync
  store.subscribe((_state, patch) => {
    if ('selectedBodyId' in patch || 'theme' in patch) {
      renderBodyStrip();
      lastDossierUpdate = 0;
    }
    if ('simTimeMs' in patch || 'playing' in patch) {
      syncControls();
    }
  });

  renderBodyStrip();
  syncControls();
  resize();
  window.addEventListener('resize', resize);

  return {
    draw,
    resize,
    forceRefresh() {
      lastDossierUpdate = 0;
      renderBodyStrip();
      syncControls();
    }
  };
}
