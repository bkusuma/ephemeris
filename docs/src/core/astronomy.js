/**
 * EPHEMERIS — Pure Zero-Dependency Astronomical Mechanics & Ephemeris Engine
 * References:
 *   - Jean Meeus, "Astronomical Algorithms" (2nd ed.)
 *   - NASA/JPL Approximate Positions of the Planets (Standish 1992/2006)
 *   - USNO Circular 179 (Sidereal Time & Apparent Solar Coordinates)
 */

import { SOLAR_BODIES } from '../data/solar-system.js';

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;
export const AU_KM = 149597870.7;
export const SPEED_OF_LIGHT_KM_S = 299792.458;
export const MU_SUN_KM3_S2 = 1.32712440018e11; // GM_sun in km^3/s^2
export const SYNODIC_MONTH = 29.530588861;
export const J2000_JD = 2451545.0;

export function normDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

export function normDegSigned(deg) {
  let d = normDeg(deg);
  return d > 180 ? d - 360 : d;
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/** Convert JS Date (or ms timestamp) to Julian Date */
export function dateToJD(date) {
  const ms = date instanceof Date ? date.getTime() : Number(date);
  return ms / 86400000 + 2440587.5;
}

/** Convert Julian Date to JS Date */
export function jdToDate(jd) {
  return new Date((jd - 2440587.5) * 86400000);
}

/** Julian centuries since J2000.0 */
export function julianCenturies(jd) {
  return (jd - J2000_JD) / 36525.0;
}

/** Mean obliquity of the ecliptic (degrees) */
export function obliquityDeg(jd) {
  const T = julianCenturies(jd);
  return 23.43929111 - (46.8150 * T + 0.00059 * T * T - 0.001813 * T * T * T) / 3600;
}

/** Greenwich Mean Sidereal Time (degrees, 0..360) */
export function gmstDegrees(jd) {
  const T = julianCenturies(jd);
  const d = jd - J2000_JD;
  const gmst = 280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - (T * T * T) / 38710000;
  return normDeg(gmst);
}

/** Local Sidereal Time (degrees, 0..360) */
export function lstDegrees(jd, lonDeg) {
  return normDeg(gmstDegrees(jd) + lonDeg);
}

/**
 * Solve Kepler's Equation M = E - e * sin(E) via damped Newton-Raphson.
 * Converges cleanly even for high-eccentricity comets like 1P/Halley (e = 0.967).
 */
export function solveKepler(M_rad, e) {
  let M = ((M_rad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  if (M > Math.PI) M -= 2 * Math.PI;
  let E = e < 0.8 ? M + e * Math.sin(M) : (M >= 0 ? Math.PI : -Math.PI);
  for (let i = 0; i < 30; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    const delta = f / fp;
    E -= delta;
    if (Math.abs(delta) < 1e-11) break;
  }
  return E;
}

/**
 * Compute heliocentric J2000 ecliptic state for any solar system body at Julian Date jd.
 */
export function getHeliocentricState(body, jd) {
  const T = julianCenturies(jd);
  const el = body.elements;

  const a = el.a + el.aDot * T;
  const e = clamp(el.e + el.eDot * T, 0, 0.995);
  const I = (el.I + el.IDot * T) * DEG;
  const L = el.L + el.LDot * T;
  const wBar = el.wBar + el.wBarDot * T;
  const O = (el.O + el.ODot * T) * DEG;

  const omega = (wBar - (el.O + el.ODot * T)) * DEG;
  let Mdeg = L - wBar;
  if (body.extraTerms) {
    const { b, c, s, f } = body.extraTerms;
    Mdeg += b * T * T + c * Math.cos(f * T * DEG) + s * Math.sin(f * T * DEG);
  }
  Mdeg = normDegSigned(Mdeg);
  const Mrad = Mdeg * DEG;

  const E = solveKepler(Mrad, e);
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);

  const cosO = Math.cos(O), sinO = Math.sin(O);
  const cosI = Math.cos(I), sinI = Math.sin(I);
  const cosW = Math.cos(omega), sinW = Math.sin(omega);

  const x = (cosW * cosO - sinW * sinO * cosI) * xp + (-sinW * cosO - cosW * sinO * cosI) * yp;
  const y = (cosW * sinO + sinW * cosO * cosI) * xp + (-sinW * sinO + cosW * cosO * cosI) * yp;
  const z = (sinW * sinI) * xp + (cosW * sinI) * yp;

  const r = Math.hypot(x, y, z);
  const lon = normDeg(Math.atan2(y, x) * RAD);
  const lat = Math.asin(clamp(z / r, -1, 1)) * RAD;
  const trueAnomaly = normDeg(Math.atan2(yp, xp) * RAD);

  // Instantaneous orbital speed via Vis-Viva Equation: v = sqrt(GM * (2/r - 1/a))
  const rKm = r * AU_KM;
  const aKm = a * AU_KM;
  const speedKmS = Math.sqrt(Math.max(0, MU_SUN_KM3_S2 * (2 / rKm - 1 / aKm)));

  return {
    id: body.id,
    x, y, z,
    r,
    a, e,
    lon,
    lat,
    trueAnomaly,
    meanAnomaly: normDeg(Mdeg),
    speedKmS,
    perihelionLon: normDeg(wBar)
  };
}

/** Generate closed elliptical orbit points in heliocentric ecliptic coordinates */
export function getOrbitPath(body, jd, steps = 160) {
  const T = julianCenturies(jd);
  const el = body.elements;
  const a = el.a + el.aDot * T;
  const e = clamp(el.e + el.eDot * T, 0, 0.995);
  const I = (el.I + el.IDot * T) * DEG;
  const O = (el.O + el.ODot * T) * DEG;
  const omega = (el.wBar + el.wBarDot * T - (el.O + el.ODot * T)) * DEG;

  const cosO = Math.cos(O), sinO = Math.sin(O);
  const cosI = Math.cos(I), sinI = Math.sin(I);
  const cosW = Math.cos(omega), sinW = Math.sin(omega);

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const E = (i / steps) * 2 * Math.PI;
    const xp = a * (Math.cos(E) - e);
    const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const x = (cosW * cosO - sinW * sinO * cosI) * xp + (-sinW * cosO - cosW * sinO * cosI) * yp;
    const y = (cosW * sinO + sinW * cosO * cosI) * xp + (-sinW * sinO + cosW * cosO * cosI) * yp;
    const z = (sinW * sinI) * xp + (cosW * sinI) * yp;
    pts.push({ x, y, z });
  }
  return pts;
}

/** Convert ecliptic Cartesian vector (AU) to Equatorial RA (hours) & Dec (degrees) */
export function eclipticToEquatorial(x, y, z, jd) {
  const eps = obliquityDeg(jd) * DEG;
  const xeq = x;
  const yeq = y * Math.cos(eps) - z * Math.sin(eps);
  const zeq = y * Math.sin(eps) + z * Math.cos(eps);
  const dist = Math.hypot(xeq, yeq, zeq);
  const raDeg = normDeg(Math.atan2(yeq, xeq) * RAD);
  const decDeg = Math.asin(clamp(zeq / dist, -1, 1)) * RAD;
  return { ra: raDeg / 15, dec: decDeg, dist };
}

/** Compute full geocentric & heliocentric state for a planet at jd */
export function getPlanetEphemeris(body, jd, earthState = null) {
  const earth = earthState || getHeliocentricState(SOLAR_BODIES.find(b => b.id === 'earth'), jd);
  const helio = body.id === 'earth' ? earth : getHeliocentricState(body, jd);

  if (body.id === 'earth') {
    return {
      ...helio,
      distEarthAU: 0,
      lightMinutes: 0,
      ra: null,
      dec: null,
      elongationDeg: null,
      mag: null
    };
  }

  const gx = helio.x - earth.x;
  const gy = helio.y - earth.y;
  const gz = helio.z - earth.z;
  const eq = eclipticToEquatorial(gx, gy, gz, jd);
  const distEarthAU = eq.dist;
  const lightMinutes = (distEarthAU * AU_KM) / SPEED_OF_LIGHT_KM_S / 60;

  // Sun-Earth-Planet elongation & phase angle
  const r = helio.r;
  const R = earth.r;
  const d = distEarthAU;
  const cosElong = clamp((R * R + d * d - r * r) / (2 * R * d), -1, 1);
  const elongationDeg = Math.acos(cosElong) * RAD;
  const cosPhase = clamp((r * r + d * d - R * R) / (2 * r * d), -1, 1);
  const phaseDeg = Math.acos(cosPhase) * RAD;

  // Approximate visual magnitude (Müller/Mallama phase curve approximation)
  const mag = body.absMag + 5 * Math.log10(Math.max(0.01, r * d)) + 0.014 * phaseDeg;

  return {
    ...helio,
    distEarthAU,
    lightMinutes,
    ra: eq.ra,
    dec: eq.dec,
    elongationDeg,
    phaseDeg,
    mag
  };
}

/** Convert Equatorial (RA hours, Dec deg) to Local Horizontal (Alt deg, Az deg N=0 E=90) */
export function equatorialToHorizontal(raHours, decDeg, jd, latDeg, lonDeg, applyRefraction = true) {
  const lst = lstDegrees(jd, lonDeg);
  const ha = (lst - raHours * 15) * DEG;
  const dec = decDeg * DEG;
  const lat = latDeg * DEG;

  const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
  let alt = Math.asin(clamp(sinAlt, -1, 1)) * RAD;

  const cosAzNum = Math.sin(dec) - Math.sin(alt * DEG) * Math.sin(lat);
  const cosAzDen = Math.cos(alt * DEG) * Math.cos(lat);
  let az = Math.acos(clamp(cosAzNum / (Math.abs(cosAzDen) < 1e-10 ? 1e-10 : cosAzDen), -1, 1)) * RAD;
  if (Math.sin(ha) > 0) az = 360 - az;

  // Saemundsson atmospheric refraction correction for apparent altitude above -1°
  if (applyRefraction && alt > -1.0) {
    const rArcmin = 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * DEG);
    alt += rArcmin / 60;
  }

  return { alt, az: normDeg(az), haHours: normDegSigned(lst - raHours * 15) / 15 };
}

