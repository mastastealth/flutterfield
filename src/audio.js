// ---------------------------------------------------------------------------
// Flutterfield — tiny synthesised sound effects (no audio files needed)
// ---------------------------------------------------------------------------
class SoundKit {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    } catch (err) { this.ctx = null; }
  }

  setEnabled(on) { this.enabled = Boolean(on); }

  tone(freq, dur = 0.18, opts = {}) {
    if (!this.enabled || !this.ctx) return;
    const {
      type = 'sine', delay = 0, gain = 0.22, slide = 0, attack = 0.008, curve = 'exp',
    } = opts;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    if (curve === 'lin') g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    else g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise(dur = 0.25, opts = {}) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const { gain = 0.16, freq = 1200, q = 0.8, delay = 0, sweep = 0, type = 'bandpass' } = opts;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), t0 + dur);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  // ---- vocabulary -------------------------------------------------------
  click() { this.tone(540, 0.07, { type: 'triangle', gain: 0.1, slide: 80 }); }
  open() { this.tone(440, 0.1, { type: 'sine', gain: 0.12 }); this.tone(660, 0.14, { type: 'sine', gain: 0.1, delay: 0.05 }); }
  close() { this.tone(500, 0.1, { type: 'sine', gain: 0.09, slide: -160 }); }
  hover() { this.tone(760, 0.045, { type: 'sine', gain: 0.045 }); }

  whoosh() { this.noise(0.32, { gain: 0.2, freq: 500, sweep: 1800, q: 0.6 }); }

  catchSuccess() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.26, { type: 'triangle', gain: 0.16, delay: i * 0.075 }));
    this.tone(1568, 0.5, { type: 'sine', gain: 0.08, delay: 0.3 });
    this.sparkle();
  }
  catchFail() {
    [392, 329.6, 246.9].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', gain: 0.13, delay: i * 0.1 }));
    this.noise(0.3, { gain: 0.1, freq: 900, sweep: 1200 });
  }
  sparkle() {
    [1318.5, 1760, 2093, 2637].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', gain: 0.045, delay: 0.05 + i * 0.055 }));
  }
  setOut() {
    this.whoosh();
    [392, 523.25, 784].forEach((f, i) => this.tone(f, 0.24, { type: 'sine', gain: 0.11, delay: 0.08 + i * 0.07 }));
  }
  recall() { [784, 587.3, 440].forEach((f, i) => this.tone(f, 0.18, { type: 'sine', gain: 0.09, delay: i * 0.06 })); }

  feed() {
    [660, 880].forEach((f, i) => this.tone(f, 0.16, { type: 'sine', gain: 0.12, delay: i * 0.09 }));
    this.tone(1100, 0.2, { type: 'triangle', gain: 0.07, delay: 0.2 });
  }
  levelUp() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', gain: 0.15, delay: i * 0.085 }));
    this.sparkle();
  }

  hit(strong = false) {
    this.noise(strong ? 0.28 : 0.18, { gain: strong ? 0.3 : 0.2, freq: strong ? 260 : 420, sweep: -260, q: 1.2, type: 'lowpass' });
    this.tone(strong ? 150 : 190, strong ? 0.24 : 0.16, { type: 'square', gain: strong ? 0.11 : 0.075, slide: -70 });
    if (strong) this.tone(1046, 0.24, { type: 'triangle', gain: 0.08, delay: 0.02, slide: 300 });
  }
  miss() { this.noise(0.24, { gain: 0.13, freq: 1600, sweep: 2200, q: 0.7 }); }
  status() { [1174.7, 1568, 1318.5].forEach((f, i) => this.tone(f, 0.22, { type: 'sine', gain: 0.075, delay: i * 0.06 })); }
  heal() { [523.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.34, { type: 'sine', gain: 0.11, delay: i * 0.1 })); }
  victory() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', gain: 0.15, delay: i * 0.1 }));
    this.sparkle();
  }
  defeat() { [440, 392, 329.6, 261.6].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', gain: 0.12, delay: i * 0.16 })); }
  dust() { this.noise(0.35, { gain: 0.16, freq: 700, sweep: -400, q: 0.7 }); }

  // ---- caterpillar nursery ---------------------------------------------------
  pickup() {
    this.noise(0.22, { gain: 0.1, freq: 900, sweep: 700, q: 0.8 });
    this.tone(587.3, 0.14, { type: 'triangle', gain: 0.13 });
    this.tone(880, 0.22, { type: 'sine', gain: 0.11, delay: 0.1 });
  }
  munch() {
    this.noise(0.09, { gain: 0.13, freq: 520, q: 1.5 });
    this.noise(0.08, { gain: 0.09, freq: 700, q: 1.6, delay: 0.13 });
    this.tone(330, 0.12, { type: 'triangle', gain: 0.08, delay: 0.04, slide: 70 });
  }
  pupate() {
    [523.25, 659.25, 880, 1174.7].forEach((f, i) => this.tone(f, 0.34, { type: 'sine', gain: 0.13, delay: i * 0.09 }));
    this.sparkle();
  }
  emerge() {
    [523.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => this.tone(f, 0.38, { type: 'triangle', gain: 0.14, delay: i * 0.085 }));
    this.tone(2093, 0.6, { type: 'sine', gain: 0.07, delay: 0.42 });
    this.sparkle();
  }
  foundPupa() {
    this.noise(0.26, { gain: 0.08, freq: 1500, sweep: 800, q: 0.7 });
    [659.25, 880, 1174.7, 1568].forEach((f, i) => this.tone(f, 0.32, { type: 'sine', gain: 0.12, delay: i * 0.08 }));
    this.sparkle();
  }
  release() {
    this.noise(0.4, { gain: 0.12, freq: 600, sweep: 1500, q: 0.6 });
    [783.99, 659.25, 880, 1174.7].forEach((f, i) => this.tone(f, 0.2, { type: 'sine', gain: 0.08, delay: i * 0.07 }));
  }
  greet(kind) {
    if (kind === 'bee') {
      this.tone(196, 0.38, { type: 'sawtooth', gain: 0.035, slide: 18 });
      this.tone(261.6, 0.3, { type: 'triangle', gain: 0.06, delay: 0.08, slide: 30 });
    } else if (kind === 'dragonfly') {
      this.noise(0.3, { gain: 0.07, freq: 2400, sweep: -1100, q: 0.7 });
      [987.8, 1318.5, 1760].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', gain: 0.07, delay: i * 0.06 }));
    } else {
      this.tone(523.25, 0.2, { type: 'sine', gain: 0.1, slide: 40 });
      this.tone(783.99, 0.26, { type: 'sine', gain: 0.09, delay: 0.1 });
    }
  }
}

export const sfx = new SoundKit();
