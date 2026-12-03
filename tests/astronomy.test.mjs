import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dateToJD,
  jdToDate,
  getHeliocentricState,
  getPlanetEphemeris,
  getSunPosition,
  getMoonPosition,
  equatorialToHorizontal,
  computeHohmannTransfer,
  getTwilightTimes,
  solveKepler
} from '../docs/src/core/astronomy.js';
import { SOLAR_BODIES } from '../docs/src/data/solar-system.js';
import { STARS, STAR_BY_ID } from '../docs/src/data/stars.js';
import { CONSTELLATIONS } from '../docs/src/data/constellations.js';
import { DEEP_SKY_OBJECTS } from '../docs/src/data/deep-sky.js';

const bodyById = id => SOLAR_BODIES.find(b => b.id === id);

test('Julian Date matches exact J2000.0 epoch and round-trips', () => {
  const j2000 = new Date('2000-01-01T12:00:00Z');
  const jd = dateToJD(j2000);
  assert.equal(jd, 2451545.0);
  assert.equal(jdToDate(jd).toISOString(), '2000-01-01T12:00:00.000Z');
});

test('Kepler solver converges cleanly even at Halley extreme eccentricity (e = 0.967)', () => {
  for (const M of [-2.8, -0.5, 0.001, 0.7, 2.5, Math.PI]) {
    const E = solveKepler(M, 0.96714);
    const residual = Math.abs(E - 0.96714 * Math.sin(E) - M);
    assert.ok(residual < 1e-9, `Kepler residual too large: ${residual}`);
  }
});

test('Earth perihelion, aphelion, and orbital velocity match astronomical benchmarks', () => {
  const earth = bodyById('earth');
  const jan = getHeliocentricState(earth, dateToJD(new Date('2026-01-03T12:00:00Z')));
  const jul = getHeliocentricState(earth, dateToJD(new Date('2026-07-04T12:00:00Z')));
  assert.ok(jan.r < 0.985 && jan.r > 0.980, `Jan distance ${jan.r}`);
  assert.ok(jul.r > 1.015 && jul.r < 1.020, `Jul distance ${jul.r}`);
  assert.ok(jan.speedKmS > jul.speedKmS, 'Kepler 2nd law: Earth moves faster at perihelion');
  assert.ok(jan.speedKmS > 30.1 && jan.speedKmS < 30.5, `Perihelion speed ${jan.speedKmS}`);
});

test('2020 Great Conjunction places Jupiter & Saturn within 0.35° geocentric separation', () => {
  const jd = dateToJD(new Date('2020-12-21T18:22:00Z'));
  const earth = getHeliocentricState(bodyById('earth'), jd);
  const jup = getPlanetEphemeris(bodyById('jupiter'), jd, earth);
  const sat = getPlanetEphemeris(bodyById('saturn'), jd, earth);
  const dRA = (jup.ra - sat.ra) * 15 * Math.cos(((jup.dec + sat.dec) / 2) * Math.PI / 180);
  const dDec = jup.dec - sat.dec;
  const sepDeg = Math.hypot(dRA, dDec);
  assert.ok(sepDeg < 0.35, `Expected Great Conjunction < 0.35°, got ${sepDeg.toFixed(3)}°`);
});

test('2024 Total Solar Eclipse corresponds to New Moon aligned with Sun', () => {
  const jd = dateToJD(new Date('2024-04-08T18:17:00Z'));
  const moon = getMoonPosition(jd);
  const sun = getSunPosition(jd);
  assert.ok(moon.illumination < 0.01, `Expected <1% illumination, got ${(moon.illumination * 100).toFixed(2)}%`);
  const dLon = Math.abs(((moon.eclipticLon - sun.eclipticLon + 540) % 360) - 180);
  assert.ok(dLon < 1.2, `Expected Sun-Moon ecliptic alignment < 1.2°, got ${dLon.toFixed(2)}°`);
});

test('Apollo 11 landing date shows Waxing Crescent Moon (~30-35% illuminated)', () => {
  const jd = dateToJD(new Date('1969-07-20T20:17:40Z'));
  const moon = getMoonPosition(jd);
  assert.equal(moon.waxing, true);
  assert.ok(moon.illumination > 0.25 && moon.illumination < 0.42, `Illumination was ${moon.illumination}`);
});

