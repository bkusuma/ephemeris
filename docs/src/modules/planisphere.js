/**
 * Chapter II — Celestial Planisphere & Live Stereographic Sky Chart
 * Projects 220+ real Yale/Hipparcos stars, 32 constellations, 45 deep-sky Messier/NGC objects,
 * the IAU Galactic Milky Way veil, Ecliptic, Celestial Equator, Sun, Moon & Planets for any lat/lon/date.
 * Includes Bortle 1–9 light pollution simulation + client-side High-Res PNG & Vector SVG export!
 */

import { STARS, STAR_BY_ID } from '../data/stars.js';
import { CONSTELLATIONS, MILKY_WAY_CENTERLINE } from '../data/constellations.js';
import { DEEP_SKY_OBJECTS } from '../data/deep-sky.js';
import { SOLAR_BODIES } from '../data/solar-system.js';
import { OBSERVATORIES } from '../data/observatories.js';
import {
  dateToJD,
  lstDegrees,
  equatorialToHorizontal,
  getSunPosition,
  getMoonPosition,
  getPlanetEphemeris,
  getHeliocentricState,
  bvToColor,
  bortleLimitingMag,
  formatRA,
  formatDec,
  formatCoord,
  DEG
} from '../core/astronomy.js';
import { store } from '../core/store.js';