/**
 * Solar Position, Apparent Longitude & Equation of Time (Meeus Ch. 25 / 28)
 */
export function getSunPosition(jd) {
  const T = julianCenturies(jd);
  const L0 = normDeg(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = normDeg(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;

  const Mrad = M * DEG;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mrad)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad)
    + 0.000289 * Math.sin(3 * Mrad);

  const trueLon = normDeg(L0 + C);
  const v = M + C;
  const distAU = (1.000001018 * (1 - e * e)) / (1 + e * Math.cos(v * DEG));

  const omega = 125.04 - 1934.136 * T;
  const appLon = normDeg(trueLon - 0.00569 - 0.00478 * Math.sin(omega * DEG));
  const eps = (obliquityDeg(jd) + 0.00256 * Math.cos(omega * DEG)) * DEG;

  const raRad = Math.atan2(Math.cos(eps) * Math.sin(appLon * DEG), Math.cos(appLon * DEG));
  const raHours = normDeg(raRad * RAD) / 15;
  const decDeg = Math.asin(clamp(Math.sin(eps) * Math.sin(appLon * DEG), -1, 1)) * RAD;

  // Equation of Time (minutes): Apparent Solar Time - Mean Solar Time
  const y = Math.tan(eps / 2) ** 2;
  const L0rad = L0 * DEG;
  const eotRad = y * Math.sin(2 * L0rad)
    - 2 * e * Math.sin(Mrad)
    + 4 * e * y * Math.sin(Mrad) * Math.cos(2 * L0rad)
    - 0.5 * y * y * Math.sin(4 * L0rad)
    - 1.25 * e * e * Math.sin(2 * Mrad);
  const eqOfTimeMin = eotRad * RAD * 4;

  // Separate eccentricity & obliquity components (minutes) for educational analemma chart
  const eotEccentricityMin = (-2 * e * Math.sin(Mrad) - 1.25 * e * e * Math.sin(2 * Mrad)) * RAD * 4;
  const eotObliquityMin = (y * Math.sin(2 * L0rad) - 0.5 * y * y * Math.sin(4 * L0rad)) * RAD * 4;

  return {
    ra: raHours,
    dec: decDeg,
    eclipticLon: appLon,
    distAU,
    eqOfTimeMin,
    eotEccentricityMin,
    eotObliquityMin
  };
}

