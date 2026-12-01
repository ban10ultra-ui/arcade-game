// VOID BLOOM's sounds: every bleep, boom and jingle is synthesised with
// WebAudio oscillators and one shared noise buffer — no audio files. The
// context is created on the first user gesture so the browser allows it,
// every call is guarded, and M mutes through a master gain.

export function createAudio() {
  let context = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let shootFlip = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(context.destination);
      const length = context.sampleRate;
      noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let seed = 22222;
      for (let i = 0; i < length; i += 1) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        data[i] = (seed / 0x3fffffff) - 1;
      }
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended' || muted) return;
    try {
      const start = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + dur);
      amp.gain.setValueAtTime(gain, start);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(amp).connect(master);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    } catch {
      // Silence is fine.
    }
  }

  function noise(dur, gain, filterFreq, delay) {
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended' || muted || !noiseBuffer) return;
    try {
      const start = ctx.currentTime + (delay || 0);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, start);
      filter.frequency.exponentialRampToValueAtTime(60, start + dur);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(gain, start);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(filter).connect(amp).connect(master);
      src.start(start);
      src.stop(start + dur + 0.02);
    } catch {
      // Silence is fine.
    }
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    isMuted() { return muted; },
    shoot() {
      shootFlip = !shootFlip;
      tone(shootFlip ? 880 : 820, 0.07, 'square', 0.035, 320);
    },
    enemyHit() { tone(300, 0.05, 'square', 0.03, 180); },
    explode() { noise(0.28, 0.16, 1600); tone(160, 0.22, 'sawtooth', 0.07, 40); },
    bigExplode() { noise(0.6, 0.24, 2200); tone(110, 0.5, 'sawtooth', 0.12, 30); },
    playerHit() { noise(0.4, 0.2, 1800); tone(220, 0.3, 'sawtooth', 0.12, 50); },
    coreHit() { tone(90, 0.25, 'sine', 0.18, 45); noise(0.2, 0.1, 700); },
    powerup() { tone(660, 0.09, 'sine', 0.09, 990); tone(990, 0.12, 'sine', 0.08, 1320, 0.07); },
    nova() { tone(180, 0.7, 'sawtooth', 0.12, 1600); noise(0.7, 0.18, 3000); },
    wave() { tone(523, 0.12, 'triangle', 0.09); tone(659, 0.12, 'triangle', 0.09, null, 0.1); tone(784, 0.2, 'triangle', 0.1, null, 0.2); },
    bossAlarm() { tone(196, 0.3, 'sawtooth', 0.1); tone(196, 0.3, 'sawtooth', 0.1, null, 0.36); tone(147, 0.45, 'sawtooth', 0.11, null, 0.72); },
    bossDown() { noise(1.1, 0.26, 2600); [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, null, i * 0.11)); },
    gameOver() { [330, 262, 196, 131].forEach((f, i) => tone(f, 0.32, 'sawtooth', 0.09, null, i * 0.19)); },
    extraLife() { [659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.14, 'sine', 0.09, null, i * 0.08)); },
  };
}
