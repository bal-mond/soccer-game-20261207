// Synthesised WebAudio sounds only: no audio files, nothing loaded.
// Kick thump, whistle, crowd cheer (filtered noise), drum beat, chant
// (a little detuned saw pad that swells), goal horn and click blips.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.chantNodes = null;
    this.master = null;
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

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
    if (m) this.stopChant();
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = filterFreq || 900; f.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  }

  kick(power) { this.tone(150, 0.09, 'sine', 0.35, 55); this.noise(0.06, 0.12, 500); }
  pass() { this.tone(220, 0.06, 'triangle', 0.16, 160); }
  bounce() { this.tone(110, 0.05, 'sine', 0.12, 70); }
  post() { this.tone(620, 0.22, 'square', 0.1, 420); }
  whistle(long) {
    this.tone(2350, long ? 0.7 : 0.22, 'square', 0.09);
    if (long) setTimeout(() => this.tone(2350, 0.5, 'square', 0.09), 180);
  }
  cheer() { this.noise(1.4, 0.5, 1100); this.tone(392, 0.5, 'sawtooth', 0.05, 523); }
  groan() { this.noise(0.9, 0.25, 500); }
  horn() { this.tone(220, 0.9, 'sawtooth', 0.16, 220); this.tone(277, 0.9, 'sawtooth', 0.12, 277); }
  click() { this.tone(660, 0.05, 'triangle', 0.12); }
  sub() { this.tone(523, 0.12, 'triangle', 0.16); this.tone(784, 0.18, 'triangle', 0.16); }
  drum() { this.tone(95, 0.14, 'sine', 0.3, 45); }

  // A low crowd chant that swells under play: two detuned saws through a
  // slow filter, started once and kept quiet until a goal or a big moment.
  startChant() {
    if (!this.ctx || this.muted || this.chantNodes) return;
    const o1 = this.ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 110;
    const o2 = this.ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 110.7;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = this.ctx.createGain(); g.gain.value = 0.0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
    o1.start(); o2.start();
    g.gain.linearRampToValueAtTime(0.035, this.ctx.currentTime + 2);
    this.chantNodes = { o1, o2, g };
  }

  chantSwell() {
    if (!this.chantNodes || !this.ctx) return;
    const g = this.chantNodes.g;
    g.gain.cancelScheduledValues(this.ctx.currentTime);
    g.gain.setValueAtTime(g.gain.value, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.09, this.ctx.currentTime + 0.4);
    g.gain.linearRampToValueAtTime(0.035, this.ctx.currentTime + 2.2);
  }

  stopChant() {
    if (!this.chantNodes || !this.ctx) return;
    const n = this.chantNodes; this.chantNodes = null;
    try { n.g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.3); n.o1.stop(this.ctx.currentTime + 0.4); n.o2.stop(this.ctx.currentTime + 0.4); } catch (e) { /* already stopped */ }
  }
}
