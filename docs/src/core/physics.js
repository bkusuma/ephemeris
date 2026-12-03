/**
 * EPHEMERIS — Symplectic Velocity-Verlet N-Body Gravitational Mechanics Engine
 * Conserves total mechanical energy (K + U) and angular momentum (Lz) over long integrations.
 */

export const GRAVITY_PRESETS = [
  {
    id: 'figure8',
    name: 'Three-Body Figure-8',
    subtitle: 'Chenciner–Montgomery Choreography (2000)',
    description: 'Three equal masses chasing each other endlessly along a single lemniscate — a remarkable stable periodic solution to the classical three-body problem.',
    G: 1.0,
    softening: 0.008,
    dt: 0.003,
    scale: 155,
    bodies: [
      { name: 'Alpha', mass: 1.0, x: -0.97000436, y: 0.24308753, vx: 0.4662036850, vy: 0.4323657300, radius: 7.5, colorKey: 'brass' },
      { name: 'Beta',  mass: 1.0, x:  0.97000436, y: -0.24308753, vx: 0.4662036850, vy: 0.4323657300, radius: 7.5, colorKey: 'prussian' },
      { name: 'Gamma', mass: 1.0, x:  0.0,        y:  0.0,        vx: -0.9324073700, vy: -0.8647314600, radius: 7.5, colorKey: 'vermilion' }
    ]
  },
  {
    id: 'lagrange',
    name: 'Lagrange L4 / L5 Trojans',
    subtitle: 'Restricted Three-Body Equilateral Equilibrium',
    description: 'Trojan planetoids librating gently around the stable L4 (+60°) and L5 (−60°) gravitational balance points shared with a giant planet.',
    G: 1.0,
    softening: 0.015,
    dt: 0.004,
    scale: 130,
    bodies: (() => {
      const M = 10.0;
      const mP = 0.08;
      const r = 1.65;
      const vCirc = Math.sqrt((M + mP) / r);
      const bodies = [
        { name: 'Primary Star', mass: M, x: -r * mP / (M + mP), y: 0, vx: 0, vy: -vCirc * mP / (M + mP), radius: 13, colorKey: 'sun' },
        { name: 'Gas Giant', mass: mP, x: r * M / (M + mP), y: 0, vx: 0, vy: vCirc * M / (M + mP), radius: 7.5, colorKey: 'brass' }
      ];
      // L4 (+60 deg) and L5 (-60 deg) Trojan clusters with slight tadpole libration perturbations
      const angles = [58, 62, 60, -58, -62, -60];
      angles.forEach((deg, idx) => {
        const rad = deg * Math.PI / 180;
        const dr = (idx % 3 - 1) * 0.025;
        const rr = r + dr;
        const vv = Math.sqrt(M / rr);
        bodies.push({
          name: deg > 0 ? `L4 Trojan ${idx + 1}` : `L5 Trojan ${idx - 2}`,
          mass: 0.0001,
          x: rr * Math.cos(rad),
          y: rr * Math.sin(rad),
          vx: -vv * Math.sin(rad),
          vy: vv * Math.cos(rad),
          radius: 3.4,
          colorKey: deg > 0 ? 'prussian' : 'vermilion'
        });
      });
      return bodies;
    })()
  },
  {
    id: 'binary',
    name: 'Circumbinary System',
    subtitle: 'P-Type Exoplanet Orbiting Twin Stars',
    description: 'Two stars orbiting their shared barycenter while inner and outer planets trace perturbed Keplerian paths around the binary pair.',
    G: 1.0,
    softening: 0.02,
    dt: 0.0035,
    scale: 105,
    bodies: [
      { name: 'Star A', mass: 4.2, x: -0.42, y: 0, vx: 0, vy: -1.42, radius: 10, colorKey: 'sun' },
      { name: 'Star B', mass: 3.0, x:  0.588, y: 0, vx: 0, vy:  1.988, radius: 8.5, colorKey: 'vermilion' },
      { name: 'Tatooine I', mass: 0.015, x: 2.15, y: 0, vx: 0, vy: 1.82, radius: 5, colorKey: 'prussian' },
      { name: 'Tatooine II', mass: 0.025, x: -2.95, y: 0, vx: 0, vy: -1.55, radius: 5.5, colorKey: 'sage' }
    ]
  },
  {
    id: 'slingshot',
    name: 'Voyager Gravity Assist',
    subtitle: 'Oberth-Free Planetary Slingshot Encounter',
    description: 'A probe swings behind a moving giant planet, stealing an infinitesimal fraction of the planet’s orbital momentum to accelerate toward escape velocity.',
    G: 1.0,
    softening: 0.018,
    dt: 0.003,
    scale: 112,
    bodies: [
      { name: 'Sun', mass: 12.0, x: 0, y: 0, vx: 0, vy: 0, radius: 13, colorKey: 'sun' },
      { name: 'Jupiter Analog', mass: 0.42, x: 1.78, y: -0.95, vx: 1.15, vy: 2.16, radius: 8.5, colorKey: 'brass' },
      { name: 'Voyager Probe', mass: 0.00005, x: -0.85, y: -0.78, vx: 2.86, vy: 1.48, radius: 4, colorKey: 'vermilion' },
      { name: 'Inner World', mass: 0.01, x: 0.85, y: 0.0, vx: 0, vy: 3.76, radius: 4.8, colorKey: 'prussian' }
    ]
  },
  {
    id: 'resonant',
    name: 'Laplace 1:2:4 Resonance',
    subtitle: 'Galilean Moon Mean-Motion Lock',
    description: 'Three moons orbiting in exact 1:2:4 period ratios (analogous to Io, Europa, and Ganymede), maintaining regular triple conjunction geometry.',
    G: 1.0,
    softening: 0.012,
    dt: 0.0025,
    scale: 125,
    bodies: (() => {
      const M = 14.0;
      const r1 = 0.72;
      const r2 = r1 * Math.cbrt(4);  // Period ratio 2
      const r3 = r1 * Math.cbrt(16); // Period ratio 4
      return [
        { name: 'Jovian Primary', mass: M, x: 0, y: 0, vx: 0, vy: 0, radius: 12.5, colorKey: 'brass' },
        { name: 'Io (1×)', mass: 0.012, x: r1, y: 0, vx: 0, vy: Math.sqrt(M / r1), radius: 4.5, colorKey: 'vermilion' },
        { name: 'Europa (2×)', mass: 0.008, x: -r2, y: 0, vx: 0, vy: -Math.sqrt(M / r2), radius: 4.3, colorKey: 'prussian' },
        { name: 'Ganymede (4×)', mass: 0.018, x: 0, y: r3, vx: -Math.sqrt(M / r3), vy: 0, radius: 5.5, colorKey: 'sage' }
      ];
    })()
  },
  {
    id: 'solar-mini',
    name: 'Eccentric Comet Perturbation',
    subtitle: 'Keplerian Inner Worlds & Grazing Comet',
    description: 'Four concentric worlds crossed by a highly eccentric comet sweeping rapidly through perihelion in accordance with Kepler’s Second Law.',
    G: 1.0,
    softening: 0.016,
    dt: 0.003,
    scale: 108,
    bodies: [
      { name: 'Sol', mass: 12.0, x: 0, y: 0, vx: 0, vy: 0, radius: 12, colorKey: 'sun' },
      { name: 'Inner Planet', mass: 0.008, x: 0.72, y: 0, vx: 0, vy: Math.sqrt(12 / 0.72), radius: 4.2, colorKey: 'brass' },
      { name: 'Mid Planet', mass: 0.018, x: 0, y: 1.25, vx: -Math.sqrt(12 / 1.25), vy: 0, radius: 5.2, colorKey: 'prussian' },
      { name: 'Outer Giant', mass: 0.14, x: -2.05, y: 0, vx: 0, vy: -Math.sqrt(12 / 2.05), radius: 7.6, colorKey: 'sage' },
      { name: 'Sungrazer Comet', mass: 0.0001, x: 2.35, y: 0.35, vx: -0.65, vy: 1.22, radius: 3.8, colorKey: 'vermilion' }
    ]
  }
];

