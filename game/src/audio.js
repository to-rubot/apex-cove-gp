// Synthesized sound only: a tiny WebAudio engine hum whose pitch follows speed,
// plus beeps for the countdown, a chime for a lap and a sweep for a boost pad.
// No audio files, nothing loads over the network, and everything fails silent
// where WebAudio is unavailable (including screenshot runs).

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;

  function ensure() {
    if (context) return true;
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = context.createOscillator();
      engineGain = context.createGain();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineGain.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineOsc.connect(filter).connect(engineGain).connect(context.destination);
      engineOsc.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  function tone(freq, seconds, type = 'square', volume = 0.05, slideTo = null) {
    if (!ensure()) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + seconds);
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + seconds);
  }

  return {
    unlock() { ensure(); },
    /** Call once per frame with the player's speed ratio 0..1 and whether the race runs. */
    engine(ratio, running) {
      if (!context || !engineOsc) return;
      const target = running ? 0.018 + ratio * 0.03 : 0;
      engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(50 + ratio * 165, context.currentTime, 0.08);
    },
    count(final) { tone(final ? 880 : 440, final ? 0.34 : 0.14, 'square', 0.06); },
    lap() { tone(660, 0.1, 'triangle', 0.07); setTimeout(() => tone(990, 0.16, 'triangle', 0.07), 90); },
    boost() { tone(300, 0.28, 'sawtooth', 0.05, 920); },
    bump() { tone(120, 0.12, 'square', 0.06, 60); },
    finish() { tone(523, 0.14, 'triangle', 0.08); setTimeout(() => tone(659, 0.14, 'triangle', 0.08), 130); setTimeout(() => tone(784, 0.3, 'triangle', 0.08), 260); },
  };
}
