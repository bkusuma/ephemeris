import test from 'node:test';
import assert from 'node:assert/strict';
import { NBodyEngine, GRAVITY_PRESETS } from '../docs/src/core/physics.js';

test('Symplectic Velocity-Verlet conserves energy and angular momentum in Three-Body Figure-8', () => {
  const fig8 = GRAVITY_PRESETS.find(p => p.id === 'figure8');
  const engine = new NBodyEngine(fig8);
  const d0 = engine.computeDiagnostics();

  // Integrate 2000 substeps (a full Figure-8 orbital period is ~6.3259)
  for (let i = 0; i < 500; i++) {
    engine.step(4, false);
  }
  const d1 = engine.computeDiagnostics();

  assert.ok(d1.energyDrift < 1e-3, `Energy drift too large: ${d1.energyDrift}`);
  assert.ok(Math.abs(d1.angularMomentum - d0.angularMomentum) < 1e-6, 'Angular momentum should be conserved');
  assert.ok(Math.hypot(d1.comX - d0.comX, d1.comY - d0.comY) < 1e-5, 'Center of mass should remain fixed');
});

test('All 6 N-body presets initialize cleanly and remain numerically finite', () => {
  for (const preset of GRAVITY_PRESETS) {
    const engine = new NBodyEngine(preset);
    for (let i = 0; i < 60; i++) {
      engine.step(4, true);
    }
    const diag = engine.computeDiagnostics();
    assert.ok(Number.isFinite(diag.totalEnergy), `Preset ${preset.id} produced non-finite energy`);
    assert.ok(engine.bodies.every(b => Number.isFinite(b.x) && Number.isFinite(b.y)), `Preset ${preset.id} diverged`);
  }
});

test('Trajectory predictor and potential field sampler return valid finite structures', () => {
  const engine = new NBodyEngine(GRAVITY_PRESETS[1]);
  const pts = engine.predictTrajectory(1.2, 0.5, -0.4, 2.1, 40);
  assert.equal(pts.length, 41);
  assert.ok(pts.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));

  const field = engine.samplePotentialField(-2, 2, -2, 2, 16, 12);
  assert.equal(field.grid.length, 16 * 12);
  assert.ok(field.minV < field.maxV && field.maxV < 0);
});