export class NBodyEngine {
  constructor(preset = GRAVITY_PRESETS[0]) {
    this.G = 1.0;
    this.softening = 0.012;
    this.dt = 0.003;
    this.maxTrail = 280;
    this.mergeOnCollision = false;
    this.bodies = [];
    this.time = 0;
    this.initialEnergy = 0;
    this.loadPreset(preset);
  }

  loadPreset(preset) {
    this.presetId = preset.id;
    this.G = preset.G ?? 1.0;
    this.softening = preset.softening ?? 0.012;
    this.dt = preset.dt ?? 0.003;
    this.time = 0;
    this.bodies = preset.bodies.map((b, i) => ({
      id: `b-${i}-${Date.now()}`,
      name: b.name,
      mass: b.mass,
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      ax: 0,
      ay: 0,
      radius: b.radius ?? Math.max(3.5, Math.min(13, 3.5 + Math.cbrt(b.mass) * 3)),
      colorKey: b.colorKey ?? 'prussian',
      trail: [{ x: b.x, y: b.y }]
    }));
    this._computeAccelerations();
    this.initialEnergy = this.computeDiagnostics().totalEnergy;
  }

  addBody({ name = 'Satellite', mass = 0.02, x, y, vx, vy, colorKey = 'vermilion' }) {
    const radius = Math.max(3.6, Math.min(12, 3.4 + Math.cbrt(Math.max(0.001, mass)) * 2.9));
    this.bodies.push({
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      mass,
      x, y, vx, vy,
      ax: 0, ay: 0,
      radius,
      colorKey,
      trail: [{ x, y }]
    });
    this._computeAccelerations();
    this.initialEnergy = this.computeDiagnostics().totalEnergy;
  }