export function initPlanisphere({ notify, onLogTarget }) {
  const canvas = document.getElementById('planisphere-canvas');
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  // Local toggles
  let showConstellations = true;
  let showConNames = true;
  let showDeepSky = true;
  let showMilkyWay = true;
  let showGrid = true;
  let showEcliptic = true;
  let hoveredItem = null;
  let selectedItem = null;
  let projectedObjects = [];
  let size = 560;

  // DOM refs
  const obsSelect = document.getElementById('sky-observatory-select');
  const latInput = document.getElementById('sky-lat-input');
  const lonInput = document.getElementById('sky-lon-input');
  const bortleSlider = document.getElementById('sky-bortle-slider');
  const bortleReadout = document.getElementById('sky-bortle-val');
  const inspectorEl = document.getElementById('sky-inspector');
  const hudEl = document.getElementById('sky-hud');
  const exportPngBtn = document.getElementById('sky-export-png');
  const exportSvgBtn = document.getElementById('sky-export-svg');
  const toggleConBtn = document.getElementById('sky-toggle-con');
  const toggleDsoBtn = document.getElementById('sky-toggle-dso');
  const toggleMwBtn = document.getElementById('sky-toggle-mw');
  const toggleGridBtn = document.getElementById('sky-toggle-grid');
  const toggleEclBtn = document.getElementById('sky-toggle-ecl');

  // Populate observatories
  if (obsSelect) {
    obsSelect.innerHTML = OBSERVATORIES.map(
      o => `<option value="${o.id}">${o.name} (${o.region})</option>`
    ).join('');
    obsSelect.value = store.get().locationId || OBSERVATORIES[0].id;
    obsSelect.addEventListener('change', () => {
      const obs = OBSERVATORIES.find(o => o.id === obsSelect.value);
      if (!obs) return;
      store.update({
        locationId: obs.id,
        locationName: obs.name,
        lat: obs.lat,
        lon: obs.lon,
        bortle: obs.bortle
      });
      syncLocationControls();
      render();
      notify(`Relocated observatory to ${obs.name} (Bortle Class ${obs.bortle}).`);
    });
  }

  function applyManualCoords() {
    const lat = Number(latInput?.value);
    const lon = Number(lonInput?.value);
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      store.update({
        lat,
        lon,
        locationId: 'custom',
        locationName: `Custom (${formatCoord(lat, 'N', 'S')}, ${formatCoord(lon, 'E', 'W')})`
      });
      render();
    }
  }

  latInput?.addEventListener('change', applyManualCoords);
  lonInput?.addEventListener('change', applyManualCoords);

  bortleSlider?.addEventListener('input', () => {
    const b = Number(bortleSlider.value);
    store.update({ bortle: b });
    syncLocationControls();
    render();
  });

  function bindToggle(btn, getter, setter) {
    btn?.addEventListener('click', () => {
      setter(!getter());
      btn.setAttribute('aria-pressed', String(getter()));
      render();
    });
  }

  bindToggle(toggleConBtn, () => showConstellations, v => { showConstellations = v; showConNames = v; });
  bindToggle(toggleDsoBtn, () => showDeepSky, v => { showDeepSky = v; });
  bindToggle(toggleMwBtn, () => showMilkyWay, v => { showMilkyWay = v; });
  bindToggle(toggleGridBtn, () => showGrid, v => { showGrid = v; });
  bindToggle(toggleEclBtn, () => showEcliptic, v => { showEcliptic = v; });

  function syncLocationControls() {
    const st = store.get();
    if (latInput && document.activeElement !== latInput) latInput.value = st.lat.toFixed(3);
    if (lonInput && document.activeElement !== lonInput) lonInput.value = st.lon.toFixed(3);
    if (bortleSlider) bortleSlider.value = String(st.bortle);
    if (bortleReadout) {
      const lm = bortleLimitingMag(st.bortle);
      bortleReadout.textContent = `Class ${st.bortle} (mag ≤ ${lm.toFixed(1)})`;
    }
    if (obsSelect && OBSERVATORIES.some(o => o.id === st.locationId)) {
      obsSelect.value = st.locationId;
    }
  }

  // Stereographic Zenith Projection (Alt/Az -> Canvas XY, North top, East LEFT looking up!)
  function projectSky(altDeg, azDeg, cx, cy, R) {
    if (altDeg < -2) return null;
    const zRad = (90 - Math.max(0, altDeg)) * DEG;
    const rho = R * Math.tan(zRad / 2);
    // Looking UP at sky dome: North = top (-y), East = LEFT (-x), South = bottom (+y), West = RIGHT (+x)
    const azRad = azDeg * DEG;
    return {
      x: cx - rho * Math.sin(azRad),
      y: cy - rho * Math.cos(azRad),
      rho
    };
  }

  function computeSkyState() {
    const st = store.get();
    const jd = dateToJD(st.simTimeMs);
    const { lat, lon, bortle } = st;
    const limMag = bortleLimitingMag(bortle);
    const sun = getSunPosition(jd);
    const sunHor = equatorialToHorizontal(sun.ra, sun.dec, jd, lat, lon);
    const moon = getMoonPosition(jd);
    const moonHor = equatorialToHorizontal(moon.ra, moon.dec, jd, lat, lon);
    const earth = getHeliocentricState(SOLAR_BODIES.find(b => b.id === 'earth'), jd);

    const planets = SOLAR_BODIES
      .filter(b => b.id !== 'earth' && !b.minor)
      .map(b => {
        const eph = getPlanetEphemeris(b, jd, earth);
        const hor = equatorialToHorizontal(eph.ra, eph.dec, jd, lat, lon);
        return { kind: 'planet', id: b.id, name: b.name, symbol: b.symbol, ra: eph.ra, dec: eph.dec, mag: eph.mag, alt: hor.alt, az: hor.az, body: b, eph };
      });

    return { jd, lat, lon, bortle, limMag, sun, sunHor, moon, moonHor, planets, lst: lstDegrees(jd, lon) };
  }

  function renderToContext(targetCtx, dim, sky, theme, { forExport = false } = {}) {
    const cx = dim / 2;
    const cy = dim / 2;
    const R = dim * 0.435;
    const isRed = theme === 'red';
    const isDaylight = sky.sunHor.alt > -2 && !forExport;
    const isTwilight = sky.sunHor.alt <= -2 && sky.sunHor.alt > -14 && !forExport;

    // Outer frame background
    targetCtx.fillStyle = isRed ? '#110605' : theme === 'starlight' ? '#0b1019' : '#131d2b';
    targetCtx.fillRect(0, 0, dim, dim);

    // Sky dome gradient
    const skyGrad = targetCtx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R);
    if (isRed) {
      skyGrad.addColorStop(0, '#160605');
      skyGrad.addColorStop(1, '#230908');
    } else if (isDaylight) {
      skyGrad.addColorStop(0, '#1d3756');
      skyGrad.addColorStop(1, '#315475');
    } else if (isTwilight) {
      skyGrad.addColorStop(0, '#0d192b');
      skyGrad.addColorStop(1, '#1d324c');
    } else {
      skyGrad.addColorStop(0, '#070c16');
      skyGrad.addColorStop(0.75, '#0c1423');
      skyGrad.addColorStop(1, '#142033');
    }

    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, R, 0, Math.PI * 2);
    targetCtx.fillStyle = skyGrad;
    targetCtx.fill();
    targetCtx.clip();

    // 1. Subtle Milky Way Galactic Veil (fades gracefully with Bortle light pollution)
    if (showMilkyWay && sky.bortle <= 6) {
      const mwOpacity = isRed ? 0.055 : Math.max(0.02, (7 - sky.bortle) * 0.026);
      targetCtx.save();
      for (const pt of MILKY_WAY_CENTERLINE) {
        const hor = equatorialToHorizontal(pt.ra, pt.dec, sky.jd, sky.lat, sky.lon, false);
        if (hor.alt < -8) continue;
        const p = projectSky(Math.max(0, hor.alt), hor.az, cx, cy, R);
        if (!p) continue;
        const puffR = R * 0.14;
        const g = targetCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, puffR);
        g.addColorStop(0, isRed ? `rgba(180, 56, 44, ${mwOpacity})` : `rgba(218, 228, 244, ${mwOpacity})`);
        g.addColorStop(1, 'rgba(218, 228, 244, 0)');
        targetCtx.fillStyle = g;
        targetCtx.beginPath();
        targetCtx.arc(p.x, p.y, puffR, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.restore();
    }

    // 2. Altitude / Azimuth coordinate grid
    if (showGrid) {
      targetCtx.save();
      targetCtx.strokeStyle = isRed ? 'rgba(205, 72, 56, 0.14)' : 'rgba(224, 212, 186, 0.11)';
      targetCtx.lineWidth = 0.85;
      for (const alt of [30, 60]) {
        const rAlt = R * Math.tan(((90 - alt) * DEG) / 2);
        targetCtx.beginPath();
        targetCtx.arc(cx, cy, rAlt, 0, Math.PI * 2);
        targetCtx.stroke();
      }
      for (let az = 0; az < 180; az += 45) {
        const a = az * DEG;
        targetCtx.beginPath();
        targetCtx.moveTo(cx - R * Math.sin(a), cy - R * Math.cos(a));
        targetCtx.lineTo(cx + R * Math.sin(a), cy + R * Math.cos(a));
        targetCtx.stroke();
      }
      // Zenith cross
      targetCtx.strokeStyle = isRed ? 'rgba(224, 92, 74, 0.42)' : 'rgba(216, 174, 102, 0.42)';
      targetCtx.beginPath();
      targetCtx.moveTo(cx - 5, cy); targetCtx.lineTo(cx + 5, cy);
      targetCtx.moveTo(cx, cy - 5); targetCtx.lineTo(cx, cy + 5);
      targetCtx.stroke();
      targetCtx.restore();
    }

    // 3. Celestial Equator & Ecliptic Arcs
    if (showEcliptic) {
      const drawGreatCircle = (getRaDec, color, dash) => {
        targetCtx.save();
        targetCtx.strokeStyle = color;
        targetCtx.lineWidth = 1;
        targetCtx.setLineDash(dash);
        let penDown = false;
        targetCtx.beginPath();
        for (let i = 0; i <= 180; i++) {
          const { ra, dec } = getRaDec(i * 2);
          const hor = equatorialToHorizontal(ra, dec, sky.jd, sky.lat, sky.lon, false);
          if (hor.alt >= 0) {
            const p = projectSky(hor.alt, hor.az, cx, cy, R);
            if (!penDown) { targetCtx.moveTo(p.x, p.y); penDown = true; }
            else targetCtx.lineTo(p.x, p.y);
          } else {
            penDown = false;
          }
        }
        targetCtx.stroke();
        targetCtx.restore();
      };

      // Celestial Equator (dec = 0)
      drawGreatCircle(
        deg => ({ ra: deg / 15, dec: 0 }),
        isRed ? 'rgba(210, 74, 58, 0.28)' : 'rgba(130, 176, 214, 0.26)',
        [4, 5]
      );
      // Ecliptic (obliquity 23.44°)
      const eps = 23.4393 * DEG;
      drawGreatCircle(
        lamDeg => {
          const lam = lamDeg * DEG;
          const dec = Math.asin(Math.sin(eps) * Math.sin(lam)) / DEG;
          let ra = (Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / DEG + 360) % 360;
          return { ra: ra / 15, dec };
        },
        isRed ? 'rgba(232, 92, 72, 0.44)' : 'rgba(216, 174, 102, 0.42)',
        [6, 4]
      );
    }

    // Pre-project stars
    const starProj = new Map();
    const visibleItems = [];
    for (const star of STARS) {
      const hor = equatorialToHorizontal(star.ra, star.dec, sky.jd, sky.lat, sky.lon);
      if (hor.alt >= 0) {
        const p = projectSky(hor.alt, hor.az, cx, cy, R);
        starProj.set(star.id, { star, hor, p });
      }
    }

    // 4. Constellation Stick Figures & Labels
    if (showConstellations) {
      targetCtx.save();
      targetCtx.strokeStyle = isRed ? 'rgba(216, 86, 68, 0.30)' : 'rgba(176, 196, 218, 0.28)';
      targetCtx.lineWidth = 0.95;
      for (const con of CONSTELLATIONS) {
        let sxSum = 0, sySum = 0, cnt = 0;
        for (const [aId, bId] of con.lines) {
          const pa = starProj.get(aId);
          const pb = starProj.get(bId);
          if (pa && pb) {
            targetCtx.beginPath();
            targetCtx.moveTo(pa.p.x, pa.p.y);
            targetCtx.lineTo(pb.p.x, pb.p.y);
            targetCtx.stroke();
            sxSum += pa.p.x + pb.p.x;
            sySum += pa.p.y + pb.p.y;
            cnt += 2;
          }
        }
        if (showConNames && cnt >= 4) {
          targetCtx.font = `500 ${Math.max(8.5, dim * 0.0155)}px "JetBrains Mono", monospace`;
          targetCtx.fillStyle = isRed ? 'rgba(216, 84, 66, 0.48)' : 'rgba(222, 206, 174, 0.46)';
          targetCtx.textAlign = 'center';
          targetCtx.fillText(con.name.toUpperCase(), sxSum / cnt, sySum / cnt - 5);
        }
      }
      targetCtx.restore();
    }

    // 5. Deep-Sky Objects (Messier / NGC)
    if (showDeepSky) {
      const dsoMagCutoff = sky.limMag + 3.2; // Binocular / telescope aided visibility scale
      for (const dso of DEEP_SKY_OBJECTS) {
        if (dso.mag > dsoMagCutoff) continue;
        const hor = equatorialToHorizontal(dso.ra, dso.dec, sky.jd, sky.lat, sky.lon);
        if (hor.alt < 2) continue;
        const p = projectSky(hor.alt, hor.az, cx, cy, R);
        if (!p) continue;
        visibleItems.push({ kind: 'dso', id: dso.id, name: `${dso.id} ${dso.name}`, data: dso, hor, x: p.x, y: p.y });

        targetCtx.save();
        const col = isRed ? 'rgba(232, 96, 76, 0.72)' : 'rgba(216, 174, 102, 0.72)';
        targetCtx.strokeStyle = col;
        targetCtx.lineWidth = 1;
        if (dso.type.includes('Galaxy')) {
          targetCtx.translate(p.x, p.y);
          targetCtx.rotate(-0.45);
          targetCtx.beginPath();
          targetCtx.ellipse(0, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
          targetCtx.stroke();
        } else if (dso.type.includes('Globular')) {
          targetCtx.beginPath();
          targetCtx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
          targetCtx.stroke();
          targetCtx.beginPath();
          targetCtx.moveTo(p.x - 4.2, p.y); targetCtx.lineTo(p.x + 4.2, p.y);
          targetCtx.moveTo(p.x, p.y - 4.2); targetCtx.lineTo(p.x, p.y + 4.2);
          targetCtx.stroke();
        } else {
          targetCtx.setLineDash([2, 2]);
          targetCtx.beginPath();
          targetCtx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
          targetCtx.stroke();
        }
        targetCtx.restore();
      }
    }

    // 6. Stars (filtered by Bortle limiting magnitude, sized by visual magnitude, colored by B-V)
    for (const { star, hor, p } of starProj.values()) {
      if (star.mag > sky.limMag) continue;
      visibleItems.push({ kind: 'star', id: star.id, name: star.name, data: star, hor, x: p.x, y: p.y });

      const magScale = Math.max(0.95, (4.8 - star.mag) * (dim / 560) * 0.92);
      const col = bvToColor(star.bv, isRed ? 'red' : 'starlight');

      // Soft airy diffraction halo for 1st-magnitude beacons
      if (star.mag < 1.1) {
        const g = targetCtx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, magScale * 3.1);
        g.addColorStop(0, col);
        g.addColorStop(1, isRed ? 'rgba(180, 32, 22, 0)' : 'rgba(200, 220, 255, 0)');
        targetCtx.fillStyle = g;
        targetCtx.beginPath();
        targetCtx.arc(p.x, p.y, magScale * 3.1, 0, Math.PI * 2);
        targetCtx.fill();
      }

      targetCtx.fillStyle = col;
      targetCtx.beginPath();
      targetCtx.arc(p.x, p.y, magScale, 0, Math.PI * 2);
      targetCtx.fill();

      // Label brightest navigational stars
      if (star.mag < 1.35 || star.id === 'umi-alp') {
        targetCtx.font = `500 ${Math.max(9.5, dim * 0.0175)}px "Plus Jakarta Sans", sans-serif`;
        targetCtx.fillStyle = isRed ? 'rgba(238, 114, 92, 0.88)' : 'rgba(244, 238, 224, 0.88)';
        targetCtx.textAlign = 'left';
        targetCtx.fillText(star.name, p.x + magScale + 4.5, p.y + 3);
      }
    }

    // 7. Planets, Sun & Moon above horizon
    for (const pl of sky.planets) {
      if (pl.alt < 0) continue;
      const p = projectSky(pl.alt, pl.az, cx, cy, R);
      if (!p) continue;
      visibleItems.push({ kind: 'planet', id: pl.id, name: `${pl.name} (${pl.symbol})`, data: pl, hor: { alt: pl.alt, az: pl.az }, x: p.x, y: p.y });

      targetCtx.save();
      targetCtx.strokeStyle = isRed ? '#ea644c' : '#e6b865';
      targetCtx.lineWidth = 1.25;
      targetCtx.beginPath();
      targetCtx.arc(p.x, p.y, 6.2, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.fillStyle = isRed ? pl.body.color.red : pl.body.color.starlight;
      targetCtx.beginPath();
      targetCtx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.font = `600 ${Math.max(10, dim * 0.0185)}px "Plus Jakarta Sans", sans-serif`;
      targetCtx.fillStyle = isRed ? '#f07860' : '#f2cf88';
      targetCtx.textAlign = 'left';
      targetCtx.fillText(`${pl.symbol} ${pl.name}`, p.x + 9, p.y + 3);
      targetCtx.restore();
    }

    if (sky.moonHor.alt >= 0) {
      const mp = projectSky(sky.moonHor.alt, sky.moonHor.az, cx, cy, R);
      if (mp) {
        visibleItems.push({ kind: 'moon', id: 'moon', name: `Moon (${sky.moon.phaseName})`, data: sky.moon, hor: sky.moonHor, x: mp.x, y: mp.y });
        targetCtx.save();
        targetCtx.fillStyle = isRed ? '#df6650' : '#f5ebd6';
        targetCtx.beginPath();
        targetCtx.arc(mp.x, mp.y, 6.8, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.font = `600 ${Math.max(10, dim * 0.0185)}px "Plus Jakarta Sans", sans-serif`;
        targetCtx.fillStyle = isRed ? '#f07c66' : '#f5ebd6';
        targetCtx.fillText('☾ Moon', mp.x + 10, mp.y + 3);
        targetCtx.restore();
      }
    }

    if (sky.sunHor.alt >= 0) {
      const sp = projectSky(sky.sunHor.alt, sky.sunHor.az, cx, cy, R);
      if (sp) {
        visibleItems.push({ kind: 'sun', id: 'sun', name: 'Sun (☉)', data: sky.sun, hor: sky.sunHor, x: sp.x, y: sp.y });
        targetCtx.save();
        targetCtx.fillStyle = isRed ? '#ef6c54' : '#ffdd88';
        targetCtx.beginPath();
        targetCtx.arc(sp.x, sp.y, 8, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.font = `600 ${Math.max(10, dim * 0.0185)}px "Plus Jakarta Sans", sans-serif`;
        targetCtx.fillText('☉ Sun', sp.x + 11, sp.y + 3);
        targetCtx.restore();
      }
    }

    // Highlight selected / hovered target
    const focus = hoveredItem || selectedItem;
    if (focus && !forExport) {
      const match = visibleItems.find(it => it.id === focus.id && it.kind === focus.kind);
      if (match) {
        targetCtx.save();
        targetCtx.strokeStyle = isRed ? '#f27862' : '#e6b865';
        targetCtx.lineWidth = 1.4;
        targetCtx.beginPath();
        targetCtx.arc(match.x, match.y, 11, 0, Math.PI * 2);
        targetCtx.stroke();
        targetCtx.restore();
      }
    }

    targetCtx.restore(); // End sky dome clip

    // 8. Engraved Horizon Compass Bezel
    targetCtx.save();
    targetCtx.strokeStyle = isRed ? 'rgba(220, 82, 62, 0.56)' : 'rgba(214, 168, 92, 0.52)';
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, R, 0, Math.PI * 2);
    targetCtx.stroke();

    targetCtx.strokeStyle = isRed ? 'rgba(220, 82, 62, 0.25)' : 'rgba(214, 168, 92, 0.24)';
    targetCtx.lineWidth = 0.9;
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, R + 12, 0, Math.PI * 2);
    targetCtx.stroke();

    const compassLabels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    targetCtx.font = `600 ${Math.max(10, dim * 0.019)}px "JetBrains Mono", monospace`;
    targetCtx.fillStyle = isRed ? '#e46c56' : '#e4c78c';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    for (let deg = 0; deg < 360; deg += 15) {
      const a = deg * DEG;
      const sinA = Math.sin(a), cosA = Math.cos(a);
      const tLen = deg % 45 === 0 ? 11 : 5;
      targetCtx.beginPath();
      targetCtx.moveTo(cx - R * sinA, cy - R * cosA);
      targetCtx.lineTo(cx - (R + tLen) * sinA, cy - (R + tLen) * cosA);
      targetCtx.stroke();
      if (compassLabels[deg]) {
        targetCtx.fillText(compassLabels[deg], cx - (R + 24) * sinA, cy - (R + 24) * cosA);
      }
    }
    targetCtx.restore();

    if (!forExport) {
      projectedObjects = visibleItems;
    }
    return visibleItems;
  }

  function renderInspector(sky) {
    if (!inspectorEl) return;
    const item = selectedItem || hoveredItem;
    if (!item) {
      const visStars = projectedObjects.filter(o => o.kind === 'star').length;
      const visDso = projectedObjects.filter(o => o.kind === 'dso').length;
      const visPlanets = projectedObjects.filter(o => o.kind === 'planet').map(p => p.data.name);
      const skyCondition = sky.sunHor.alt > 0 ? 'Daylight Sky'
        : sky.sunHor.alt > -6 ? 'Civil Twilight'
        : sky.sunHor.alt > -12 ? 'Nautical Twilight'
        : sky.sunHor.alt > -18 ? 'Astronomical Twilight'
        : 'True Astronomical Darkness';

      inspectorEl.innerHTML = `
        <div class="eyebrow">Sky Dome Summary</div>
        <h3 style="margin-top:0.2rem;">${store.get().locationName}</h3>
        <p style="font-size:0.85rem;color:var(--ink-secondary);">
          Click or hover any star, planet, or Messier object on the planisphere to inspect live altitude, azimuth, equatorial coordinates, and distance.
        </p>
        <div class="spec-grid">
          <div class="spec-item">
            <span class="spec-label">Sky Condition</span>
            <span class="spec-value">${skyCondition}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Local Sidereal Time</span>
            <span class="spec-value">${formatRA(sky.lst / 15)}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Visible Catalog Stars</span>
            <span class="spec-value">${visStars} (mag ≤ ${sky.limMag.toFixed(1)})</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Visible Deep-Sky</span>
            <span class="spec-value">${visDso} objects</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Sun Alt / Az</span>
            <span class="spec-value">${sky.sunHor.alt.toFixed(1)}° / ${sky.sunHor.az.toFixed(0)}°</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Planets Above Horizon</span>
            <span class="spec-value">${visPlanets.length ? visPlanets.join(', ') : 'None currently'}</span>
          </div>
        </div>
      `;
      return;
    }

    const d = item.data;
    const alt = item.hor.alt;
    const az = item.hor.az;
    let subtitle = '';
    let detailsHtml = '';
    let noteText = '';

    if (item.kind === 'star') {
      subtitle = `${d.bayer} · Constellation ${d.con} · Spectral ${d.spec}`;
      detailsHtml = `
        <div class="spec-item"><span class="spec-label">Visual Mag</span><span class="spec-value">${d.mag.toFixed(2)}m</span></div>
        <div class="spec-item"><span class="spec-label">Distance</span><span class="spec-value">${d.distLy.toLocaleString()} ly</span></div>
        <div class="spec-item"><span class="spec-label">RA (J2000)</span><span class="spec-value">${formatRA(d.ra)}</span></div>
        <div class="spec-item"><span class="spec-label">Dec (J2000)</span><span class="spec-value">${formatDec(d.dec)}</span></div>
        <div class="spec-item"><span class="spec-label">Altitude / Azimuth</span><span class="spec-value">${alt.toFixed(1)}° / ${az.toFixed(1)}°</span></div>
        <div class="spec-item"><span class="spec-label">Color Index (B−V)</span><span class="spec-value">${d.bv >= 0 ? '+' : ''}${d.bv.toFixed(2)}</span></div>
      `;
    } else if (item.kind === 'dso') {
      subtitle = `${d.type} · ${d.con}`;
      noteText = d.notes;
      detailsHtml = `
        <div class="spec-item"><span class="spec-label">Visual Mag</span><span class="spec-value">${d.mag.toFixed(1)}m</span></div>
        <div class="spec-item"><span class="spec-label">Angular Size</span><span class="spec-value">${d.size}′</span></div>
        <div class="spec-item"><span class="spec-label">Distance</span><span class="spec-value">${d.distLy >= 1e6 ? `${(d.distLy / 1e6).toFixed(2)} M ly` : `${d.distLy.toLocaleString()} ly`}</span></div>
        <div class="spec-item"><span class="spec-label">Alt / Az</span><span class="spec-value">${alt.toFixed(1)}° / ${az.toFixed(1)}°</span></div>
        <div class="spec-item"><span class="spec-label">RA (J2000)</span><span class="spec-value">${formatRA(d.ra)}</span></div>
        <div class="spec-item"><span class="spec-label">Dec (J2000)</span><span class="spec-value">${formatDec(d.dec)}</span></div>
      `;
    } else if (item.kind === 'planet') {
      subtitle = `${d.body.category} · Live Geocentric Ephemeris`;
      noteText = d.body.summary;
      detailsHtml = `
        <div class="spec-item"><span class="spec-label">Apparent Mag</span><span class="spec-value">${d.mag.toFixed(1)}m</span></div>
        <div class="spec-item"><span class="spec-label">Earth Distance</span><span class="spec-value">${d.eph.distEarthAU.toFixed(3)} AU</span></div>
        <div class="spec-item"><span class="spec-label">Alt / Az</span><span class="spec-value">${alt.toFixed(1)}° / ${az.toFixed(1)}°</span></div>
        <div class="spec-item"><span class="spec-label">Elongation</span><span class="spec-value">${d.eph.elongationDeg.toFixed(1)}°</span></div>
        <div class="spec-item"><span class="spec-label">RA</span><span class="spec-value">${formatRA(d.ra)}</span></div>
        <div class="spec-item"><span class="spec-label">Dec</span><span class="spec-value">${formatDec(d.dec)}</span></div>
      `;
    } else if (item.kind === 'moon') {
      subtitle = `${d.phaseName} · ${(d.illumination * 100).toFixed(1)}% Illuminated`;
      detailsHtml = `
        <div class="spec-item"><span class="spec-label">Earth Distance</span><span class="spec-value">${Math.round(d.distKm).toLocaleString()} km</span></div>
        <div class="spec-item"><span class="spec-label">Lunar Age</span><span class="spec-value">${d.ageDays.toFixed(1)} days</span></div>
        <div class="spec-item"><span class="spec-label">Alt / Az</span><span class="spec-value">${alt.toFixed(1)}° / ${az.toFixed(1)}°</span></div>
        <div class="spec-item"><span class="spec-label">Apparent Diam</span><span class="spec-value">${d.angularDiamArcmin.toFixed(1)}′</span></div>
      `;
    } else {
      subtitle = 'G2V Main-Sequence Star · Apparent Solar Disk';
      detailsHtml = `
        <div class="spec-item"><span class="spec-label">Alt / Az</span><span class="spec-value">${alt.toFixed(1)}° / ${az.toFixed(1)}°</span></div>
        <div class="spec-item"><span class="spec-label">Distance</span><span class="spec-value">${d.distAU.toFixed(5)} AU</span></div>
        <div class="spec-item"><span class="spec-label">Equation of Time</span><span class="spec-value">${d.eqOfTimeMin >= 0 ? '+' : ''}${d.eqOfTimeMin.toFixed(1)} min</span></div>
        <div class="spec-item"><span class="spec-label">Declination</span><span class="spec-value">${formatDec(d.dec)}</span></div>
      `;
    }

    inspectorEl.innerHTML = `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.75rem;">
        <div>
          <div class="eyebrow">${subtitle}</div>
          <h3 style="margin-top:0.2rem;">${item.name}</h3>
        </div>
        <button type="button" class="btn btn--sm btn--brass" id="sky-log-selected">+ Log</button>
      </div>
      ${noteText ? `<p style="font-size:0.84rem;color:var(--ink-secondary);">${noteText}</p>` : ''}
      <div class="spec-grid">${detailsHtml}</div>
      <div style="display:flex;justify-content:flex-end;">
        <button type="button" class="btn btn--sm btn--ghost" id="sky-clear-sel">Clear Selection</button>
      </div>
    `;

    inspectorEl.querySelector('#sky-log-selected')?.addEventListener('click', () => {
      onLogTarget?.({ id: item.id, name: item.name });
    });
    inspectorEl.querySelector('#sky-clear-sel')?.addEventListener('click', () => {
      selectedItem = null;
      hoveredItem = null;
      render();
    });
  }

  function render() {
    const st = store.get();
    const sky = computeSkyState();
    renderToContext(ctx, size, sky, st.theme);
    if (hudEl) {
      hudEl.textContent = `${formatCoord(sky.lat, 'N', 'S')} · ${formatCoord(sky.lon, 'E', 'W')}  ·  LST ${formatRA(sky.lst / 15)}  ·  BORTLE ${sky.bortle} (≤ ${sky.limMag.toFixed(1)}m)`;
    }
    renderInspector(sky);
  }

  // Hover & click hit-testing
  function findNearest(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best = 18;
    let found = null;
    for (const obj of projectedObjects) {
      const d = Math.hypot(mx - obj.x, my - obj.y);
      if (d < best) {
        best = d;
        found = obj;
      }
    }
    return found;
  }

  canvas.addEventListener('pointermove', (e) => {
    const hit = findNearest(e.clientX, e.clientY);
    if (hit !== hoveredItem) {
      hoveredItem = hit;
      canvas.style.cursor = hit ? 'pointer' : 'crosshair';
      render();
    }
  });

  canvas.addEventListener('pointerleave', () => {
    if (hoveredItem) {
      hoveredItem = null;
      render();
    }
  });

  canvas.addEventListener('click', (e) => {
    const hit = findNearest(e.clientX, e.clientY);
    selectedItem = hit;
    render();
  });

  // High-Res 1800x1800 PNG Export
  exportPngBtn?.addEventListener('click', () => {
    const st = store.get();
    const sky = computeSkyState();
    const off = document.createElement('canvas');
    const dim = 1800;
    off.width = dim;
    off.height = dim + 120;
    const octx = off.getContext('2d');
    renderToContext(octx, dim, sky, st.theme === 'red' ? 'red' : 'starlight', { forExport: true });

    // Archival footer stamp
    octx.fillStyle = st.theme === 'red' ? '#110605' : '#0b1019';
    octx.fillRect(0, dim, dim, 120);
    octx.fillStyle = st.theme === 'red' ? '#e66c56' : '#e4c78c';
    octx.font = '600 30px "Cormorant Garamond", Georgia, serif';
    octx.fillText(`EPHEMERIS CELESTIAL PLANISPHERE — ${st.locationName}`, 64, dim + 52);
    octx.font = '400 21px "JetBrains Mono", monospace';
    octx.fillStyle = st.theme === 'red' ? '#be5444' : '#b7c2d2';
    const dtStr = new Date(st.simTimeMs).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    octx.fillText(`${formatCoord(sky.lat, 'N', 'S')} · ${formatCoord(sky.lon, 'E', 'W')}  |  ${dtStr}  |  LST ${formatRA(sky.lst / 15)}  |  Bortle ${sky.bortle}`, 64, dim + 90);

    const a = document.createElement('a');
    a.download = `ephemeris-planisphere-${new Date(st.simTimeMs).toISOString().slice(0, 10)}.png`;
    a.href = off.toDataURL('image/png');
    a.click();
    notify('Exported 1800px high-resolution star chart PNG.');
  });

  // Pure Vector SVG Export (100% client-side, printable archival chart!)
  exportSvgBtn?.addEventListener('click', () => {
    const st = store.get();
    const sky = computeSkyState();
    const dim = 1000, cx = 500, cy = 485, R = 420;
    const starMap = new Map();
    for (const s of STARS) {
      const hor = equatorialToHorizontal(s.ra, s.dec, sky.jd, sky.lat, sky.lon);
      if (hor.alt >= 0) starMap.set(s.id, { s, p: projectSky(hor.alt, hor.az, cx, cy, R) });
    }

    const linesSvg = [];
    if (showConstellations) {
      for (const con of CONSTELLATIONS) {
        for (const [a, b] of con.lines) {
          const pa = starMap.get(a), pb = starMap.get(b);
          if (pa && pb) {
            linesSvg.push(`<line x1="${pa.p.x.toFixed(1)}" y1="${pa.p.y.toFixed(1)}" x2="${pb.p.x.toFixed(1)}" y2="${pb.p.y.toFixed(1)}" stroke="#4a6380" stroke-width="0.9" opacity="0.55"/>`);
          }
        }
      }
    }

    const starsSvg = [];
    for (const { s, p } of starMap.values()) {
      if (s.mag > sky.limMag) continue;
      const r = Math.max(1.0, (4.6 - s.mag) * 1.15);
      starsSvg.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(2)}" fill="#162133"/>`);
      if (s.mag < 1.5 || s.id === 'umi-alp') {
        starsSvg.push(`<text x="${(p.x + r + 4).toFixed(1)}" y="${(p.y + 3).toFixed(1)}" font-family="Georgia,serif" font-size="11" fill="#1b2638">${s.name}</text>`);
      }
    }

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1060" width="1000" height="1060">
  <rect width="1000" height="1060" fill="#f6f1e6"/>
  <rect x="20" y="20" width="960" height="1020" fill="none" stroke="#8e6a32" stroke-width="1.2"/>
  <circle cx="${cx}" cy="${cy}" r="${R}" fill="#fbf8f1" stroke="#182334" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy}" r="${(R * Math.tan(30 * DEG)).toFixed(1)}" fill="none" stroke="#c8bfa8" stroke-dasharray="4 4"/>
  <circle cx="${cx}" cy="${cy}" r="${(R * Math.tan(15 * DEG)).toFixed(1)}" fill="none" stroke="#c8bfa8" stroke-dasharray="4 4"/>
  <g>${linesSvg.join('\n  ')}</g>
  <g>${starsSvg.join('\n  ')}</g>
  <text x="500" y="54" text-anchor="middle" font-family="monospace" font-size="16" font-weight="bold" fill="#182334">N</text>
  <text x="500" y="928" text-anchor="middle" font-family="monospace" font-size="16" font-weight="bold" fill="#182334">S</text>
  <text x="64" y="490" text-anchor="middle" font-family="monospace" font-size="16" font-weight="bold" fill="#182334">E</text>
  <text x="936" y="490" text-anchor="middle" font-family="monospace" font-size="16" font-weight="bold" fill="#182334">W</text>
  <text x="500" y="982" text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="#182334">EPHEMERIS ARCHIVAL STAR CHART — ${st.locationName}</text>
  <text x="500" y="1012" text-anchor="middle" font-family="monospace" font-size="13" fill="#525d6e">${formatCoord(sky.lat, 'N', 'S')} · ${formatCoord(sky.lon, 'E', 'W')}  |  ${new Date(st.simTimeMs).toISOString().slice(0, 16)}Z  |  LST ${formatRA(sky.lst / 15)}  |  Bortle ${sky.bortle}</text>
</svg>`;

    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `ephemeris-starchart-${new Date(st.simTimeMs).toISOString().slice(0, 10)}.svg`;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Exported printable vector star chart SVG.');
  });

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    size = Math.max(300, Math.min(620, Math.floor(rect.width)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(size * dpr);
    canvas.height = Math.floor(size * dpr);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    canvas.style.marginInline = 'auto';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  let lastTick = 0;
  function tick(nowMs) {
    if (nowMs - lastTick > 750) {
      lastTick = nowMs;
      render();
    }
  }

  store.subscribe((_st, patch) => {
    if ('theme' in patch || 'lat' in patch || 'lon' in patch || 'bortle' in patch || 'simTimeMs' in patch) {
      syncLocationControls();
      render();
    }
  });

  syncLocationControls();
  resize();
  window.addEventListener('resize', resize);

  return {
    tick,
    render,
    focusObjectById(id) {
      render();
      const hit = projectedObjects.find(o => o.id === id);
      if (hit) {
        selectedItem = hit;
        render();
        return true;
      }
      return false;
    }
  };
}
