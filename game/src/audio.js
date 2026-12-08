// Synthesised sound for Harbour Cup: every sound is built with WebAudio
// oscillators and filtered noise, so the game ships no audio files at all.
export function createSoundEngine() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdLevel = 0.12;
  let crowdTarget = 0.12;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Looping crowd bed: filtered noise whose gain swells after goals.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = crowdLevel;
    source.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(ctx.destination);
    source.start();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.15, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur + 0.02);
  }

  function thump() {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, c.currentTime + 0.12);
    gain.gain.setValueAtTime(0.5, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.16);
  }

  return {
    unlock() {
      ensure();
    },
    setMuted(m) {
      muted = m;
      if (crowdGain) crowdGain.gain.value = m ? 0 : crowdLevel;
    },
    isMuted() {
      return muted;
    },
    kick(power) {
      thump();
      tone(220 + power * 160, 0.08, 'triangle', 0.12);
    },
    pass() {
      tone(520, 0.06, 'triangle', 0.09, 640);
    },
    whistle(times) {
      for (let i = 0; i < (times || 1); i++) {
        setTimeout(() => tone(2350, 0.28, 'square', 0.07), i * 320);
      }
    },
    goalCheer() {
      if (muted) return;
      ensure();
      crowdTarget = 0.85;
      tone(523, 0.5, 'sine', 0.12);
      tone(659, 0.5, 'sine', 0.12);
      tone(784, 0.7, 'sine', 0.14);
    },
    save() {
      tone(880, 0.12, 'sine', 0.12, 440);
    },
    post() {
      tone(190, 0.3, 'square', 0.18, 120);
    },
    crowdSwell(amount) {
      crowdTarget = Math.min(0.9, Math.max(0.1, crowdTarget + amount));
    },
    setCrowdTarget(v) {
      crowdTarget = v;
    },
    update(dt) {
      if (!ctx || !crowdGain) return;
      crowdLevel += (crowdTarget - crowdLevel) * Math.min(1, dt * 1.5);
      crowdTarget += (0.12 - crowdTarget) * Math.min(1, dt * 0.25);
      crowdGain.gain.value = muted ? 0 : crowdLevel;
    },
  };
}
