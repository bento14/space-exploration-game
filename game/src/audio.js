// Sound, synthesised with WebAudio — no audio files to load. Everything is
// guarded: if the browser has no audio, or the player never gestures, the
// game stays silent instead of failing.

export function createAudio() {
  let context = null;
  let master = null;
  let thrustOsc = null;
  let thrustGain = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(frequency, duration, type, volume, slideTo) {
    if (!ensure()) return;
    try {
      if (context.state === 'suspended') void context.resume();
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + duration + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Call once on the first gesture, so the thrust hum may start. */
    unlock() {
      ensure();
    },
    /** The engine hum follows the throttle: 0 is off, 1 is full burn. */
    thrust(level) {
      if (!ensure()) return;
      try {
        if (context.state === 'suspended') void context.resume();
        if (thrustOsc === null) {
          thrustOsc = context.createOscillator();
          thrustGain = context.createGain();
          thrustOsc.type = 'sawtooth';
          thrustOsc.frequency.value = 52;
          thrustGain.gain.value = 0;
          const filter = context.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;
          thrustOsc.connect(filter);
          filter.connect(thrustGain);
          thrustGain.connect(master);
          thrustOsc.start();
        }
        thrustGain.gain.setTargetAtTime(level * 0.5, context.currentTime, 0.08);
        thrustOsc.frequency.setTargetAtTime(52 + level * 46, context.currentTime, 0.08);
      } catch {
        // Silent on failure.
      }
    },
    /** A bright blip for ore. */
    blip() {
      tone(880, 0.12, 'sine', 0.5, 1320);
    },
    /** A two-note chime when a scan completes. */
    chime() {
      tone(523, 0.22, 'triangle', 0.5);
      setTimeout(() => tone(784, 0.3, 'triangle', 0.5), 110);
    },
    /** A low salvage clunk. */
    salvage() {
      tone(220, 0.25, 'square', 0.3, 110);
    },
    /** A dull thud for hull damage. */
    thud() {
      tone(90, 0.3, 'sawtooth', 0.6, 45);
    },
  };
}
