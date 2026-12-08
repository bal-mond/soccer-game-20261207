// Synthesised WebAudio sounds only — no audio files, no network.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdLevel = 0.25;
    this.crowdNode = null;
  }
  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.startCrowdBed();
      } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, gain, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = filterFreq || 1200; f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t);
  }
  kick(power) { this.noise(0.09, 0.10 + power * 0.25, 300); this.tone(140, 0.1, 'triangle', 0.18, 55); }
  pass() { this.noise(0.06, 0.10, 700); this.tone(220, 0.07, 'triangle', 0.08, 140); }
  whistle(times) {
    const n = times || 1;
    for (let i = 0; i < n; i++) {
      setTimeout(() => { this.tone(2350, 0.22, 'square', 0.05); this.tone(2500, 0.22, 'square', 0.04); }, i * 280);
    }
  }
  goalCheer() {
    this.noise(1.6, 0.5, 900);
    this.noise(1.2, 0.35, 500);
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.35, 'triangle', 0.12), i * 110));
  }
  drum() { this.tone(90, 0.16, 'sine', 0.22, 45); }
  chant() { [330, 392, 494].forEach((f, i) => setTimeout(() => this.tone(f, 0.28, 'sawtooth', 0.03), i * 160)); }
  save() { this.noise(0.3, 0.3, 1800); this.tone(180, 0.2, 'triangle', 0.14, 90); }
  post() { this.tone(1180, 0.25, 'square', 0.08, 700); this.noise(0.12, 0.15, 2500); }
  startCrowdBed() {
    // Looping filtered-noise crowd bed whose gain follows the match.
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 0.4;
    const g = this.ctx.createGain();
    g.gain.value = 0.0;
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start();
    this.crowdNode = g;
  }
  setCrowd(level) {
    this.crowdLevel = level;
    if (this.crowdNode && this.ctx && !this.muted) {
      this.crowdNode.gain.linearRampToValueAtTime(0.015 + level * 0.05, this.ctx.currentTime + 0.6);
    } else if (this.crowdNode && this.ctx) {
      this.crowdNode.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.2);
    }
  }
}
