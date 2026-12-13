// audio.js — every sound is synthesized with WebAudio: cast, plop, bite, reel, splash, coin, plucks.

export function createSound() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let pluckStep = 0;

  function ensureContext() {
    if (context) {
      if (context.state === "suspended") context.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    context = new AudioCtor();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
    startHarborPlucks();
    return true;
  }

  function tone({ freq = 440, endFreq = null, type = "sine", seconds = 0.18, gain = 0.2, delay = 0 }) {
    if (!ensureContext() || muted) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, start);
    if (endFreq) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), start + seconds);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(envelope).connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  function noise({ seconds = 0.25, gain = 0.18, filterFreq = 900, sweepTo = null, delay = 0 }) {
    if (!ensureContext() || muted) return;
    const start = context.currentTime + delay;
    const buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate * seconds)), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, start);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, start + seconds);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(envelope).connect(master);
    source.start(start);
  }

  // A slow, gentle pentatonic pluck loop, like someone picking a lute on the dock.
  function startHarborPlucks() {
    if (musicTimer) return;
    const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
    musicTimer = window.setInterval(() => {
      if (muted || !context || context.state !== "running") return;
      const note = scale[pattern[pluckStep % pattern.length]];
      pluckStep += 1;
      tone({ freq: note, type: "triangle", seconds: 0.9, gain: 0.045 });
      if (pluckStep % 8 === 0) tone({ freq: note / 2, type: "sine", seconds: 1.6, gain: 0.05 });
    }, 620);
  }

  const sounds = {
    click: () => tone({ freq: 660, endFreq: 520, type: "triangle", seconds: 0.07, gain: 0.12 }),
    cast: () => noise({ seconds: 0.45, gain: 0.1, filterFreq: 500, sweepTo: 2400 }),
    plop: () => {
      tone({ freq: 320, endFreq: 90, type: "sine", seconds: 0.22, gain: 0.28 });
      noise({ seconds: 0.18, gain: 0.12, filterFreq: 700, sweepTo: 300 });
    },
    bite: () => {
      tone({ freq: 880, type: "square", seconds: 0.09, gain: 0.1 });
      tone({ freq: 1174, type: "square", seconds: 0.12, gain: 0.1, delay: 0.1 });
    },
    hook: () => {
      noise({ seconds: 0.3, gain: 0.2, filterFreq: 1200, sweepTo: 500 });
      tone({ freq: 523, endFreq: 784, type: "triangle", seconds: 0.22, gain: 0.16 });
    },
    reel: () => noise({ seconds: 0.035, gain: 0.07, filterFreq: 2600 }),
    run: () => tone({ freq: 1400, endFreq: 1900, type: "sawtooth", seconds: 0.35, gain: 0.035 }),
    snap: () => {
      noise({ seconds: 0.12, gain: 0.3, filterFreq: 3200, sweepTo: 400 });
      tone({ freq: 220, endFreq: 70, type: "triangle", seconds: 0.4, gain: 0.18, delay: 0.05 });
    },
    escape: () => tone({ freq: 500, endFreq: 240, type: "triangle", seconds: 0.3, gain: 0.14 }),
    catch: () => {
      [523, 659, 784, 1046].forEach((freq, index) =>
        tone({ freq, type: "triangle", seconds: 0.32, gain: 0.16, delay: index * 0.11 }));
      noise({ seconds: 0.4, gain: 0.16, filterFreq: 900, sweepTo: 350 });
    },
    coin: () => {
      tone({ freq: 1318, type: "square", seconds: 0.08, gain: 0.06, delay: 0.02 });
      tone({ freq: 1760, type: "square", seconds: 0.16, gain: 0.06, delay: 0.1 });
    },
    dayend: () => {
      [392, 329, 261].forEach((freq, index) =>
        tone({ freq, type: "triangle", seconds: 0.7, gain: 0.14, delay: index * 0.28 }));
    },
  };

  return {
    play(name) {
      const sound = sounds[name];
      if (sound) sound();
    },
    unlock() {
      ensureContext();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
  };
}
