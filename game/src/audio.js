// Tiny WebAudio synth: every sound is an oscillator, no audio files, no network.
// Cards snap, hits thud, wins ring.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let hum = null;

  function ensure() {
    if (!ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, seconds, type, volume, when = 0, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  function startHum() {
    const ac = ensure();
    if (!ac || hum) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = 55;
    gain.gain.value = 0.03;
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    lfo.frequency.value = 0.4;
    lfoGain.gain.value = 0.012;
    lfo.connect(lfoGain).connect(gain.gain);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    lfo.start();
    hum = { osc, lfo, gain };
  }

  function stopHum() {
    if (!hum) return;
    try {
      hum.osc.stop();
      hum.lfo.stop();
    } catch {
      // Already stopped.
    }
    hum = null;
  }

  return {
    unlock() {
      ensure();
      startHum();
    },
    play() {
      tone(660, 0.08, 'triangle', 0.1);
      tone(990, 0.1, 'triangle', 0.07, 0.03);
    },
    hit() {
      tone(180, 0.18, 'sawtooth', 0.09, 0, 70);
    },
    block() {
      tone(320, 0.12, 'sine', 0.1, 0, 520);
    },
    heal() {
      tone(523, 0.2, 'sine', 0.1);
      tone(784, 0.25, 'sine', 0.08, 0.08);
    },
    death() {
      tone(220, 0.3, 'triangle', 0.1, 0, 110);
    },
    win() {
      [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, i * 0.12));
    },
    over() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sine', 0.11, i * 0.16));
    },
    turn() {
      tone(440, 0.08, 'sine', 0.06);
    },
    draw() {
      tone(880, 0.05, 'sine', 0.05);
    },
    toggleMute() {
      muted = !muted;
      if (muted) stopHum();
      else startHum();
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
