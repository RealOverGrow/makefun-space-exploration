// Starlight Survey — sound: everything is synthesized with WebAudio, no
// audio files. A soft thrust hum, a scan ping, coin-like chimes for credits,
// a thud for impacts and a small arpeggio for the win. M toggles it.

export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Unlock audio on the first user gesture (browsers require one). */
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function startThrust() {
    if (!ensure() || muted || thrustNodes) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    gain.gain.value = 0.0;
    gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.15);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start();
    thrustNodes = { osc, gain };
  }

  function stopThrust() {
    if (!thrustNodes) return;
    const { osc, gain } = thrustNodes;
    thrustNodes = null;
    gain.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.12);
    osc.stop(ctx.currentTime + 0.15);
  }

  return {
    unlock,
    setMuted(value) {
      muted = value;
      if (muted) stopThrust();
    },
    isMuted() {
      return muted;
    },
    setThrust(on) {
      if (on) startThrust();
      else stopThrust();
    },
    ping() { tone(880, 0.35, 'sine', 0.22, 1320); },
    chime() { tone(660, 0.12, 'triangle', 0.2); setTimeout(() => tone(990, 0.18, 'triangle', 0.2), 90); },
    thud() { tone(90, 0.25, 'square', 0.25, 45); },
    dock() { tone(440, 0.15, 'sine', 0.2); setTimeout(() => tone(554, 0.2, 'sine', 0.2), 120); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.22), i * 140));
    },
    lose() {
      [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'sawtooth', 0.16), i * 180));
    },
  };
}

// Resume a suspended context after a user gesture; safe to call any time.
export function resumeAudioOnGesture(audio) {
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}
