/**
 * J2000.0 Mean Orbital Elements & Centennial Rates (NASA/JPL Standish 1992 / 2006)
 * Valid with sub-arcminute precision across 1800–2050 AD and robust qualitative accuracy 1600–2400 AD.
 *
 * Units:
 *   a: Semi-major axis (AU), aDot (AU/century)
 *   e: Eccentricity, eDot (/century)
 *   I: Inclination to ecliptic (deg), IDot (deg/century)
 *   L: Mean longitude (deg), LDot (deg/century)
 *   wBar: Longitude of perihelion (deg), wBarDot (deg/century)
 *   O: Longitude of ascending node (deg), ODot (deg/century)
 */

export const SOLAR_BODIES = [
  {
    id: 'mercury',
    name: 'Mercury',
    symbol: '☿',
    category: 'Terrestrial Planet',
    order: 1,
    color: { vellum: '#7a6855', starlight: '#c4b199', red: '#c95c48' },
    radiusKm: 2439.7,
    massKg: 3.3011e23,
    periodDays: 87.9691,
    rotationHours: 1407.6,
    obliquityDeg: 0.034,
    moons: 0,
    albedo: 0.142,
    tempK: 440,
    absMag: -0.60,
    harmonicNote: 587.33, // D5
    summary: 'Innermost terrestrial world locked in a 3:2 spin–orbit resonance with the Sun, exhibiting the highest orbital eccentricity of the eight major planets.',
    elements: {
      a: 0.38709927, aDot: 0.00000037,
      e: 0.20563593, eDot: 0.00001906,
      I: 7.00497902, IDot: -0.00594749,
      L: 252.25032350, LDot: 149472.67411175,
      wBar: 77.45779628, wBarDot: 0.16047689,
      O: 48.33076593, ODot: -0.12534081
    }
  },
  {
    id: 'venus',
    name: 'Venus',
    symbol: '♀',
    category: 'Terrestrial Planet',
    order: 2,
    color: { vellum: '#b58034', starlight: '#e6c07b', red: '#d66853' },
    radiusKm: 6051.8,
    massKg: 4.8675e24,
    periodDays: 224.701,
    rotationHours: -5832.5,
    obliquityDeg: 177.36,
    moons: 0,
    albedo: 0.689,
    tempK: 737,
    absMag: -4.47,
    harmonicNote: 440.0, // A4
    summary: 'Shrouded in reflective sulfuric-acid clouds, Venus traces the most nearly circular planetary orbit (e = 0.0068) and rotates slowly in retrograde.',
    elements: {
      a: 0.72333566, aDot: 0.00000390,
      e: 0.00677672, eDot: -0.00004107,
      I: 3.39467605, IDot: -0.00078890,
      L: 181.97909950, LDot: 58517.81538729,
      wBar: 131.60246718, wBarDot: 0.00268329,
      O: 76.67984255, ODot: -0.27769418
    }
  },
  {
    id: 'earth',
    name: 'Earth',
    symbol: '⊕',
    category: 'Terrestrial Planet',
    order: 3,
    color: { vellum: '#2b5d82', starlight: '#64a6d8', red: '#de7862' },
    radiusKm: 6371.0,
    massKg: 5.9722e24,
    periodDays: 365.25636,
    rotationHours: 23.9345,
    obliquityDeg: 23.4393,
    moons: 1,
    albedo: 0.306,
    tempK: 288,
    absMag: -3.86,
    harmonicNote: 392.0, // G4
    summary: 'Our reference frame for the astronomical unit (1 AU = 149,597,870.7 km). Its 23.44° axial tilt governs the seasons and the figure-8 solar analemma.',
    elements: {
      a: 1.00000261, aDot: 0.00000562,
      e: 0.01671123, eDot: -0.00004392,
      I: -0.00001531, IDot: -0.01294668,
      L: 100.46457166, LDot: 35999.37244981,
      wBar: 102.93768193, wBarDot: 0.32327364,
      O: 0.0, ODot: 0.0
    }
  },
  {
    id: 'mars',
    name: 'Mars',
    symbol: '♂',
    category: 'Terrestrial Planet',
    order: 4,
    color: { vellum: '#b2442c', starlight: '#e07253', red: '#e85d47' },
    radiusKm: 3389.5,
    massKg: 6.4171e23,
    periodDays: 686.980,
    rotationHours: 24.6229,
    obliquityDeg: 25.19,
    moons: 2,
    albedo: 0.170,
    tempK: 210,
    absMag: -1.52,
    harmonicNote: 329.63, // E4
    summary: 'Tycho Brahe’s meticulous observations of Mars’s eccentric orbit led Johannes Kepler to abandon circular epicycles and discover elliptical planetary motion in 1609.',
    elements: {
      a: 1.52371034, aDot: 0.00001847,
      e: 0.09339410, eDot: 0.00007882,
      I: 1.84969142, IDot: -0.00813131,
      L: -4.55343205, LDot: 19140.30268499,
      wBar: -23.94362959, wBarDot: 0.44441088,
      O: 49.55953891, ODot: -0.29257343
    }
  },
  {
    id: 'ceres',
    name: '1 Ceres',
    symbol: '⚳',
    category: 'Dwarf Planet (Main Belt)',
    order: 4.5,
    minor: true,
    color: { vellum: '#6f7368', starlight: '#9ea498', red: '#9e4739' },
    radiusKm: 469.7,
    massKg: 9.3835e20,
    periodDays: 1681.63,
    rotationHours: 9.074,
    obliquityDeg: 4.0,
    moons: 0,
    albedo: 0.090,
    tempK: 168,
    absMag: 3.34,
    harmonicNote: 293.66, // D4
    summary: 'Discovered by Giuseppe Piazzi on January 1, 1801 and recovered via Carl Friedrich Gauss’s method of least-squares orbit determination.',
    elements: {
      a: 2.7675, aDot: 0.0,
      e: 0.0758, eDot: 0.0,
      I: 10.593, IDot: 0.0,
      L: 169.0, LDot: 7820.0,
      wBar: 153.9, wBarDot: 0.0,
      O: 80.305, ODot: 0.0
    }
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    symbol: '♃',
    category: 'Gas Giant',
    order: 5,
    color: { vellum: '#9f6c3d', starlight: '#d8a671', red: '#cf6b4a' },
    radiusKm: 69911,
    massKg: 1.8982e27,
    periodDays: 4332.589,
    rotationHours: 9.925,
    obliquityDeg: 3.13,
    moons: 95,
    albedo: 0.538,
    tempK: 165,
    absMag: -9.40,
    harmonicNote: 261.63, // C4
    summary: 'Contains more than twice the mass of all other planets combined. Its gravitational shepherd resonances sculpt the asteroid belt and stabilize Trojan swarms at L4 and L5.',
    elements: {
      a: 5.20288700, aDot: -0.00011607,
      e: 0.04838624, eDot: -0.00013253,
      I: 1.30439695, IDot: -0.00183714,
      L: 34.39644051, LDot: 3034.74612775,
      wBar: 14.72847983, wBarDot: 0.21252668,
      O: 100.47390909, ODot: 0.20469106
    },
    extraTerms: { b: -0.00012452, c: 0.06064060, s: -0.35635438, f: 38.35125000 }
  },
  {
    id: 'saturn',
    name: 'Saturn',
    symbol: '♄',
    category: 'Gas Giant',
    order: 6,
    hasRings: true,
    color: { vellum: '#a88c52', starlight: '#dfca92', red: '#bf6b4b' },
    radiusKm: 58232,
    massKg: 5.6834e26,
    periodDays: 10759.22,
    rotationHours: 10.656,
    obliquityDeg: 26.73,
    moons: 146,
    albedo: 0.499,
    tempK: 134,
    absMag: -8.88,
    harmonicNote: 220.0, // A3
    summary: 'Encircled by an expansive icy ring system spanning 282,000 km yet averaging mere tens of meters thick. Conjuncts with Jupiter roughly every 19.86 years.',
    elements: {
      a: 9.53667594, aDot: -0.00125060,
      e: 0.05386179, eDot: -0.00050991,
      I: 2.48599187, IDot: 0.00193609,
      L: 49.95424423, LDot: 1222.49362201,
      wBar: 92.59887831, wBarDot: -0.41897216,
      O: 113.66242448, ODot: -0.28867794
    },
    extraTerms: { b: 0.00025899, c: -0.13434469, s: 0.87320147, f: 38.35125000 }
  },
  {
    id: 'uranus',
    name: 'Uranus',
    symbol: '⛢',
    category: 'Ice Giant',
    order: 7,
    color: { vellum: '#4c7f82', starlight: '#86c5c9', red: '#aa5244' },
    radiusKm: 25362,
    massKg: 8.6810e25,
    periodDays: 30688.5,
    rotationHours: -17.24,
    obliquityDeg: 97.77,
    moons: 28,
    albedo: 0.488,
    tempK: 76,
    absMag: -7.19,
    harmonicNote: 196.0, // G3
    summary: 'The first planet discovered with a telescope (William Herschel, 1781). Tilted 97.8° onto its side, each pole endures 42 continuous Earth years of sunlight.',
    elements: {
      a: 19.18916464, aDot: -0.00196176,
      e: 0.04725744, eDot: -0.00004397,
      I: 0.77263783, IDot: -0.00242939,
      L: 313.23810451, LDot: 428.48202785,
      wBar: 170.95427630, wBarDot: 0.40805281,
      O: 74.01692503, ODot: 0.04240589
    },
    extraTerms: { b: 0.00058331, c: -0.97731848, s: 0.17689245, f: 7.67025000 }
  },
  {
    id: 'neptune',
    name: 'Neptune',
    symbol: '♆',
    category: 'Ice Giant',
    order: 8,
    color: { vellum: '#2d4b7c', starlight: '#5b87d6', red: '#9e473a' },
    radiusKm: 24622,
    massKg: 1.0241e26,
    periodDays: 60195,
    rotationHours: 16.11,
    obliquityDeg: 28.32,
    moons: 16,
    albedo: 0.442,
    tempK: 72,
    absMag: -6.87,
    harmonicNote: 164.81, // E3
    summary: 'Predicted purely from gravitational perturbations of Uranus by Urbain Le Verrier and John Couch Adams before Johann Galle observed it in 1846.',
    elements: {
      a: 30.06992276, aDot: 0.00026291,
      e: 0.00859048, eDot: 0.00005105,
      I: 1.77004347, IDot: 0.00035372,
      L: -55.12002969, LDot: 218.45945325,
      wBar: 44.96476227, wBarDot: -0.32241464,
      O: 131.78422574, ODot: -0.00508664
    },
    extraTerms: { b: -0.00041348, c: 0.68346318, s: -0.10162547, f: 7.67025000 }
  },
  {
    id: 'pluto',
    name: '134340 Pluto',
    symbol: '♇',
    category: 'Dwarf Planet (Kuiper Belt)',
    order: 9,
    minor: true,
    color: { vellum: '#7a5d52', starlight: '#b8968a', red: '#8f3f35' },
    radiusKm: 1188.3,
    massKg: 1.303e22,
    periodDays: 90560,
    rotationHours: -153.29,
    obliquityDeg: 122.53,
    moons: 5,
    albedo: 0.52,
    tempK: 44,
    absMag: -0.7,
    harmonicNote: 146.83, // D3
    summary: 'Locked in a 2:3 mean-motion resonance with Neptune, Pluto’s inclined, eccentric path occasionally carries it closer to the Sun than Neptune.',
    elements: {
      a: 39.48211675, aDot: -0.00031596,
      e: 0.24882730, eDot: 0.00005170,
      I: 17.14001206, IDot: 0.00004818,
      L: 238.92903833, LDot: 145.20780515,
      wBar: 224.06891629, wBarDot: -0.04062942,
      O: 110.30393684, ODot: -0.01183482
    }
  },
  {
    id: 'halley',
    name: '1P/Halley',
    symbol: '☄',
    category: 'Periodic Comet',
    order: 10,
    minor: true,
    comet: true,
    color: { vellum: '#3d6e78', starlight: '#7fd4e6', red: '#c45b4a' },
    radiusKm: 5.5,
    massKg: 2.2e14,
    periodDays: 27510,
    rotationHours: 52.8,
    obliquityDeg: 0,
    moons: 0,
    albedo: 0.04,
    tempK: 170,
    absMag: 5.5,
    harmonicNote: 659.25, // E5
    summary: 'Edmond Halley’s 1705 prediction of this retrograde comet’s 1758 return was the first triumphant proof of Newtonian universal gravitation beyond the planets. Next perihelion: July 28, 2061.',
    elements: {
      // Epoch J2000 reference calibrated to 1986-02-09.45 & 2061-07-28.7 perihelia (retrograde I=162.26°)
      a: 17.834144, aDot: 0.0,
      e: 0.9671429, eDot: 0.0,
      I: 162.26269, IDot: 0.0,
      // Mean anomaly at J2000 (13.89 yrs after 1986-02-09.45 with P=75.32 yr => M0 ≈ 66.39°)
      // Using standard wBar = O + w => 58.42 + 111.33 = 169.75; L = wBar + M0 ≈ 236.14°
      L: 236.14, LDot: 477.96,
      wBar: 169.75, wBarDot: 0.0,
      O: 58.424, ODot: 0.0
    }
  }
];