/**
 * Compute Sunrise, Sunset, Solar Noon & Civil/Nautical/Astronomical Twilight (UTC hours 0..24)
 */
export function getTwilightTimes(date, latDeg, lonDeg) {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const d = date.getUTCDate();
  const noonUtc = new Date(Date.UTC(y, m, d, 12, 0, 0));
  const jdNoon = dateToJD(noonUtc) - lonDeg / 360;
  const sun = getSunPosition(jdNoon);

  const solarNoonUtcHours = ((12 - lonDeg / 15 - sun.eqOfTimeMin / 60) % 24 + 24) % 24;
  const lat = latDeg * DEG;
  const dec = sun.dec * DEG;

  function calcThreshold(altDeg) {
    const cosH = (Math.sin(altDeg * DEG) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
    if (cosH > 1) return { state: 'always-below', rise: null, set: null, durationHours: 0 };
    if (cosH < -1) return { state: 'always-above', rise: null, set: null, durationHours: 24 };
    const hHours = (Math.acos(cosH) * RAD) / 15;
    return {
      state: 'normal',
      rise: ((solarNoonUtcHours - hHours) % 24 + 24) % 24,
      set: ((solarNoonUtcHours + hHours) % 24 + 24) % 24,
      durationHours: hHours * 2
    };
  }

  return {
    solarNoonUtcHours,
    sunDec: sun.dec,
    eqOfTimeMin: sun.eqOfTimeMin,
    daylight: calcThreshold(-0.833),
    civil: calcThreshold(-6),
    nautical: calcThreshold(-12),
    astronomical: calcThreshold(-18),
    goldenHour: calcThreshold(6)
  };
}

/** Generate 73-point Solar Analemma over a full calendar year */
export function getSolarAnalemma(year, latDeg, lonDeg) {
  const pts = [];
  for (let doy = 0; doy < 365; doy += 5) {
    const dt = new Date(Date.UTC(year, 0, 1 + doy, 12, 0, 0));
    const jd = dateToJD(dt) - lonDeg / 360; // Local Mean Solar Noon
    const sun = getSunPosition(jd);
    const hor = equatorialToHorizontal(sun.ra, sun.dec, jd, latDeg, lonDeg, false);
    pts.push({
      doy,
      date: dt,
      month: dt.getUTCMonth(),
      dec: sun.dec,
      eqOfTimeMin: sun.eqOfTimeMin,
      eotEccentricityMin: sun.eotEccentricityMin,
      eotObliquityMin: sun.eotObliquityMin,
      alt: hor.alt,
      az: hor.az
    });
  }
  return pts;
}

/**
 * Lunar Ephemeris (Meeus Ch. 47 & 48 simplified high-accuracy periodic series)
 * Accurate to ~0.3° in position, ~0.4% in illumination, ~200 km in distance.
 */
export function getMoonPosition(jd) {
  const T = julianCenturies(jd);
  const d = jd - J2000_JD;

  // Fundamental arguments (degrees)
  const Lp = normDeg(218.3164477 + 481267.88123421 * T);   // Moon mean longitude
  const D  = normDeg(297.8501921 + 445267.1114034 * T);    // Mean elongation from Sun
  const M  = normDeg(357.5291092 + 35999.0502909 * T);     // Sun mean anomaly
  const Mp = normDeg(134.9633964 + 477198.8675055 * T);    // Moon mean anomaly
  const F  = normDeg(93.2720950  + 483202.0175233 * T);    // Argument of latitude

  const Dr = D * DEG, Mr = M * DEG, Mpr = Mp * DEG, Fr = F * DEG;

  // Principal periodic terms for longitude (deg)
  const lon = normDeg(
    Lp
    + 6.288774 * Math.sin(Mpr)
    + 1.274027 * Math.sin(2 * Dr - Mpr)
    + 0.658314 * Math.sin(2 * Dr)
    + 0.213618 * Math.sin(2 * Mpr)
    - 0.185116 * Math.sin(Mr)
    - 0.114332 * Math.sin(2 * Fr)
    + 0.058793 * Math.sin(2 * Dr - 2 * Mpr)
    + 0.057066 * Math.sin(2 * Dr - Mr - Mpr)
    + 0.053322 * Math.sin(2 * Dr + Mpr)
    + 0.045758 * Math.sin(2 * Dr - Mr)
  );

  // Principal periodic terms for latitude (deg)
  const lat =
    5.128122 * Math.sin(Fr)
    + 0.280602 * Math.sin(Mpr + Fr)
    + 0.277693 * Math.sin(Mpr - Fr)
    + 0.173237 * Math.sin(2 * Dr - Fr)
    + 0.055413 * Math.sin(2 * Dr - Mpr + Fr)
    + 0.046271 * Math.sin(2 * Dr - Mpr - Fr);

  // Earth-Moon center distance (km)
  const distKm =
    385000.56
    - 20905.355 * Math.cos(Mpr)
    - 3699.111 * Math.cos(2 * Dr - Mpr)
    - 2955.968 * Math.cos(2 * Dr)
    - 569.925 * Math.cos(2 * Mpr)
    + 246.158 * Math.cos(2 * Dr - 2 * Mpr)
    - 152.138 * Math.cos(2 * Dr - Mr - Mpr)
    - 170.733 * Math.cos(2 * Dr + Mpr);

  // Convert to Equatorial RA/Dec
  const lonR = lon * DEG, latR = lat * DEG;
  const x = Math.cos(latR) * Math.cos(lonR);
  const y = Math.cos(latR) * Math.sin(lonR);
  const z = Math.sin(latR);
  const eq = eclipticToEquatorial(x, y, z, jd);

  // Sun-Moon elongation & phase angle
  const sun = getSunPosition(jd);
  const dLon = normDeg(lon - sun.eclipticLon); // 0=New, 90=First Quarter, 180=Full, 270=Last Quarter
  const phaseFraction = dLon / 360;
  const ageDays = phaseFraction * SYNODIC_MONTH;
  const illumination = (1 - Math.cos(dLon * DEG)) / 2;
  const waxing = dLon < 180;
  const angularDiamArcmin = (2 * Math.atan(1737.4 / distKm) * RAD) * 60;

  // Approximate optical libration in longitude & latitude (deg)
  const librationLon = -6.29 * Math.sin(Mpr) - 1.27 * Math.sin(2 * Dr - Mpr);
  const librationLat = -6.68 * Math.sin(Fr);

  let phaseName = 'New Moon';
  if (dLon < 11.25 || dLon >= 348.75) phaseName = 'New Moon';
  else if (dLon < 78.75) phaseName = 'Waxing Crescent';
  else if (dLon < 101.25) phaseName = 'First Quarter';
  else if (dLon < 168.75) phaseName = 'Waxing Gibbous';
  else if (dLon < 191.25) phaseName = 'Full Moon';
  else if (dLon < 258.75) phaseName = 'Waning Gibbous';
  else if (dLon < 281.25) phaseName = 'Last Quarter';
  else phaseName = 'Waning Crescent';

  const apsisLabel = distKm < 363000 ? 'Near Perigee (Supermoon Range)'
    : distKm > 403500 ? 'Near Apogee (Micromoon Range)'
    : 'Mean Orbital Distance';

  // Estimate next full & new moon JDs
  const degToFull = normDeg(180 - dLon);
  const degToNew = normDeg(360 - dLon);
  const daysToFull = (degToFull / 360) * SYNODIC_MONTH;
  const daysToNew = (degToNew / 360) * SYNODIC_MONTH;

  return {
    ra: eq.ra,
    dec: eq.dec,
    eclipticLon: lon,
    eclipticLat: lat,
    distKm,
    angularDiamArcmin,
    elongationDeg: dLon,
    phaseFraction,
    illumination,
    ageDays,
    waxing,
    phaseName,
    apsisLabel,
    librationLon,
    librationLat,
    nextFullDate: jdToDate(jd + daysToFull),
    nextNewDate: jdToDate(jd + daysToNew),
    daysSinceJ2000: d
  };
}

/**
 * Compute Hohmann Transfer Astrodynamics between two coplanar circularized planetary orbits.
 */
export function computeHohmannTransfer(fromBody, toBody, jd = dateToJD(new Date())) {
  const r1AU = fromBody.elements.a;
  const r2AU = toBody.elements.a;
  const r1 = r1AU * AU_KM;
  const r2 = r2AU * AU_KM;
  const aT = 0.5 * (r1 + r2);

  const v1Circ = Math.sqrt(MU_SUN_KM3_S2 / r1);
  const v2Circ = Math.sqrt(MU_SUN_KM3_S2 / r2);
  const vTrans1 = Math.sqrt(MU_SUN_KM3_S2 * (2 / r1 - 1 / aT));
  const vTrans2 = Math.sqrt(MU_SUN_KM3_S2 * (2 / r2 - 1 / aT));

  const dv1 = Math.abs(vTrans1 - v1Circ);
  const dv2 = Math.abs(v2Circ - vTrans2);
  const totalDv = dv1 + dv2;

  const transferSec = Math.PI * Math.sqrt((aT ** 3) / MU_SUN_KM3_S2);
  const transferDays = transferSec / 86400;

  const P1 = fromBody.periodDays;
  const P2 = toBody.periodDays;
  const synodicDays = Math.abs(P1 - P2) < 1e-6 ? Infinity : Math.abs(1 / (1 / P1 - 1 / P2));

  // Required angular lead of target planet at launch (degrees)
  const targetTravelDuringTransfer = (transferDays / P2) * 360;
  const requiredPhaseAngleDeg = normDegSigned(180 - targetTravelDuringTransfer);

  // Estimate current phase angle & days until next window
  const s1 = getHeliocentricState(fromBody, jd);
  const s2 = getHeliocentricState(toBody, jd);
  const currentPhaseDeg = normDegSigned(s2.lon - s1.lon);
  const relRateDegPerDay = (360 / P2) - (360 / P1);
  let daysToNextWindow = 0;
  if (Math.abs(relRateDegPerDay) > 1e-9) {
    let diff = normDegSigned(requiredPhaseAngleDeg - currentPhaseDeg);
    if (relRateDegPerDay > 0 && diff < 0) diff += 360;
    if (relRateDegPerDay < 0 && diff > 0) diff -= 360;
    daysToNextWindow = diff / relRateDegPerDay;
  }

  return {
    from: fromBody,
    to: toBody,
    r1AU,
    r2AU,
    aTransferAU: aT / AU_KM,
    eccentricity: Math.abs(r2 - r1) / (r1 + r2),
    dv1KmS: dv1,
    dv2KmS: dv2,
    totalDvKmS: totalDv,
    transferDays,
    synodicDays,
    requiredPhaseAngleDeg,
    currentPhaseDeg,
    daysToNextWindow,
    nextWindowDate: jdToDate(jd + daysToNextWindow),
    outbound: r2 > r1
  };
}

/**
 * Physically calibrated B-V color index to RGB hex/css string (Ballesteros 2012 approximation).
 */
export function bvToColor(bv, theme = 'starlight') {
  if (theme === 'red') {
    const lum = clamp(185 - bv * 22, 115, 225);
    return `rgb(${Math.round(lum)}, ${Math.round(lum * 0.24)}, ${Math.round(lum * 0.18)})`;
  }
  const c = clamp(bv, -0.4, 2.0);
  let r, g, b;
  if (c < 0.0) {
    const t = (c + 0.4) / 0.4;
    r = 155 + 60 * t;
    g = 185 + 45 * t;
    b = 255;
  } else if (c < 0.4) {
    const t = c / 0.4;
    r = 215 + 40 * t;
    g = 230 + 22 * t;
    b = 255 - 12 * t;
  } else if (c < 1.1) {
    const t = (c - 0.4) / 0.7;
    r = 255;
    g = 252 - 52 * t;
    b = 243 - 110 * t;
  } else {
    const t = (c - 1.1) / 0.9;
    r = 255;
    g = 200 - 75 * t;
    b = 133 - 68 * t;
  }

  if (theme === 'vellum') {
    // Richer, ink-legible mineral pigments on warm cream parchment
    const dr = Math.round(r * 0.56);
    const dg = Math.round(g * 0.50);
    const db = Math.round(b * 0.52);
    return `rgb(${dr}, ${dg}, ${db})`;
  }
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

/** Bortle Dark-Sky Class (1..9) to approximate naked-eye limiting magnitude */
export function bortleLimitingMag(bortle) {
  const table = [7.6, 7.1, 6.6, 6.2, 5.7, 5.2, 4.6, 4.0, 3.3];
  return table[clamp(Math.round(bortle), 1, 9) - 1];
}

/** Formatting helpers */
export function formatRA(raHours) {
  if (raHours == null || Number.isNaN(raHours)) return '—';
  const norm = ((raHours % 24) + 24) % 24;
  const h = Math.floor(norm);
  const mFull = (norm - h) * 60;
  const m = Math.floor(mFull);
  const s = Math.floor((mFull - m) * 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function formatDec(decDeg) {
  if (decDeg == null || Number.isNaN(decDeg)) return '—';
  const sign = decDeg >= 0 ? '+' : '−';
  const abs = Math.abs(decDeg);
  const d = Math.floor(abs);
  const mFull = (abs - d) * 60;
  const m = Math.floor(mFull);
  const s = Math.floor((mFull - m) * 60);
  return `${sign}${String(d).padStart(2, '0')}° ${String(m).padStart(2, '0')}′ ${String(s).padStart(2, '0')}″`;
}

export function formatHoursUTC(hours) {
  if (hours == null || Number.isNaN(hours)) return '—';
  const norm = ((hours % 24) + 24) % 24;
  const h = Math.floor(norm);
  const m = Math.round((norm - h) * 60);
  const hAdj = m === 60 ? (h + 1) % 24 : h;
  const mAdj = m === 60 ? 0 : m;
  return `${String(hAdj).padStart(2, '0')}:${String(mAdj).padStart(2, '0')} UTC`;
}

export function formatCoord(val, pos, neg) {
  const hemi = val >= 0 ? pos : neg;
  return `${Math.abs(val).toFixed(2)}° ${hemi}`;
}
