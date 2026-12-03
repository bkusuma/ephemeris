/**
 * 28 Major Northern, Equatorial, Zodiacal & Southern Constellations
 * Every stick-figure segment references verified IDs in src/data/stars.js.
 */
export const CONSTELLATIONS = [
  {
    code: 'Ori', name: 'Orion', meaning: 'The Hunter', season: 'Winter',
    lines: [
      ['ori-lam', 'ori-alp'], ['ori-lam', 'ori-gam'], ['ori-alp', 'ori-gam'],
      ['ori-alp', 'ori-zet'], ['ori-gam', 'ori-del'], ['ori-del', 'ori-eps'],
      ['ori-eps', 'ori-zet'], ['ori-del', 'ori-bet'], ['ori-zet', 'ori-kap'],
      ['ori-bet', 'ori-kap'], ['ori-eps', 'ori-iot']
    ]
  },
  {
    code: 'UMa', name: 'Ursa Major', meaning: 'The Great Bear', season: 'Spring',
    lines: [
      ['uma-alp', 'uma-bet'], ['uma-bet', 'uma-gam'], ['uma-gam', 'uma-del'],
      ['uma-del', 'uma-alp'], ['uma-del', 'uma-eps'], ['uma-eps', 'uma-zet'],
      ['uma-zet', 'uma-eta'], ['uma-alp', 'uma-omi'], ['uma-omi', 'uma-iot'],
      ['uma-bet', 'uma-psi'], ['uma-psi', 'uma-mu'], ['uma-mu', 'uma-lam'],
      ['uma-psi', 'uma-nu'], ['uma-nu', 'uma-xi']
    ]
  },
  {
    code: 'UMi', name: 'Ursa Minor', meaning: 'The Little Bear', season: 'Circumpolar (N)',
    lines: [
      ['umi-alp', 'umi-del'], ['umi-del', 'umi-eps'], ['umi-eps', 'umi-zet'],
      ['umi-zet', 'umi-bet'], ['umi-bet', 'umi-gam'], ['umi-gam', 'umi-eta'],
      ['umi-eta', 'umi-zet']
    ]
  },
  {
    code: 'Cas', name: 'Cassiopeia', meaning: 'The Queen', season: 'Autumn',
    lines: [
      ['cas-bet', 'cas-alp'], ['cas-alp', 'cas-gam'], ['cas-gam', 'cas-del'],
      ['cas-del', 'cas-eps']
    ]
  },
  {
    code: 'Cyg', name: 'Cygnus', meaning: 'The Swan', season: 'Summer',
    lines: [
      ['cyg-alp', 'cyg-gam'], ['cyg-gam', 'cyg-bet'], ['cyg-gam', 'cyg-del'],
      ['cyg-del', 'cyg-iot'], ['cyg-iot', 'cyg-kap'], ['cyg-gam', 'cyg-eps'],
      ['cyg-eps', 'cyg-zet']
    ]
  },
  {
    code: 'Lyr', name: 'Lyra', meaning: 'The Harp', season: 'Summer',
    lines: [
      ['lyr-alp', 'lyr-eps'], ['lyr-alp', 'lyr-zet'], ['lyr-zet', 'lyr-del'],
      ['lyr-zet', 'lyr-bet'], ['lyr-bet', 'lyr-gam'], ['lyr-gam', 'lyr-del']
    ]
  },
  {
    code: 'Aql', name: 'Aquila', meaning: 'The Eagle', season: 'Summer',
    lines: [
      ['aql-gam', 'aql-alp'], ['aql-alp', 'aql-bet'], ['aql-alp', 'aql-del'],
      ['aql-del', 'aql-zet'], ['aql-del', 'aql-lam'], ['aql-bet', 'aql-the'],
      ['aql-del', 'aql-eta'], ['aql-eta', 'aql-the']
    ]
  },
  {
    code: 'Sco', name: 'Scorpius', meaning: 'The Scorpion', season: 'Summer',
    lines: [
      ['sco-bet', 'sco-del'], ['sco-del', 'sco-pi'], ['sco-del', 'sco-sig'],
      ['sco-sig', 'sco-alp'], ['sco-alp', 'sco-tau'], ['sco-tau', 'sco-eps'],
      ['sco-eps', 'sco-mu1'], ['sco-mu1', 'sco-zet'], ['sco-zet', 'sco-eta'],
      ['sco-eta', 'sco-the'], ['sco-the', 'sco-iot'], ['sco-iot', 'sco-kap'],
      ['sco-kap', 'sco-lam'], ['sco-lam', 'sco-ups']
    ]
  },
  {
    code: 'Sgr', name: 'Sagittarius', meaning: 'The Archer (Teapot)', season: 'Summer',
    lines: [
      ['sgr-gam', 'sgr-del'], ['sgr-del', 'sgr-eps'], ['sgr-eps', 'sgr-gam'],
      ['sgr-del', 'sgr-lam'], ['sgr-lam', 'sgr-phi'], ['sgr-phi', 'sgr-del'],
      ['sgr-phi', 'sgr-sig'], ['sgr-sig', 'sgr-tau'], ['sgr-tau', 'sgr-zet'],
      ['sgr-zet', 'sgr-phi'], ['sgr-eps', 'sgr-zet']
    ]
  },
  {
    code: 'Leo', name: 'Leo', meaning: 'The Lion', season: 'Spring',
    lines: [
      ['leo-eps', 'leo-mu'], ['leo-mu', 'leo-zet'], ['leo-zet', 'leo-gam'],
      ['leo-gam', 'leo-eta'], ['leo-eta', 'leo-alp'], ['leo-alp', 'leo-the'],
      ['leo-the', 'leo-bet'], ['leo-bet', 'leo-del'], ['leo-del', 'leo-gam'],
      ['leo-del', 'leo-the']
    ]
  },
  {
    code: 'Tau', name: 'Taurus', meaning: 'The Bull', season: 'Winter',
    lines: [
      ['tau-bet', 'tau-eps'], ['tau-eps', 'tau-del'], ['tau-del', 'tau-gam'],
      ['tau-gam', 'tau-the'], ['tau-the', 'tau-alp'], ['tau-alp', 'tau-zet'],
      ['tau-gam', 'tau-lam']
    ]
  },
  {
    code: 'Gem', name: 'Gemini', meaning: 'The Twins', season: 'Winter',
    lines: [
      ['gem-alp', 'gem-bet'], ['gem-alp', 'gem-eps'], ['gem-eps', 'gem-mu'],
      ['gem-mu', 'gem-eta'], ['gem-bet', 'gem-kap'], ['gem-bet', 'gem-del'],
      ['gem-del', 'gem-zet'], ['gem-zet', 'gem-gam'], ['gem-del', 'gem-xi']
    ]
  },
  {
    code: 'CMa', name: 'Canis Major', meaning: 'The Great Dog', season: 'Winter',
    lines: [
      ['cma-bet', 'cma-alp'], ['cma-alp', 'cma-omi2'], ['cma-omi2', 'cma-del'],
      ['cma-del', 'cma-eta'], ['cma-del', 'cma-eps'], ['cma-eps', 'cma-zet'],
      ['cma-bet', 'cma-zet']
    ]
  },
  {
    code: 'CMi', name: 'Canis Minor', meaning: 'The Little Dog', season: 'Winter',
    lines: [['cmi-alp', 'cmi-bet']]
  },
  {
    code: 'Boo', name: 'Boötes', meaning: 'The Herdsman', season: 'Spring',
    lines: [
      ['boo-eta', 'boo-alp'], ['boo-alp', 'boo-eps'], ['boo-eps', 'boo-del'],
      ['boo-del', 'boo-bet'], ['boo-bet', 'boo-gam'], ['boo-gam', 'boo-rho'],
      ['boo-rho', 'boo-alp']
    ]
  },
  {
    code: 'CrB', name: 'Corona Borealis', meaning: 'The Northern Crown', season: 'Summer',
    lines: [
      ['crb-the', 'crb-bet'], ['crb-bet', 'crb-alp'], ['crb-alp', 'crb-gam'],
      ['crb-gam', 'crb-del'], ['crb-del', 'crb-eps']
    ]
  },
  {
    code: 'Vir', name: 'Virgo', meaning: 'The Maiden', season: 'Spring',
    lines: [
      ['vir-bet', 'vir-eta'], ['vir-eta', 'vir-gam'], ['vir-gam', 'vir-del'],
      ['vir-del', 'vir-eps'], ['vir-gam', 'vir-alp'], ['vir-alp', 'vir-zet'],
      ['vir-zet', 'vir-del'], ['vir-zet', 'vir-mu']
    ]
  },
  {
    code: 'Peg', name: 'Pegasus', meaning: 'The Winged Horse', season: 'Autumn',
    lines: [
      ['peg-alp', 'peg-bet'], ['peg-bet', 'and-alp'], ['and-alp', 'peg-gam'],
      ['peg-gam', 'peg-alp'], ['peg-bet', 'peg-eta'], ['peg-alp', 'peg-zet'],
      ['peg-zet', 'peg-the'], ['peg-the', 'peg-eps']
    ]
  },
  {
    code: 'And', name: 'Andromeda', meaning: 'The Chained Princess', season: 'Autumn',
    lines: [
      ['and-alp', 'and-del'], ['and-del', 'and-bet'], ['and-bet', 'and-gam'],
      ['and-bet', 'and-mu']
    ]
  },
  {
    code: 'Per', name: 'Perseus', meaning: 'The Hero', season: 'Autumn',
    lines: [
      ['per-eta', 'per-gam'], ['per-gam', 'per-alp'], ['per-alp', 'per-del'],
      ['per-del', 'per-eps'], ['per-eps', 'per-zet'], ['per-alp', 'per-bet'],
      ['per-bet', 'per-rho']
    ]
  },
  {
    code: 'Aur', name: 'Auriga', meaning: 'The Charioteer', season: 'Winter',
    lines: [
      ['aur-alp', 'aur-bet'], ['aur-bet', 'aur-the'], ['aur-the', 'tau-bet'],
      ['tau-bet', 'aur-iot'], ['aur-iot', 'aur-eps'], ['aur-eps', 'aur-alp']
    ]
  },
  {
    code: 'Cru', name: 'Crux', meaning: 'The Southern Cross', season: 'Southern Autumn',
    lines: [['cru-gam', 'cru-alp'], ['cru-bet', 'cru-del']]
  },
  {
    code: 'Cen', name: 'Centaurus', meaning: 'The Centaur', season: 'Southern Autumn',
    lines: [
      ['cen-alp', 'cen-bet'], ['cen-bet', 'cen-eps'], ['cen-eps', 'cen-zet'],
      ['cen-zet', 'cen-eta'], ['cen-eta', 'cen-the'], ['cen-the', 'cen-iot'],
      ['cen-iot', 'cen-gam'], ['cen-gam', 'cen-del'], ['cen-gam', 'cen-eps']
    ]
  },
  {
    code: 'Car', name: 'Carina', meaning: 'The Keel', season: 'Southern Summer',
    lines: [
      ['car-alp', 'car-eps'], ['car-eps', 'car-iot'], ['car-iot', 'car-ups'],
      ['car-ups', 'car-bet'], ['car-bet', 'car-the']
    ]
  },
  {
    code: 'Dra', name: 'Draco', meaning: 'The Dragon', season: 'Circumpolar (N)',
    lines: [
      ['dra-gam', 'dra-bet'], ['dra-bet', 'dra-nu'], ['dra-nu', 'dra-xi'],
      ['dra-xi', 'dra-gam'], ['dra-xi', 'dra-del'], ['dra-del', 'dra-zet'],
      ['dra-zet', 'dra-eta'], ['dra-eta', 'dra-iot'], ['dra-iot', 'dra-alp'],
      ['dra-alp', 'dra-kap'], ['dra-kap', 'dra-lam']
    ]
  },
  {
    code: 'Cep', name: 'Cepheus', meaning: 'The King', season: 'Autumn',
    lines: [
      ['cep-gam', 'cep-bet'], ['cep-bet', 'cep-alp'], ['cep-alp', 'cep-zet'],
      ['cep-zet', 'cep-iot'], ['cep-iot', 'cep-gam'], ['cep-bet', 'cep-iot']
    ]
  },
  {
    code: 'Her', name: 'Hercules', meaning: 'The Hero', season: 'Summer',
    lines: [
      ['her-eta', 'her-pi'], ['her-pi', 'her-eps'], ['her-eps', 'her-zet'],
      ['her-zet', 'her-eta'], ['her-zet', 'her-bet'], ['her-eps', 'her-del'],
      ['her-del', 'her-alp']
    ]
  },
  {
    code: 'Oph', name: 'Ophiuchus', meaning: 'The Serpent Bearer', season: 'Summer',
    lines: [
      ['oph-alp', 'oph-bet'], ['oph-alp', 'oph-kap'], ['oph-kap', 'oph-del'],
      ['oph-del', 'oph-zet'], ['oph-zet', 'oph-eta'], ['oph-eta', 'oph-bet']
    ]
  },
  {
    code: 'Lib', name: 'Libra', meaning: 'The Scales', season: 'Spring',
    lines: [
      ['lib-alp', 'lib-bet'], ['lib-bet', 'lib-gam'], ['lib-gam', 'lib-alp'],
      ['lib-alp', 'lib-sig']
    ]
  },
  {
    code: 'Ari', name: 'Aries', meaning: 'The Ram', season: 'Autumn',
    lines: [['ari-gam', 'ari-bet'], ['ari-bet', 'ari-alp'], ['ari-alp', 'ari-41']]
  },
  {
    code: 'Aqr', name: 'Aquarius', meaning: 'The Water Bearer', season: 'Autumn',
    lines: [
      ['aqr-bet', 'aqr-alp'], ['aqr-alp', 'aqr-gam'], ['aqr-alp', 'aqr-lam'],
      ['aqr-lam', 'aqr-del']
    ]
  },
  {
    code: 'Cap', name: 'Capricornus', meaning: 'The Sea Goat', season: 'Autumn',
    lines: [
      ['cap-alp', 'cap-bet'], ['cap-bet', 'cap-psi'], ['cap-psi', 'cap-zet'],
      ['cap-zet', 'cap-gam'], ['cap-gam', 'cap-del'], ['cap-del', 'cap-bet']
    ]
  }
];

/**
 * Simplified Galactic Equator centerline points (RA hours, Dec deg) for rendering the subtle Milky Way veil.
 * Computed from IAU J2000 Galactic Plane (b = 0°, l = 0°..350° step 10°).
 */
export const MILKY_WAY_CENTERLINE = (() => {
  const DEG = Math.PI / 180;
  const raNGP = 192.85948 * DEG;
  const decNGP = 27.12825 * DEG;
  const lNCP = 122.93192 * DEG;
  const pts = [];
  for (let lDeg = 0; lDeg < 360; lDeg += 6) {
    const l = lDeg * DEG;
    const sinDec = Math.cos(decNGP) * Math.cos(l - lNCP);
    const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));
    const y = Math.sin(l - lNCP);
    const x = -Math.sin(decNGP) * Math.cos(l - lNCP);
    let ra = (Math.atan2(y, x) + raNGP) / DEG;
    ra = ((ra % 360) + 360) % 360;
    pts.push({ ra: ra / 15, dec: dec / DEG, l: lDeg });
  }
  return pts;
})();