  clearTrails() {
    for (const b of this.bodies) {
      b.trail = [{ x: b.x, y: b.y }];
    }
  }

  _computeAccelerations() {
    const n = this.bodies.length;
    const G = this.G;
    const eps2 = this.softening * this.softening;
    for (let i = 0; i < n; i++) {
      this.bodies[i].ax = 0;
      this.bodies[i].ay = 0;
    }
    for (let i = 0; i < n; i++) {
      const bi = this.bodies[i];
      for (let j = i + 1; j < n; j++) {
        const bj = this.bodies[j];
        const dx = bj.x - bi.x;
        const dy = bj.y - bi.y;
        const dist2 = dx * dx + dy * dy + eps2;
        const invDist3 = 1 / (dist2 * Math.sqrt(dist2));
        const f = G * invDist3;
        bi.ax += f * bj.mass * dx;
        bi.ay += f * bj.mass * dy;
        bj.ax -= f * bi.mass * dx;
        bj.ay -= f * bi.mass * dy;
      }
    }
  }

  /** Advance simulation by `substeps` symplectic Velocity-Verlet steps */
  step(substeps = 4, recordTrail = true) {
    const dt = this.dt;
    const halfDt = 0.5 * dt;
    const bodies = this.bodies;

    for (let s = 0; s < substeps; s++) {
      // 1. Half-kick velocities & drift positions
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        b.vx += b.ax * halfDt;
        b.vy += b.ay * halfDt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      // 2. Recompute accelerations at new positions
      this._computeAccelerations();
      // 3. Second half-kick velocities
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        b.vx += b.ax * halfDt;
        b.vy += b.ay * halfDt;
      }
      this.time += dt;

      if (this.mergeOnCollision) {
        this._handleMergers();
      }
    }

