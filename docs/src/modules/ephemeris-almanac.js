/**
 * Chapter IV — Lunar Ephemeris (Archival Lithography + Live Terminator),
 * 12-Month Full Moon Lunation Strip & Solar Analemma / World Twilight Engine
 */

import {
  dateToJD,
  getMoonPosition,
  getSunPosition,
  getTwilightTimes,
  getSolarAnalemma,
  formatHoursUTC,
  formatCoord,
  DEG,
  SYNODIC_MONTH
} from '../core/astronomy.js';
import { store } from '../core/store.js';

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function initEphemerisAlmanac({ notify }) {
  const moonCanvas = document.getElementById('moon-canvas');
  const analemmaCanvas = document.getElementById('analemma-canvas');
  if (!moonCanvas || !analemmaCanvas) return null;

  const mctx = moonCanvas.getContext('2d');
  const actx = analemmaCanvas.getContext('2d');

  const moonMetaEl = document.getElementById('lunar-specs');
  const lunationGridEl = document.getElementById('lunation-grid');
  const lunationYearLabel = document.getElementById('lunation-year-label');
  const twilightSpecsEl = document.getElementById('twilight-specs');
  const twilightBarEl = document.getElementById('twilight-bar');
  const analemmaMetaEl = document.getElementById('analemma-meta');

  // Load our bespoke museum-grade archival selenographic lunar engraving (relative path for GitHub Pages!)
  const lunarImg = new Image();
  let lunarImgLoaded = false;
  lunarImg.onload = () => {
    lunarImgLoaded = true;
    renderMoon();
  };
  lunarImg.src = './assets/plates/lunar-disk.webp';

  let lastRenderedYear = null;
  let lastRenderAt = 0;

  /** Draw high-precision lunar disk compositing the archival engraving with the exact mathematical phase terminator */
  function renderMoon() {
    const st = store.get();
    const jd = dateToJD(st.simTimeMs);
    const moon = getMoonPosition(jd);
    const theme = st.theme;
    const isRed = theme === 'red';

    const dim = 310;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (moonCanvas.width !== Math.floor(dim * dpr)) {
      moonCanvas.width = Math.floor(dim * dpr);
      moonCanvas.height = Math.floor(dim * dpr);
      moonCanvas.style.width = `${dim}px`;
      moonCanvas.style.height = `${dim}px`;
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const cx = dim / 2;
    const cy = dim / 2;
    const R = dim * 0.41;

    // Background framing disc
    mctx.fillStyle = isRed ? '#110605' : theme === 'starlight' ? '#0b1019' : '#141e2c';
    mctx.fillRect(0, 0, dim, dim);

    // Subtle engraved brass measurement ring around lunar disk
    mctx.save();
    mctx.strokeStyle = isRed ? 'rgba(218, 82, 64, 0.34)' : 'rgba(214, 168, 92, 0.32)';
    mctx.lineWidth = 1;
    mctx.beginPath();
    mctx.arc(cx, cy, R + 12, 0, Math.PI * 2);
    mctx.stroke();
    for (let deg = 0; deg < 360; deg += 30) {
      const a = deg * DEG;
      mctx.beginPath();
      mctx.moveTo(cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8));
      mctx.lineTo(cx + Math.cos(a) * (R + 14), cy + Math.sin(a) * (R + 14));
      mctx.stroke();
    }
    mctx.restore();

    // Clip to Moon circle
    mctx.save();
    mctx.beginPath();
    mctx.arc(cx, cy, R, 0, Math.PI * 2);
    mctx.clip();

    // 1. Base illuminated lunar lithography plate (or crisp procedural fallback before load)
    if (lunarImgLoaded) {
      if (isRed) {
        mctx.filter = 'sepia(1) saturate(4.5) hue-rotate(324deg) brightness(0.68) contrast(1.08)';
      } else {
        mctx.filter = 'contrast(1.05) brightness(0.97)';
      }
      mctx.drawImage(lunarImg, cx - R, cy - R, R * 2, R * 2);
      mctx.filter = 'none';
    } else {
      const g = mctx.createRadialGradient(cx - R * 0.25, cy - R * 0.2, R * 0.1, cx, cy, R);
      g.addColorStop(0, isRed ? '#d6604c' : '#ebe3cf');
      g.addColorStop(1, isRed ? '#6c2219' : '#9c9586');
      mctx.fillStyle = g;
      mctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    }

    // 2. Exact mathematical curved phase shadow terminator (waxing lights right side in Northern Hemisphere)
    const elongRad = moon.elongationDeg * DEG; // 0=New, pi/2=First Q, pi=Full, 3pi/2=Last Q
    const k = Math.cos(elongRad); // +1 at New, 0 at Quarters, -1 at Full
    const termRx = Math.abs(k) * R;
    const darkFill = isRed ? 'rgba(18, 5, 4, 0.90)' : 'rgba(9, 14, 24, 0.88)'; // Preserves faint earthshine!

    mctx.fillStyle = darkFill;
    mctx.beginPath();
    if (moon.waxing) {
      // Shadow covers the LEFT limb (pi/2 to 3pi/2)
      mctx.arc(cx, cy, R + 1, Math.PI / 2, (3 * Math.PI) / 2, false);
      // Terminator curve from top (0,-R) to bottom (0,+R)
      // If k > 0 (crescent), shadow bulges right (+x); if k < 0 (gibbous), shadow recedes left (-x)
      const anticlockwise = k < 0;
      mctx.ellipse(cx, cy, Math.max(0.5, termRx), R + 1, 0, -Math.PI / 2, Math.PI / 2, anticlockwise);
    } else {
      // Waning: shadow covers the RIGHT limb (-pi/2 to +pi/2)
      mctx.arc(cx, cy, R + 1, -Math.PI / 2, Math.PI / 2, false);
      const anticlockwise = k < 0;
      mctx.ellipse(cx, cy, Math.max(0.5, termRx), R + 1, 0, Math.PI / 2, -Math.PI / 2, anticlockwise);
    }
    mctx.closePath();
    mctx.fill();

    // Soft limb darkening rim
    const limb = mctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R);
    limb.addColorStop(0, 'rgba(0,0,0,0)');
    limb.addColorStop(1, 'rgba(5,8,15,0.42)');
    mctx.fillStyle = limb;
    mctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    mctx.restore();

    // Update Lunar Dossier
    if (moonMetaEl) {
      moonMetaEl.innerHTML = `
        <div class="eyebrow">${moon.apsisLabel}</div>
        <h3 style="margin-top:0.2rem;">${moon.phaseName} — ${(moon.illumination * 100).toFixed(1)}%</h3>
        <div class="spec-grid">
          <div class="spec-item"><span class="spec-label">Lunar Age</span><span class="spec-value">${moon.ageDays.toFixed(2)} / ${SYNODIC_MONTH.toFixed(1)} d</span></div>
          <div class="spec-item"><span class="spec-label">Earth–Moon Distance</span><span class="spec-value">${Math.round(moon.distKm).toLocaleString()} km</span></div>
          <div class="spec-item"><span class="spec-label">Apparent Diameter</span><span class="spec-value">${moon.angularDiamArcmin.toFixed(2)}′</span></div>
          <div class="spec-item"><span class="spec-label">Optical Libration</span><span class="spec-value">λ ${moon.librationLon >= 0 ? '+' : ''}${moon.librationLon.toFixed(1)}° · β ${moon.librationLat >= 0 ? '+' : ''}${moon.librationLat.toFixed(1)}°</span></div>
          <div class="spec-item"><span class="spec-label">Next Full Moon</span><span class="spec-value">${moon.nextFullDate.toISOString().slice(0, 10)}</span></div>
          <div class="spec-item"><span class="spec-label">Next New Moon</span><span class="spec-value">${moon.nextNewDate.toISOString().slice(0, 10)}</span></div>
        </div>
      `;
    }

    // Annual Full-Moon Lunation Calendar
    const yr = new Date(st.simTimeMs).getUTCFullYear();
    if (yr !== lastRenderedYear && lunationGridEl) {
      lastRenderedYear = yr;
      if (lunationYearLabel) lunationYearLabel.textContent = String(yr);
      renderAnnualLunations(yr);
    }
  }

  /** Compute every Full Moon in calendar year `yr` */
  function renderAnnualLunations(yr) {
    const fullMoons = [];
    const startJd = dateToJD(new Date(Date.UTC(yr, 0, 1)));
    const endJd = dateToJD(new Date(Date.UTC(yr, 11, 31, 23, 59)));
    let prevDiff = null;
    for (let jd = startJd; jd <= endJd; jd += 0.5) {
      const m = getMoonPosition(jd);
      const diff = ((m.elongationDeg - 180 + 540) % 360) - 180;
      if (prevDiff !== null && prevDiff < 0 && diff >= 0) {
        // Linear refine crossing
        const frac = -prevDiff / (diff - prevDiff);
        const exactJd = (jd - 0.5) + frac * 0.5;
        const exactMoon = getMoonPosition(exactJd);
        const dt = new Date((exactJd - 2440587.5) * 86400000);
        fullMoons.push({ dt, distKm: exactMoon.distKm, supermoon: exactMoon.distKm < 362500 });
      }
      prevDiff = diff;
    }

    lunationGridEl.innerHTML = fullMoons.map((fm, idx) => {
      const iso = fm.dt.toISOString().slice(0, 10);
      const label = `${MONTH_ABBR[fm.dt.getUTCMonth()]} ${fm.dt.getUTCDate()}`;
      return `<button type="button" class="lunation-cell" data-fullmoon="${fm.dt.toISOString()}" title="Jump observatory to Full Moon on ${iso}">
        <span class="lunation-month">Lunation ${idx + 1}</span>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" fill="var(--accent-brass)" opacity="${fm.supermoon ? '0.98' : '0.78'}"/>
          <circle cx="12" cy="12" r="9.5" fill="none" stroke="var(--ink-primary)" stroke-width="0.8" opacity="0.4"/>
        </svg>
        <span class="lunation-date">${label}</span>
        <span style="font-family:var(--font-mono);font-size:0.64rem;color:var(--ink-muted);">${fm.supermoon ? 'Supermoon' : `${Math.round(fm.distKm / 1000)}k km`}</span>
      </button>`;
    }).join('');
  }

  lunationGridEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fullmoon]');
    if (!btn) return;
    const dt = new Date(btn.dataset.fullmoon);
    store.update({ simTimeMs: dt.getTime(), liveClock: false, playing: false, timeSpeedDaysPerSec: 0 });
    notify(`Observatory jumped to Full Moon on ${dt.toISOString().slice(0, 10)}.`);
  });

  /** Draw the Annual Solar Analemma & Equation of Time Decomposition */
  function renderAnalemmaAndTwilight() {
    const st = store.get();
    const dt = new Date(st.simTimeMs);
    const yr = dt.getUTCFullYear();
    const jd = dateToJD(st.simTimeMs);
    const sunNow = getSunPosition(jd);
    const pts = getSolarAnalemma(yr, st.lat, st.lon);
    const tw = getTwilightTimes(dt, st.lat, st.lon);

    const theme = st.theme;
    const isRed = theme === 'red';
    const isDark = theme !== 'vellum';

    const rect = analemmaCanvas.parentElement.getBoundingClientRect();
    const w = Math.max(280, Math.floor(rect.width));
    const stacked = w < 490;
    const h = stacked ? 540 : 340;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    analemmaCanvas.width = Math.floor(w * dpr);
    analemmaCanvas.height = Math.floor(h * dpr);
    analemmaCanvas.style.height = `${h}px`;
    actx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bg = isRed ? '#140706' : isDark ? '#121824' : '#faf6ee';
    const ink = isRed ? '#dc604c' : isDark ? '#e6decb' : '#1b2636';
    const muted = isRed ? 'rgba(208, 78, 60, 0.48)' : isDark ? 'rgba(218, 206, 182, 0.42)' : 'rgba(27, 38, 54, 0.42)';
    const brass = isRed ? '#ea644e' : isDark ? '#dfae5c' : '#a86e22';
    const prussian = isRed ? '#b64436' : isDark ? '#6ba7d8' : '#28567e';
    const vermilion = isRed ? '#f07862' : '#c64c34';

    actx.fillStyle = bg;
    actx.fillRect(0, 0, w, h);

    const pad = 28;
    const splitX = stacked ? w : Math.floor(w * 0.46);
    const splitY = stacked ? 265 : h;

    // === PANEL A: ANALEMMA FIGURE-8 ===
    const ax0 = pad, ax1 = splitX - 18, ay0 = 36, ay1 = splitY - 26;
    const acx = (ax0 + ax1) / 2;
    const acy = (ay0 + ay1) / 2;
    const mapEotX = (min) => acx + (min / 20) * ((ax1 - ax0) / 2);
    const mapDecY = (dec) => acy - (dec / 27.5) * ((ay1 - ay0) / 2);

    actx.save();
    actx.strokeStyle = muted;
    actx.lineWidth = 0.85;
    actx.setLineDash([3, 3]);
    actx.beginPath();
    actx.moveTo(ax0, acy); actx.lineTo(ax1, acy);
    actx.moveTo(acx, ay0); actx.lineTo(acx, ay1);
    actx.stroke();
    actx.setLineDash([]);

    actx.font = '500 10px "JetBrains Mono", monospace';
    actx.fillStyle = muted;
    actx.textAlign = 'center';
    actx.fillText('SOLAR ANALEMMA (EoT vs DEC)', acx, 18);
    actx.textAlign = 'left';
    actx.fillText('+23.4°', ax0, ay0 + 8);
    actx.fillText('−23.4°', ax0, ay1 - 2);
    actx.fillText('−16m', ax0, acy - 5);
    actx.textAlign = 'right';
    actx.fillText('+16m', ax1, acy - 5);

    // Figure-8 curve
    actx.strokeStyle = brass;
    actx.lineWidth = 2;
    actx.beginPath();
    pts.forEach((p, idx) => {
      const px = mapEotX(p.eqOfTimeMin);
      const py = mapDecY(p.dec);
      if (idx === 0) actx.moveTo(px, py);
      else actx.lineTo(px, py);
    });
    actx.closePath();
    actx.stroke();

    // Month tick dots (label Mar, Jun, Sep, Dec cleanly offset away from tips)
    let lastM = -1;
    for (const p of pts) {
      if (p.month !== lastM) {
        lastM = p.month;
        const px = mapEotX(p.eqOfTimeMin);
        const py = mapDecY(p.dec);
        actx.fillStyle = ink;
        actx.beginPath();
        actx.arc(px, py, 2.2, 0, Math.PI * 2);
        actx.fill();
        if (p.month === 3 || p.month === 9) {
          actx.font = '500 9px "JetBrains Mono", monospace';
          actx.fillStyle = muted;
          actx.textAlign = p.eqOfTimeMin >= 0 ? 'left' : 'right';
          actx.fillText(MONTH_ABBR[p.month], px + (p.eqOfTimeMin >= 0 ? 6 : -6), py + 3);
        } else if (p.month === 5) {
          actx.font = '500 9px "JetBrains Mono", monospace';
          actx.fillStyle = muted;
          actx.textAlign = 'left';
          actx.fillText('Jun', px + 7, py - 4);
        } else if (p.month === 11) {
          actx.font = '500 9px "JetBrains Mono", monospace';
          actx.fillStyle = muted;
          actx.textAlign = 'left';
          actx.fillText('Dec', px + 8, py + 7);
        }
      }
    }

    // Current Date Sun Marker
    const curX = mapEotX(sunNow.eqOfTimeMin);
    const curY = mapDecY(sunNow.dec);
    actx.fillStyle = vermilion;
    actx.beginPath();
    actx.arc(curX, curY, 5.5, 0, Math.PI * 2);
    actx.fill();
    actx.strokeStyle = bg;
    actx.lineWidth = 1.5;
    actx.stroke();
    actx.restore();

    // Divider between panels
    actx.strokeStyle = muted;
    actx.lineWidth = 0.7;
    actx.beginPath();
    if (stacked) {
      actx.moveTo(16, splitY); actx.lineTo(w - 16, splitY);
    } else {
      actx.moveTo(splitX, 16); actx.lineTo(splitX, h - 16);
    }
    actx.stroke();

    // === PANEL B: EQUATION OF TIME DECOMPOSITION ===
    const bx0 = stacked ? 24 : splitX + 24;
    const bx1 = w - 18;
    const by0 = stacked ? splitY + 38 : 38;
    const by1 = h - 42;
    const bcy = (by0 + by1) / 2;
    const mapDoyX = (doy) => bx0 + (doy / 365) * (bx1 - bx0);
    const mapMinY = (min) => bcy - (min / 19) * ((by1 - by0) / 2);

    actx.save();
    actx.strokeStyle = muted;
    actx.lineWidth = 0.8;
    actx.beginPath();
    actx.moveTo(bx0, bcy); actx.lineTo(bx1, bcy);
    actx.stroke();

    actx.font = '500 10px "JetBrains Mono", monospace';
    actx.fillStyle = muted;
    actx.textAlign = 'center';
    actx.fillText('EQUATION OF TIME DECOMPOSITION (MIN)', (bx0 + bx1) / 2, stacked ? splitY + 20 : 18);

    const plotWave = (getter, color, widthPx, dash = []) => {
      actx.save();
      actx.strokeStyle = color;
      actx.lineWidth = widthPx;
      actx.setLineDash(dash);
      actx.beginPath();
      pts.forEach((p, idx) => {
        const px = mapDoyX(p.doy);
        const py = mapMinY(getter(p));
        if (idx === 0) actx.moveTo(px, py);
        else actx.lineTo(px, py);
      });
      actx.stroke();
      actx.restore();
    };

    plotWave(p => p.eotEccentricityMin, prussian, 1.3, [4, 3]);
    plotWave(p => p.eotObliquityMin, vermilion, 1.3, [2, 3]);
    plotWave(p => p.eqOfTimeMin, brass, 2.1, []);

    // Current day vertical needle
    const startOfYear = Date.UTC(yr, 0, 1);
    const doyNow = (st.simTimeMs - startOfYear) / 86400000;
    const nx = mapDoyX(((doyNow % 365) + 365) % 365);
    actx.strokeStyle = vermilion;
    actx.lineWidth = 1;
    actx.setLineDash([2, 2]);
    actx.beginPath();
    actx.moveTo(nx, by0); actx.lineTo(nx, by1);
    actx.stroke();
    actx.setLineDash([]);

    actx.fillStyle = vermilion;
    actx.beginPath();
    actx.arc(nx, mapMinY(sunNow.eqOfTimeMin), 4.5, 0, Math.PI * 2);
    actx.fill();

    // Month labels along bottom
    actx.font = '500 9px "JetBrains Mono", monospace';
    actx.fillStyle = muted;
    actx.textAlign = 'center';
    for (let m = 0; m < 12; m += 2) {
      actx.fillText(MONTH_ABBR[m], mapDoyX(m * 30.4), h - 22);
    }

    // Inline legend
    actx.textAlign = 'left';
    actx.fillStyle = brass;
    actx.fillText('— Total EoT', bx0, h - 7);
    actx.fillStyle = prussian;
    actx.fillText('--- Eccentricity', bx0 + 82, h - 7);
    actx.fillStyle = vermilion;
    actx.fillText('··· Obliquity', bx0 + 195, h - 7);
    actx.restore();

    // Twilight Ribbon & Specs
    const dayH = tw.daylight.durationHours;
    const civH = Math.max(0, tw.civil.durationHours - dayH);
    const nautH = Math.max(0, tw.nautical.durationHours - tw.civil.durationHours);
    const astroH = Math.max(0, tw.astronomical.durationHours - tw.nautical.durationHours);
    const nightH = Math.max(0, 24 - tw.astronomical.durationHours);

    if (twilightBarEl) {
      const pct = v => `${((v / 24) * 100).toFixed(2)}%`;
      twilightBarEl.innerHTML = `
        <div class="tw-seg-night" style="width:${pct(nightH / 2)}" title="True Astronomical Night"></div>
        <div class="tw-seg-astro" style="width:${pct(astroH / 2)}" title="Astronomical Twilight"></div>
        <div class="tw-seg-naut" style="width:${pct(nautH / 2)}" title="Nautical Twilight"></div>
        <div class="tw-seg-civil" style="width:${pct(civH / 2)}" title="Civil Twilight"></div>
        <div class="tw-seg-day" style="width:${pct(dayH)}" title="Daylight (${dayH.toFixed(1)} hr)"></div>
        <div class="tw-seg-civil" style="width:${pct(civH / 2)}" title="Civil Twilight"></div>
        <div class="tw-seg-naut" style="width:${pct(nautH / 2)}" title="Nautical Twilight"></div>
        <div class="tw-seg-astro" style="width:${pct(astroH / 2)}" title="Astronomical Twilight"></div>
        <div class="tw-seg-night" style="width:${pct(nightH / 2)}" title="True Astronomical Night"></div>
      `;
    }

    if (twilightSpecsEl) {
      const fmtState = (t, label) => {
        if (t.state === 'always-above') return `Polar Continuous (${label})`;
        if (t.state === 'always-below') return `Never Reaches (${label})`;
        return `${formatHoursUTC(t.rise)} – ${formatHoursUTC(t.set)}`;
      };
      twilightSpecsEl.innerHTML = `
        <div class="spec-item"><span class="spec-label">Sunrise / Sunset</span><span class="spec-value">${fmtState(tw.daylight, 'Sun')}</span></div>
        <div class="spec-item"><span class="spec-label">Daylight / Dark Sky</span><span class="spec-value">${dayH.toFixed(1)}h day · ${nightH.toFixed(1)}h night</span></div>
        <div class="spec-item"><span class="spec-label">Solar Noon (UTC)</span><span class="spec-value">${formatHoursUTC(tw.solarNoonUtcHours)}</span></div>
        <div class="spec-item"><span class="spec-label">Equation of Time</span><span class="spec-value">${sunNow.eqOfTimeMin >= 0 ? '+' : ''}${sunNow.eqOfTimeMin.toFixed(2)} min</span></div>
        <div class="spec-item"><span class="spec-label">Astronomical Twilight</span><span class="spec-value">${fmtState(tw.astronomical, '−18°')}</span></div>
        <div class="spec-item"><span class="spec-label">Solar Declination</span><span class="spec-value">${sunNow.dec >= 0 ? '+' : ''}${sunNow.dec.toFixed(2)}°</span></div>
      `;
    }

    if (analemmaMetaEl) {
      analemmaMetaEl.textContent = `${st.locationName} (${formatCoord(st.lat, 'N', 'S')}, ${formatCoord(st.lon, 'E', 'W')}) · ${dt.toISOString().slice(0, 10)}`;
    }
  }

  function renderAll() {
    renderMoon();
    renderAnalemmaAndTwilight();
  }

  function tick(nowMs) {
    if (nowMs - lastRenderAt > 1200) {
      lastRenderAt = nowMs;
      renderAll();
    }
  }

  store.subscribe((_st, patch) => {
    if ('theme' in patch || 'lat' in patch || 'lon' in patch || 'simTimeMs' in patch) {
      renderAll();
    }
  });

  window.addEventListener('resize', renderAnalemmaAndTwilight);
  renderAll();

  return { tick, renderAll };
}
