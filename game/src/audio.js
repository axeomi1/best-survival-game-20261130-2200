// Ember Vale: every sound is synthesized with WebAudio at run time — no audio files,
// no network, nothing to download. The context wakes on the first user gesture.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let drone = null;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (AC === undefined) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  }

  function noise(dur, gain, lowpass) {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  }

  function startDrone() {
    const ac = ensure();
    if (ac === null || drone !== null) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = 55;
    g.gain.value = 0.035;
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    lfo.start();
    drone = { osc, lfo, g };
  }

  function stopDrone() {
    if (drone === null) return;
    try {
      drone.osc.stop();
      drone.lfo.stop();
    } catch {
      // Already stopped.
    }
    drone = null;
  }

  return {
    unlock() {
      const ac = ensure();
      if (ac !== null && ac.state === 'suspended') ac.resume().catch(() => undefined);
    },
    toggleMute() {
      muted = !muted;
      if (muted) stopDrone();
      return muted;
    },
    isMuted() {
      return muted;
    },
    chop() {
      noise(0.09, 0.25, 900);
      tone(140, 0.08, 'triangle', 0.18, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.14, 990);
    },
    craft() {
      tone(523, 0.12, 'sine', 0.16);
      window.setTimeout(() => tone(784, 0.16, 'sine', 0.16), 90);
    },
    swing() {
      noise(0.12, 0.12, 2400);
    },
    hit() {
      tone(220, 0.12, 'square', 0.12, 110);
      noise(0.08, 0.16, 1200);
    },
    hurt() {
      tone(180, 0.25, 'sawtooth', 0.16, 60);
    },
    slain() {
      tone(392, 0.14, 'triangle', 0.16, 196);
      window.setTimeout(() => tone(523, 0.2, 'triangle', 0.14), 110);
    },
    eat() {
      tone(440, 0.08, 'sine', 0.12, 660);
    },
    cook() {
      noise(0.35, 0.14, 3000);
      tone(330, 0.2, 'sine', 0.1, 495);
    },
    night() {
      tone(196, 0.5, 'sine', 0.12, 98);
      startDrone();
    },
    dawn() {
      tone(262, 0.3, 'sine', 0.12, 392);
      tone(392, 0.4, 'sine', 0.1, 523);
      stopDrone();
    },
    over() {
      tone(330, 0.4, 'triangle', 0.14, 165);
      window.setTimeout(() => tone(220, 0.6, 'triangle', 0.12), 300);
      stopDrone();
    },
  };
}