    if (recordTrail) {
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        const last = b.trail[b.trail.length - 1];
        if (!last || Math.hypot(b.x - last.x, b.y - last.y) > 0.015) {
          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > this.maxTrail) b.trail.shift();
        }
      }
    }
  }

  _handleMergers() {
    for (let i = 0; i < this.bodies.length; i++) {
      for (let j = i + 1; j < this.bodies.length; j++) {
        const a = this.bodies[i];
        const b = this.bodies[j];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const mergeDist = (a.radius + b.radius) * 0.008;
        if (dist < mergeDist) {
          const totalM = a.mass + b.mass;
          a.x = (a.x * a.mass + b.x * b.mass) / totalM;
          a.y = (a.y * a.mass + b.y * b.mass) / totalM;
          a.vx = (a.vx * a.mass + b.vx * b.mass) / totalM;
          a.vy = (a.vy * a.mass + b.vy * b.mass) / totalM;
          a.mass = totalM;
          a.radius = Math.min(16, Math.cbrt(a.radius ** 3 + b.radius ** 3));
          this.bodies.splice(j, 1);
          this._computeAccelerations();
          return;
        }
      }
    }
  }

  /** Compute center of mass, kinetic/potential/total energy & total angular momentum */
  computeDiagnostics() {
    const n = this.bodies.length;
    const eps2 = this.softening * this.softening;
    let totalMass = 0, comX = 0, comY = 0;
    let K = 0, U = 0, Lz = 0;

    for (let i = 0; i < n; i++) {
      const b = this.bodies[i];
      totalMass += b.mass;
      comX += b.mass * b.x;
      comY += b.mass * b.y;
      K += 0.5 * b.mass * (b.vx * b.vx + b.vy * b.vy);
      Lz += b.mass * (b.x * b.vy - b.y * b.vx);
      for (let j = i + 1; j < n; j++) {
        const bj = this.bodies[j];
        const r = Math.sqrt((bj.x - b.x) ** 2 + (bj.y - b.y) ** 2 + eps2);
        U -= (this.G * b.mass * bj.mass) / r;
      }
    }
    if (totalMass > 0) {
      comX /= totalMass;
      comY /= totalMass;
    }
    const totalEnergy = K + U;
    const energyDrift = Math.abs(this.initialEnergy) > 1e-8
      ? Math.abs((totalEnergy - this.initialEnergy) / this.initialEnergy)
      : 0;

    return { totalMass, comX, comY, kineticEnergy: K, potentialEnergy: U, totalEnergy, energyDrift, angularMomentum: Lz };
  }

  /** Predict future test-particle trajectory under current massive bodies for interactive slingshot preview */
  predictTrajectory(x, y, vx, vy, steps = 95) {
    const pts = [{ x, y }];
    let px = x, py = y, pvx = vx, pvy = vy;
    const dt = this.dt * 3.5;
    const eps2 = this.softening * this.softening;
    const G = this.G;

    for (let s = 0; s < steps; s++) {
      let ax = 0, ay = 0;
      for (const b of this.bodies) {
        const dx = b.x - px;
        const dy = b.y - py;
        const d2 = dx * dx + dy * dy + eps2;
        const inv = G * b.mass / (d2 * Math.sqrt(d2));
        ax += dx * inv;
        ay += dy * inv;
      }
      pvx += ax * dt;
      pvy += ay * dt;
      px += pvx * dt;
      py += pvy * dt;
      pts.push({ x: px, y: py });
    }
    return pts;
  }

  /** Sample gravitational potential field on a coarse grid for contour overlay */
  samplePotentialField(minX, maxX, minY, maxY, cols = 38, rows = 26) {
    const grid = new Float32Array(cols * rows);
    const eps2 = Math.max(0.06, this.softening * 6) ** 2;
    let minV = Infinity, maxV = -Infinity;

    for (let r = 0; r < rows; r++) {
      const y = minY + (r / (rows - 1)) * (maxY - minY);
      for (let c = 0; c < cols; c++) {
        const x = minX + (c / (cols - 1)) * (maxX - minX);
        let phi = 0;
        for (const b of this.bodies) {
          phi -= (this.G * b.mass) / Math.sqrt((x - b.x) ** 2 + (y - b.y) ** 2 + eps2);
        }
        grid[r * cols + c] = phi;
        if (phi < minV) minV = phi;
        if (phi > maxV) maxV = phi;
      }
    }
    return { grid, cols, rows, minV, maxV };
  }
}
