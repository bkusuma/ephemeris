/**
 * EPHEMERIS — Harmonices Mundi Web Audio Orbital Harmonics Synthesizer
 * Strictly opt-in (starts silent; AudioContext initialized only on explicit user interaction).
 * Uses warm glass-harp / Rhodes additive partials with soft low-pass filtering.
 */

class OrbitalAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.enabled = false;
    this.lastToneAt = 0;
  }

  _ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      this.ctx = new AudioCtx();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 1800;
      this.filter.Q.value = 0.7;

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.14;

      this.filter.connect(this.master);
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  async toggle(forceState = null) {
    const next = forceState === null ? !this.enabled : Boolean(forceState);
    if (next) {
      if (!this._ensureContext()) return false;
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      this.enabled = true;
      this.playChord([261.63, 329.63, 392.0, 587.33], 1.1);
    } else {
      this.enabled = false;
    }
    return this.enabled;
  }

  playTone(freq = 392, duration = 0.85, velocity = 0.55) {
    if (!this.enabled || !this.ctx || !this.filter) return;
    const now = this.ctx.currentTime;
    if (now - this.lastToneAt < 0.045) return;
    this.lastToneAt = now;

    // Fundamental + soft octave overtone for warm acoustic bell timbre
    const partials = [
      { mult: 1.0, amp: 0.72 * velocity, type: 'sine' },
      { mult: 2.0, amp: 0.22 * velocity, type: 'triangle' },
      { mult: 3.0, amp: 0.06 * velocity, type: 'sine' }
    ];

    partials.forEach(({ mult, amp, type }) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.filter);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    });
  }

  playChord(freqs, duration = 1.2) {
    if (!this.enabled) return;
    freqs.forEach((f, idx) => {
      setTimeout(() => {
        if (this.enabled) this.playTone(f, duration, 0.35 / Math.sqrt(freqs.length));
      }, idx * 75);
    });
  }
}

export const orbitalAudio = new OrbitalAudioEngine();