test('Halley’s Comet approaches inner solar system near 2061 perihelion', () => {
  const halley = bodyById('halley');
  const nearPeri = getHeliocentricState(halley, dateToJD(new Date('2061-07-28T17:00:00Z')));
  const nearAph = getHeliocentricState(halley, dateToJD(new Date('2024-01-01T00:00:00Z')));
  assert.ok(nearPeri.r < 1.2, `Expected Halley near perihelion in 2061, got ${nearPeri.r.toFixed(2)} AU`);
  assert.ok(nearAph.r > 30, `Expected Halley near aphelion in 2024, got ${nearAph.r.toFixed(2)} AU`);
});

test('Solar declination & Equation of Time match solstices, equinoxes, and extrema', () => {
  const june = getSunPosition(dateToJD(new Date('2026-06-21T12:00:00Z')));
  const dec = getSunPosition(dateToJD(new Date('2026-12-21T12:00:00Z')));
  const mar = getSunPosition(dateToJD(new Date('2026-03-20T15:00:00Z')));
  const feb = getSunPosition(dateToJD(new Date('2026-02-11T12:00:00Z')));
  const nov = getSunPosition(dateToJD(new Date('2026-11-03T12:00:00Z')));

  assert.ok(june.dec > 23.3 && june.dec < 23.5, `June solstice dec ${june.dec}`);
  assert.ok(dec.dec < -23.3 && dec.dec > -23.5, `Dec solstice dec ${dec.dec}`);
  assert.ok(Math.abs(mar.dec) < 0.5, `Equinox dec ${mar.dec}`);
  assert.ok(feb.eqOfTimeMin < -13 && feb.eqOfTimeMin > -15.5, `Feb EoT ${feb.eqOfTimeMin}`);
  assert.ok(nov.eqOfTimeMin > 15 && nov.eqOfTimeMin < 17.5, `Nov EoT ${nov.eqOfTimeMin}`);
});

test('Polaris altitude matches observer latitude in Northern Hemisphere', () => {
  const polaris = STAR_BY_ID.get('umi-alp');
  const jd = dateToJD(new Date('2026-06-01T00:00:00Z'));
  const greenwich = equatorialToHorizontal(polaris.ra, polaris.dec, jd, 51.4769, 0);
  assert.ok(Math.abs(greenwich.alt - 51.48) < 1.2, `Polaris alt at Greenwich ${greenwich.alt}`);
});

test('Hohmann Transfer Earth → Mars matches astrodynamics textbook values', () => {
  const tr = computeHohmannTransfer(bodyById('earth'), bodyById('mars'));
  assert.ok(Math.abs(tr.dv1KmS - 2.94) < 0.08, `dv1 ${tr.dv1KmS}`);
  assert.ok(Math.abs(tr.dv2KmS - 2.65) < 0.08, `dv2 ${tr.dv2KmS}`);
  assert.ok(Math.abs(tr.transferDays - 259) < 2, `transferDays ${tr.transferDays}`);
  assert.ok(Math.abs(tr.synodicDays - 780) < 3, `synodicDays ${tr.synodicDays}`);
});

test('Twilight calculator detects Arctic polar summer in Svalbard', () => {
  const tw = getTwilightTimes(new Date('2026-06-21T12:00:00Z'), 78.148, 16.043);
  assert.equal(tw.daylight.state, 'always-above');
  assert.equal(tw.daylight.durationHours, 24);
});

test('Constellation stick-figures and deep-sky catalogs have 100% referential integrity', () => {
  assert.ok(STARS.length >= 200, `Expected >=200 stars, got ${STARS.length}`);
  assert.ok(CONSTELLATIONS.length >= 30, `Expected >=30 constellations, got ${CONSTELLATIONS.length}`);
  assert.ok(DEEP_SKY_OBJECTS.length >= 40, `Expected >=40 deep-sky objects, got ${DEEP_SKY_OBJECTS.length}`);

  for (const con of CONSTELLATIONS) {
    for (const [a, b] of con.lines) {
      assert.ok(STAR_BY_ID.has(a), `Missing star ${a} in constellation ${con.name}`);
      assert.ok(STAR_BY_ID.has(b), `Missing star ${b} in constellation ${con.name}`);
    }
  }
});