export const HISTORICAL_EPOCHS = [
  {
    id: 'now',
    label: 'Present Moment (Live UTC)',
    iso: null,
    note: 'Real-time planetary configuration computed for your system clock.'
  },
  {
    id: 'apollo11',
    label: 'Apollo 11 Lunar Landing',
    iso: '1969-07-20T20:17:40Z',
    note: 'Eagle touches down in Mare Tranquillitatis; waxing crescent Moon at 31% illumination.'
  },
  {
    id: 'voyager2',
    label: 'Voyager 2 Grand Tour Launch',
    iso: '1977-08-20T14:29:00Z',
    note: 'Rare 176-year alignment of Jupiter, Saturn, Uranus, and Neptune enabling sequential gravity assists.'
  },
  {
    id: 'conjunction2020',
    label: 'Great Conjunction of 2020',
    iso: '2020-12-21T18:22:00Z',
    note: 'Jupiter and Saturn separated by only 6.1 arcminutes — closest visible pairing since 1623.'
  },
  {
    id: 'eclipse2024',
    label: 'Great North American Eclipse',
    iso: '2024-04-08T18:17:00Z',
    note: 'New Moon exact solar alignment; total eclipse sweeps from Mazatlán across North America.'
  },
  {
    id: 'mars2035',
    label: 'Mars Perihelic Opposition',
    iso: '2035-09-15T12:00:00Z',
    note: 'Mars passes within 0.380 AU (56.9 million km) of Earth — brightest apparition of the 2030s.'
  },
  {
    id: 'halley2061',
    label: 'Halley’s Comet Perihelion',
    iso: '2061-07-28T17:00:00Z',
    note: '1P/Halley sweeps inside Venus’s orbit at 0.59 AU on the Sun-facing side of Earth for prime northern viewing.'
  },
  {
    id: 'venus2117',
    label: 'Next Transit of Venus',
    iso: '2117-12-11T02:48:00Z',
    note: 'Venus crosses the solar disc in silhouette — the first transit since June 2012.'
  }
];
