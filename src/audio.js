/**
 * Procedural Web Audio Synthesizer for B50 HD-2D Octopath Valley
 * - Gentle waterfall brook white-noise ambience
 * - Crisp stone footsteps, dialogue blips
 * - Octopath-style rising BOOST harmonic chime, BREAK glass shatter, skill impacts, comic water splash
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.waterfallGain = null;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this._startWaterfallAmbience();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  _startWaterfallAmbience() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      data[i] = last * 2.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.6;

    const gain = ctx.createGain();
    gain.gain.value = 0.055;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    this.waterfallGain = gain;
  }

  playStep() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140 + Math.random() * 45, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.045);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  playBoost(level = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const freq = notes[Math.min(level - 1, notes.length - 1)];
    [1, 1.5, 2].forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * mult, t + idx * 0.035);
      g.gain.setValueAtTime(0.11 / (idx + 1), t + idx * 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34 + idx * 0.04);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + idx * 0.035);
      osc.stop(t + 0.42);
    });
  }

  playSkill(kind = 'normal') {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (kind === 'ult') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.14);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.45);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    } else if (kind === 'heal') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523, t);
      osc.frequency.setValueAtTime(659, t + 0.08);
      osc.frequency.setValueAtTime(784, t + 0.16);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(120, t + 0.14);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    }
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  playBreak() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Crisp crystalline glass shatter + deep bass punch (Octopath BREAK!)
    const bass = ctx.createOscillator();
    const bg = ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(160, t);
    bass.frequency.exponentialRampToValueAtTime(38, t + 0.38);
    bg.gain.setValueAtTime(0.28, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    bass.connect(bg).connect(ctx.destination);
    bass.start(t);
    bass.stop(t + 0.44);

    [1174, 1568, 2093, 2637, 3136].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + i * 0.025);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.25 + i * 0.03);
      g.gain.setValueAtTime(0.1, t + i * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32 + i * 0.03);
      o.connect(g).connect(ctx.destination);
      o.start(t + i * 0.025);
      o.stop(t + 0.38);
    });
  }

  playSplash() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.18));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1400, t);
    flt.frequency.exponentialRampToValueAtTime(360, t + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    src.connect(flt).connect(g).connect(ctx.destination);
    src.start(t);
  }
}
