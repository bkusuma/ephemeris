/**
 * Chapter III — Symplectic N-Body Gravitational Mechanics & Hohmann Transfer Mission Planner
 */

import { NBodyEngine, GRAVITY_PRESETS } from '../core/physics.js';
import { SOLAR_BODIES } from '../data/solar-system.js';
import { computeHohmannTransfer, dateToJD, DEG } from '../core/astronomy.js';
import { store } from '../core/store.js';

export function initGravityLab({ notify }) {
  const nbodyCanvas = document.getElementById('nbody-canvas');
  const hohmannCanvas = document.getElementById('hohmann-canvas');
  if (!nbodyCanvas) return null;

  const nctx = nbodyCanvas.getContext('2d');
  const hctx = hohmannCanvas ? hohmannCanvas.getContext('2d') : null;

  const engine = new NBodyEngine(GRAVITY_PRESETS[0]);
  let activeTab = 'nbody'; // 'nbody' | 'hohmann'
  let running = true;
  let simScale = GRAVITY_PRESETS[0].scale;
  let showPotential = true;
  let showCom = true;
  let showTrails = true;
  let launchMass = 0.02;
  let simSpeed = 4; // substeps per frame
  let dragLaunch = null; // { startX, startY, curX, curY, worldX, worldY }
  let nWidth = 760, nHeight = 470;
  let hWidth = 760, hHeight = 470;
  let hohmannPhase = 0;
  let lastStatsAt = 0;

  // DOM refs
  const tabBtns = document.querySelectorAll('[data-grav-tab]');
  const nbodyPane = document.getElementById('grav-pane-nbody');
  const hohmannPane = document.getElementById('grav-pane-hohmann');
  const presetSelect = document.getElementById('nbody-preset-select');
  const presetDescEl = document.getElementById('nbody-preset-desc');
  const playBtn = document.getElementById('nbody-play-btn');
  const resetBtn = document.getElementById('nbody-reset-btn');
  const clearTrailsBtn = document.getElementById('nbody-clear-trails');
  const potentialBtn = document.getElementById('nbody-toggle-potential');
  const mergeBtn = document.getElementById('nbody-toggle-merge');
  const massSelect = document.getElementById('nbody-mass-select');
  const speedSlider = document.getElementById('nbody-speed-slider');
  const statsEl = document.getElementById('nbody-stats');
  const hudEl = document.getElementById('nbody-hud');

  // Hohmann DOM refs
  const fromSelect = document.getElementById('hohmann-from');
  const toSelect = document.getElementById('hohmann-to');
  const hohmannStatsEl = document.getElementById('hohmann-stats');
  const hohmannHudEl = document.getElementById('hohmann-hud');

  const majorPlanets = SOLAR_BODIES.filter(b => !b.minor);

  // Tab switching
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.gravTab;
      tabBtns.forEach(b => b.setAttribute('aria-selected', String(b === btn)));
      if (nbodyPane) nbodyPane.hidden = activeTab !== 'nbody';
      if (hohmannPane) hohmannPane.hidden = activeTab !== 'hohmann';
      resize();
      if (activeTab === 'hohmann') updateHohmannDossier();
    });
  });

  // Populate Presets
  if (presetSelect) {
    presetSelect.innerHTML = GRAVITY_PRESETS.map(
      p => `<option value="${p.id}">${p.name} — ${p.subtitle}</option>`
    ).join('');
    presetSelect.addEventListener('change', () => {
      const p = GRAVITY_PRESETS.find(x => x.id === presetSelect.value);
      if (!p) return;
      engine.loadPreset(p);
      simScale = p.scale;
      updatePresetDescription(p);
      notify(`Loaded gravitational preset: ${p.name}`);
    });
  }

  function updatePresetDescription(p) {
    if (presetDescEl) {
      presetDescEl.innerHTML = `<strong>${p.subtitle}</strong> — ${p.description}`;
    }
  }
  updatePresetDescription(GRAVITY_PRESETS[0]);

  playBtn?.addEventListener('click', () => {
    running = !running;
    playBtn.textContent = running ? '❚❚ Pause' : '▶ Run';
    playBtn.setAttribute('aria-pressed', String(running));
  });

  resetBtn?.addEventListener('click', () => {
    const p = GRAVITY_PRESETS.find(x => x.id === (presetSelect?.value || 'figure8')) || GRAVITY_PRESETS[0];
    engine.loadPreset(p);
    simScale = p.scale;
    notify('Simulation reset to exact initial conditions.');
  });

  clearTrailsBtn?.addEventListener('click', () => engine.clearTrails());

  potentialBtn?.addEventListener('click', () => {
    showPotential = !showPotential;
    potentialBtn.setAttribute('aria-pressed', String(showPotential));
  });

  mergeBtn?.addEventListener('click', () => {
    engine.mergeOnCollision = !engine.mergeOnCollision;
    mergeBtn.setAttribute('aria-pressed', String(engine.mergeOnCollision));
  });

  massSelect?.addEventListener('change', () => {
    launchMass = Number(massSelect.value);
  });

  speedSlider?.addEventListener('input', () => {
    simSpeed = Number(speedSlider.value);
  });

  // Populate Hohmann Planet Selectors
  if (fromSelect && toSelect) {
    const opts = majorPlanets.map(b => `<option value="${b.id}">${b.symbol} ${b.name} (${b.elements.a.toFixed(2)} AU)</option>`).join('');
    fromSelect.innerHTML = opts;
    toSelect.innerHTML = opts;
    fromSelect.value = 'earth';
    toSelect.value = 'mars';
    const onHohmannChange = () => {
      if (fromSelect.value === toSelect.value) {
        const alt = majorPlanets.find(p => p.id !== fromSelect.value);
        if (alt) toSelect.value = alt.id;
      }
      hohmannPhase = 0;
      updateHohmannDossier();
    };
    fromSelect.addEventListener('change', onHohmannChange);
    toSelect.addEventListener('change', onHohmannChange);
  }

  function getSelectedTransfer() {
    const from = majorPlanets.find(p => p.id === (fromSelect?.value || 'earth')) || majorPlanets[2];
    const to = majorPlanets.find(p => p.id === (toSelect?.value || 'mars')) || majorPlanets[3];
    return computeHohmannTransfer(from, to, dateToJD(store.get().simTimeMs));
  }

  function updateHohmannDossier() {
    if (!hohmannStatsEl) return;
    const tr = getSelectedTransfer();
    hohmannStatsEl.innerHTML = `
      <div class="eyebrow">${tr.outbound ? 'Outbound Interplanetary Transfer' : 'Inbound Interplanetary Transfer'}</div>
      <h3 style="margin-top:0.2rem;">${tr.from.symbol} ${tr.from.name} → ${tr.to.symbol} ${tr.to.name}</h3>
      <p style="font-size:0.84rem;color:var(--ink-secondary);">
        Minimum-energy coplanar elliptical transfer tangent to both planetary orbits at perihelion and aphelion (Walter Hohmann, 1925).
      </p>
      <div class="spec-grid">
        <div class="spec-item"><span class="spec-label">Departure Burn (Δv₁)</span><span class="spec-value">${tr.dv1KmS.toFixed(2)} km/s</span></div>
        <div class="spec-item"><span class="spec-label">Arrival Burn (Δv₂)</span><span class="spec-value">${tr.dv2KmS.toFixed(2)} km/s</span></div>
        <div class="spec-item"><span class="spec-label">Total Mission Δv</span><span class="spec-value">${tr.totalDvKmS.toFixed(2)} km/s</span></div>
        <div class="spec-item"><span class="spec-label">Transfer Time</span><span class="spec-value">${tr.transferDays.toFixed(0)} d (${(tr.transferDays / 30.44).toFixed(1)} mo)</span></div>
        <div class="spec-item"><span class="spec-label">Transfer Semi-Major aₜ</span><span class="spec-value">${tr.aTransferAU.toFixed(3)} AU</span></div>
        <div class="spec-item"><span class="spec-label">Transfer Eccentricity</span><span class="spec-value">${tr.eccentricity.toFixed(4)}</span></div>
        <div class="spec-item"><span class="spec-label">Required Phase Angle</span><span class="spec-value">${tr.requiredPhaseAngleDeg >= 0 ? '+' : ''}${tr.requiredPhaseAngleDeg.toFixed(1)}°</span></div>
        <div class="spec-item"><span class="spec-label">Synodic Repeat Cycle</span><span class="spec-value">${Number.isFinite(tr.synodicDays) ? `${tr.synodicDays.toFixed(0)} days` : '—'}</span></div>
      </div>
      <div style="font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-secondary);padding:0.65rem 0.8rem;background:var(--bg-instrument);border:1px solid var(--rule-hairline);">
        Next ideal launch alignment: <strong>${tr.nextWindowDate.toISOString().slice(0, 10)}</strong> (${Math.round(tr.daysToNextWindow)} days from observatory epoch)
      </div>
    `;
  }

  // Coordinate helpers for N-Body canvas
  function worldToScreen(wx, wy, comX, comY) {
    return {
      x: nWidth / 2 + (wx - comX) * simScale,
      y: nHeight / 2 - (wy - comY) * simScale
    };
  }

  function screenToWorld(sx, sy, comX, comY) {
    return {
      x: (sx - nWidth / 2) / simScale + comX,
      y: -(sy - nHeight / 2) / simScale + comY
    };
  }

  // Click-and-Drag Slingshot Launcher on N-Body Canvas
  nbodyCanvas.addEventListener('pointerdown', (e) => {
    const rect = nbodyCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const diag = engine.computeDiagnostics();
    const w = screenToWorld(sx, sy, diag.comX, diag.comY);
    dragLaunch = { startX: sx, startY: sy, curX: sx, curY: sy, worldX: w.x, worldY: w.y };
    nbodyCanvas.setPointerCapture(e.pointerId);
  });

  nbodyCanvas.addEventListener('pointermove', (e) => {
    if (!dragLaunch) return;
    const rect = nbodyCanvas.getBoundingClientRect();
    dragLaunch.curX = e.clientX - rect.left;
    dragLaunch.curY = e.clientY - rect.top;
  });

  nbodyCanvas.addEventListener('pointerup', () => {
    if (!dragLaunch) return;
    // Slingshot vector: drag opposite or forward (here intuitive forward arrow = velocity direction)
    const vx = (dragLaunch.curX - dragLaunch.startX) / 36;
    const vy = -(dragLaunch.curY - dragLaunch.startY) / 36;
    engine.addBody({
      name: `Body ${engine.bodies.length + 1}`,
      mass: launchMass,
      x: dragLaunch.worldX,
      y: dragLaunch.worldY,
      vx,
      vy,
      colorKey: launchMass >= 1 ? 'sun' : launchMass >= 0.1 ? 'brass' : 'vermilion'
    });
    dragLaunch = null;
    notify(`Launched body (m = ${launchMass}) with v = ${Math.hypot(vx, vy).toFixed(2)}.`);
  });

  nbodyCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    simScale = Math.max(32, Math.min(340, simScale * (e.deltaY < 0 ? 1.1 : 0.91)));
  }, { passive: false });

  function getBodyColor(key, theme) {
    if (theme === 'red') {
      const m = { sun: '#f06e56', brass: '#da5a46', prussian: '#bf4c3d', vermilion: '#f47e68', sage: '#a84438' };
      return m[key] || '#d85c48';
    }
    const m = { sun: '#f6d88b', brass: '#d6a45b', prussian: '#68a7d8', vermilion: '#e06c50', sage: '#6db594' };
    return m[key] || '#d6a45b';
  }

  function drawNBody(nowMs) {
    const theme = store.get().theme;
    const isRed = theme === 'red';
    if (running && !store.get().reducedMotion) {
      engine.step(simSpeed, showTrails);
    }

    const diag = engine.computeDiagnostics();
    const bg = isRed ? '#110605' : theme === 'starlight' ? '#0b1019' : '#131d2b';
    nctx.fillStyle = bg;
    nctx.fillRect(0, 0, nWidth, nHeight);

    // 1. Optional Gravitational Potential Field Contour Overlay
    if (showPotential && engine.bodies.length > 0) {
      const halfW = nWidth / (2 * simScale);
      const halfH = nHeight / (2 * simScale);
      const field = engine.samplePotentialField(
        diag.comX - halfW, diag.comX + halfW,
        diag.comY - halfH, diag.comY + halfH,
        34, 22
      );
      const cellW = nWidth / (field.cols - 1);
      const cellH = nHeight / (field.rows - 1);
      const span = Math.max(1e-4, field.maxV - field.minV);

      nctx.save();
      for (let r = 0; r < field.rows - 1; r++) {
        for (let c = 0; c < field.cols - 1; c++) {
          const v = field.grid[r * field.cols + c];
          // Map deeper gravity wells to subtle brass/amber or crimson contour bands
          const norm = Math.pow(1 - (v - field.minV) / span, 2.2);
          if (norm < 0.08) continue;
          const bands = Math.floor(norm * 10) / 10;
          nctx.fillStyle = isRed
            ? `rgba(195, 58, 42, ${bands * 0.16})`
            : `rgba(212, 166, 90, ${bands * 0.14})`;
          nctx.fillRect(c * cellW, (field.rows - 2 - r) * cellH, cellW + 0.5, cellH + 0.5);
        }
      }
      nctx.restore();
    }

    // 2. Center of Mass Crosshair
    if (showCom) {
      const cPt = worldToScreen(diag.comX, diag.comY, diag.comX, diag.comY);
      nctx.save();
      nctx.strokeStyle = isRed ? 'rgba(218, 82, 64, 0.35)' : 'rgba(229, 214, 186, 0.25)';
      nctx.lineWidth = 1;
      nctx.beginPath();
      nctx.moveTo(cPt.x - 8, cPt.y); nctx.lineTo(cPt.x + 8, cPt.y);
      nctx.moveTo(cPt.x, cPt.y - 8); nctx.lineTo(cPt.x, cPt.y + 8);
      nctx.stroke();
      nctx.restore();
    }

    // 3. Orbital Trails & Bodies
    for (const b of engine.bodies) {
      const col = getBodyColor(b.colorKey, theme);
      if (showTrails && b.trail.length > 1) {
        nctx.save();
        nctx.beginPath();
        b.trail.forEach((pt, idx) => {
          const sp = worldToScreen(pt.x, pt.y, diag.comX, diag.comY);
          if (idx === 0) nctx.moveTo(sp.x, sp.y);
          else nctx.lineTo(sp.x, sp.y);
        });
        nctx.strokeStyle = col;
        nctx.globalAlpha = 0.45;
        nctx.lineWidth = 1.3;
        nctx.stroke();
        nctx.restore();
      }

      const sp = worldToScreen(b.x, b.y, diag.comX, diag.comY);
      if (b.mass >= 2.0) {
        const g = nctx.createRadialGradient(sp.x, sp.y, 2, sp.x, sp.y, b.radius * 2.8);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        nctx.fillStyle = g;
        nctx.beginPath();
        nctx.arc(sp.x, sp.y, b.radius * 2.8, 0, Math.PI * 2);
        nctx.fill();
      }

      nctx.fillStyle = col;
      nctx.beginPath();
      nctx.arc(sp.x, sp.y, b.radius, 0, Math.PI * 2);
      nctx.fill();

      nctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
      nctx.fillStyle = isRed ? 'rgba(232, 112, 92, 0.82)' : 'rgba(241, 234, 218, 0.78)';
      nctx.fillText(b.name, sp.x + b.radius + 5, sp.y + 3);
    }

    // 4. Interactive Slingshot Drag Trajectory Preview
    if (dragLaunch) {
      const vx = (dragLaunch.curX - dragLaunch.startX) / 36;
      const vy = -(dragLaunch.curY - dragLaunch.startY) / 36;
      const preview = engine.predictTrajectory(dragLaunch.worldX, dragLaunch.worldY, vx, vy, 90);

      nctx.save();
      nctx.strokeStyle = isRed ? '#f47862' : '#f2cf88';
      nctx.lineWidth = 1.5;
      nctx.setLineDash([4, 4]);
      nctx.beginPath();
      preview.forEach((pt, idx) => {
        const sp = worldToScreen(pt.x, pt.y, diag.comX, diag.comY);
        if (idx === 0) nctx.moveTo(sp.x, sp.y);
        else nctx.lineTo(sp.x, sp.y);
      });
      nctx.stroke();

      // Launch velocity vector line
      nctx.setLineDash([]);
      nctx.strokeStyle = isRed ? '#f06a52' : '#e07253';
      nctx.lineWidth = 2;
      nctx.beginPath();
      nctx.moveTo(dragLaunch.startX, dragLaunch.startY);
      nctx.lineTo(dragLaunch.curX, dragLaunch.curY);
      nctx.stroke();
      nctx.fillStyle = isRed ? '#f06a52' : '#f6d88b';
      nctx.beginPath();
      nctx.arc(dragLaunch.startX, dragLaunch.startY, 5, 0, Math.PI * 2);
      nctx.fill();
      nctx.restore();
    }

    // Telemetry refresh (~6Hz)
    if (nowMs - lastStatsAt > 160) {
      lastStatsAt = nowMs;
      if (hudEl) {
        hudEl.textContent = `SYMPLECTIC VERLET  ·  t = ${engine.time.toFixed(2)}  ·  N = ${engine.bodies.length} BODIES  ·  DRAG ANYWHERE TO LAUNCH SATELLITE`;
      }
      if (statsEl) {
        statsEl.innerHTML = `
          <div class="spec-item"><span class="spec-label">Kinetic Energy (K)</span><span class="spec-value">${diag.kineticEnergy.toFixed(3)}</span></div>
          <div class="spec-item"><span class="spec-label">Potential Energy (U)</span><span class="spec-value">${diag.potentialEnergy.toFixed(3)}</span></div>
          <div class="spec-item"><span class="spec-label">Total Energy (E)</span><span class="spec-value">${diag.totalEnergy.toFixed(4)}</span></div>
          <div class="spec-item"><span class="spec-label">Rel. Energy Drift</span><span class="spec-value">${(diag.energyDrift * 100).toFixed(4)}%</span></div>
          <div class="spec-item"><span class="spec-label">Angular Momentum</span><span class="spec-value">${diag.angularMomentum.toFixed(3)}</span></div>
          <div class="spec-item"><span class="spec-label">Active Bodies</span><span class="spec-value">${engine.bodies.length}</span></div>
        `;
      }
    }
  }

  function drawHohmann() {
    if (!hctx) return;
    const theme = store.get().theme;
    const isRed = theme === 'red';
    const tr = getSelectedTransfer();
    if (!store.get().reducedMotion) {
      hohmannPhase = (hohmannPhase + 0.0045) % 1;
    } else {
      hohmannPhase = 0.42;
    }

    hctx.fillStyle = isRed ? '#110605' : theme === 'starlight' ? '#0b1019' : '#131d2b';
    hctx.fillRect(0, 0, hWidth, hHeight);

    const cx = hWidth / 2;
    const cy = hHeight / 2;
    const maxAU = Math.max(tr.r1AU, tr.r2AU);
    const pxPerAU = (Math.min(hWidth, hHeight) * 0.41) / maxAU;

    const r1Px = tr.r1AU * pxPerAU;
    const r2Px = tr.r2AU * pxPerAU;

    // 1. Departure & Arrival circular reference orbits
    const drawCircle = (r, color, label) => {
      hctx.save();
      hctx.strokeStyle = color;
      hctx.lineWidth = 1.25;
      hctx.beginPath();
      hctx.arc(cx, cy, r, 0, Math.PI * 2);
      hctx.stroke();
      hctx.font = '500 10.5px "JetBrains Mono", monospace';
      hctx.fillStyle = color;
      hctx.fillText(label, cx + 6, cy - r - 6);
      hctx.restore();
    };

    const colFrom = isRed ? '#da6652' : tr.from.color.starlight;
    const colTo = isRed ? '#ea8068' : tr.to.color.starlight;
    const colBrass = isRed ? '#ee6c54' : '#e6b865';

    drawCircle(r1Px, colFrom, `${tr.from.name} (${tr.r1AU.toFixed(2)} AU)`);
    drawCircle(r2Px, colTo, `${tr.to.name} (${tr.r2AU.toFixed(2)} AU)`);

    // 2. Hohmann Transfer Semi-Ellipse (Sun at focus cx, cy)
    // Outbound: launch at right (+r1, 0), arrive at left (-r2, 0)
    const aPx = (r1Px + r2Px) / 2;
    const cPx = (r2Px - r1Px) / 2; // focus offset
    const bPx = Math.sqrt(r1Px * r2Px);
    const ellCx = tr.outbound ? cx - cPx : cx + Math.abs(cPx);

    hctx.save();
    hctx.strokeStyle = colBrass;
    hctx.lineWidth = 1.8;
    hctx.setLineDash([6, 4]);
    hctx.beginPath();
    if (tr.outbound) {
      hctx.ellipse(ellCx, cy, aPx, bPx, 0, 0, Math.PI, true);
    } else {
      hctx.ellipse(ellCx, cy, aPx, bPx, 0, Math.PI, 0, true);
    }
    hctx.stroke();
    hctx.restore();

    // 3. Sun
    hctx.fillStyle = isRed ? '#f06e58' : '#fff0c2';
    hctx.beginPath();
    hctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
    hctx.fill();

    // 4. Animated planets & spacecraft along transfer arc
    const f = hohmannPhase;
    const startAngFrom = 0;
    const angFrom = startAngFrom + f * (tr.transferDays / tr.from.periodDays) * Math.PI * 2;
    const startAngTo = tr.requiredPhaseAngleDeg * DEG;
    const angTo = startAngTo + f * (tr.transferDays / tr.to.periodDays) * Math.PI * 2;

    const fx = cx + Math.cos(angFrom) * r1Px;
    const fy = cy - Math.sin(angFrom) * r1Px;
    const tx = cx + Math.cos(angTo) * r2Px;
    const ty = cy - Math.sin(angTo) * r2Px;

    // Spacecraft along transfer ellipse (true anomaly 0 -> pi)
    const nu = tr.outbound ? f * Math.PI : Math.PI + f * Math.PI;
    const e = tr.eccentricity;
    const p = tr.aTransferAU * (1 - e * e);
    const rCraft = (p / (1 + e * Math.cos(nu))) * pxPerAU;
    const craftX = cx + Math.cos(nu) * rCraft;
    const craftY = cy - Math.sin(nu) * rCraft;

    // Draw burn markers
    const drawMarker = (x, y, col, label, r = 5.5) => {
      hctx.fillStyle = col;
      hctx.beginPath();
      hctx.arc(x, y, r, 0, Math.PI * 2);
      hctx.fill();
      hctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
      hctx.fillText(label, x + r + 5, y + 3);
    };

    drawMarker(fx, fy, colFrom, tr.from.name);
    drawMarker(tx, ty, colTo, tr.to.name);

    // Burn labels at apsides
    hctx.font = '500 10px "JetBrains Mono", monospace';
    hctx.fillStyle = colBrass;
    hctx.fillText(`Δv₁ ${tr.dv1KmS.toFixed(2)} km/s`, cx + r1Px + 8, cy + 14);
    hctx.fillText(`Δv₂ ${tr.dv2KmS.toFixed(2)} km/s`, cx - r2Px - 88, cy + 14);

    // Spacecraft diamond
    hctx.save();
    hctx.translate(craftX, craftY);
    hctx.rotate(Math.PI / 4);
    hctx.fillStyle = isRed ? '#ff8a74' : '#ffffff';
    hctx.fillRect(-4, -4, 8, 8);
    hctx.restore();
    hctx.font = '600 10px "JetBrains Mono", monospace';
    hctx.fillStyle = isRed ? '#ff8a74' : '#ffffff';
    hctx.fillText(`DAY ${Math.round(f * tr.transferDays)}/${Math.round(tr.transferDays)}`, craftX + 9, craftY - 7);

    if (hohmannHudEl) {
      hohmannHudEl.textContent = `TRANSFER ${tr.from.name.toUpperCase()} → ${tr.to.name.toUpperCase()}  ·  TOTAL Δv = ${tr.totalDvKmS.toFixed(2)} km/s  ·  FLIGHT = ${Math.round(tr.transferDays)} DAYS`;
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (nbodyCanvas.parentElement && nbodyCanvas.parentElement.clientWidth > 0) {
      nWidth = Math.max(300, Math.floor(nbodyCanvas.parentElement.clientWidth));
      nHeight = Math.max(340, Math.min(500, Math.floor(nWidth * 0.62)));
      nbodyCanvas.width = Math.floor(nWidth * dpr);
      nbodyCanvas.height = Math.floor(nHeight * dpr);
      nbodyCanvas.style.height = `${nHeight}px`;
      nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (hohmannCanvas && hohmannCanvas.parentElement && hohmannCanvas.parentElement.clientWidth > 0) {
      hWidth = Math.max(300, Math.floor(hohmannCanvas.parentElement.clientWidth));
      hHeight = Math.max(340, Math.min(500, Math.floor(hWidth * 0.62)));
      hohmannCanvas.width = Math.floor(hWidth * dpr);
      hohmannCanvas.height = Math.floor(hHeight * dpr);
      hohmannCanvas.style.height = `${hHeight}px`;
      hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function draw(nowMs) {
    if (activeTab === 'nbody') drawNBody(nowMs);
    else drawHohmann();
  }

  store.subscribe((_st, patch) => {
    if ('simTimeMs' in patch && activeTab === 'hohmann') {
      updateHohmannDossier();
    }
  });

  updateHohmannDossier();
  resize();
  window.addEventListener('resize', resize);

  return { draw, resize };
}
