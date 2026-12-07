// Synthesized sound: whistle, kick thump, crowd cheer, bounce — all WebAudio,
// no audio files. One clear job: every sound the match makes.

export class SoundSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.cheerGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, filterFreq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  kick(power = 1) {
    this.ensure();
    this.tone(150, 0.12, 'sine', 0.55 * power, 0, 55);
    this.noise(0.06, 0.25 * power, 900);
  }

  bounce() {
    this.tone(220, 0.05, 'triangle', 0.12, 0, 140);
  }

  whistle(kind = 'short') {
    this.ensure();
    if (kind === 'short') {
      this.tone(2350, 0.16, 'square', 0.12);
      this.tone(2480, 0.16, 'square', 0.07);
    } else if (kind === 'goal') {
      this.tone(2350, 0.14, 'square', 0.12);
      this.tone(2350, 0.14, 'square', 0.12, 0.18);
      this.tone(2500, 0.3, 'square', 0.13, 0.36);
    } else {
      // full-time: three long blasts
      this.tone(2350, 0.35, 'square', 0.13);
      this.tone(2350, 0.35, 'square', 0.13, 0.45);
      this.tone(2500, 0.8, 'square', 0.14, 0.9);
    }
  }

  cheer(big = false) {
    this.ensure();
    this.noise(big ? 2.6 : 1.4, big ? 0.5 : 0.28, 1100);
    this.noise(big ? 2.2 : 1.1, 0.2, 2400, 0.1);
    if (big) this.tone(660, 0.5, 'sine', 0.06, 0.05, 880);
  }

  crowdBed(level = 0.03) {
    if (!this.ctx || this.muted) return;
    this.noise(1.8, level, 700);
  }
}
