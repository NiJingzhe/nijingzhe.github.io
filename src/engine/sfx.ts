const STORAGE_KEY = 'lildinosaur_sfx';
const PENTATONIC_FREQS = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
const PAD_FREQS = [146.83, 220.0, 329.63];

function readStoredEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === 'true' || raw === '1';
  } catch {
    return false;
  }
}

function writeStoredEnabled(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

let enabledState = readStoredEnabled();
let audioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;

interface AmbientGraph {
  master: GainNode;
  filter: BiquadFilterNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  oscs: OscillatorNode[];
  chimeTimer: number | null;
}

let ambientGraph: AmbientGraph | null = null;
let ambientPlaying = false;
let visibilityBound = false;
let resumeOnGestureBound = false;

function getAudioContext(): AudioContext | null {
  if (!enabledState || typeof window === 'undefined') return null;

  try {
    if (!audioCtx) {
      const AudioCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      audioCtx = new AudioCtor();
    }

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }

    return audioCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

function playTone(
  ctx: AudioContext,
  options: {
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    startOffset?: number;
    duration: number;
    peakGain: number;
    filterFreq?: number;
  },
): void {
  const now = ctx.currentTime + (options.startOffset ?? 0);
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = options.type;
  osc.frequency.setValueAtTime(options.freqStart, now);
  if (options.freqEnd !== undefined && options.freqEnd !== options.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, options.freqEnd),
      now + options.duration,
    );
  }

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(options.filterFreq ?? 2000, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(
    options.peakGain,
    now + Math.min(0.005, options.duration * 0.25),
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + options.duration + 0.01);
}

function scheduleNextChime(graph: AmbientGraph): void {
  if (typeof window === 'undefined' || !ambientPlaying || !enabledState) return;
  if (typeof document !== 'undefined' && document.hidden) return;

  const delayMs = 3400 + Math.floor(Math.random() * 2600);
  graph.chimeTimer = window.setTimeout(() => {
    if (!ambientPlaying || !enabledState || ambientGraph !== graph) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    try {
      const ctx = getAudioContext();
      if (ctx) {
        const freq =
          PENTATONIC_FREQS[Math.floor(Math.random() * PENTATONIC_FREQS.length)] ?? 659.25;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.012, now + 0.045);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 1.9);
      }
    } catch {
      // Ignore audio errors
    }

    scheduleNextChime(graph);
  }, delayMs);
}

function teardownAmbient(): void {
  const graph = ambientGraph;
  ambientGraph = null;
  ambientPlaying = false;
  if (!graph) return;

  if (graph.chimeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(graph.chimeTimer);
    graph.chimeTimer = null;
  }

  try {
    const ctx = audioCtx;
    if (ctx) {
      const now = ctx.currentTime;
      graph.master.gain.cancelScheduledValues(now);
      graph.master.gain.setValueAtTime(Math.max(0.0001, graph.master.gain.value), now);
      graph.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    }
    const stopDelay = 240;
    const stopAll = () => {
      for (const osc of graph.oscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore
        }
      }
      try {
        graph.lfo.stop();
        graph.lfo.disconnect();
        graph.lfoGain.disconnect();
        graph.filter.disconnect();
        graph.master.disconnect();
      } catch {
        // Ignore
      }
    };
    if (typeof window !== 'undefined') {
      window.setTimeout(stopAll, stopDelay);
    } else {
      stopAll();
    }
  } catch {
    // Ignore cleanup errors
  }
}

function bindVisibility(): void {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      teardownAmbient();
    } else if (enabledState) {
      startAmbient();
    }
  });
}

function bindResumeOnGesture(): void {
  if (resumeOnGestureBound || typeof window === 'undefined') return;
  resumeOnGestureBound = true;
  const resume = () => {
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown', resume);
    resumeOnGestureBound = false;
    if (enabledState && !ambientPlaying) {
      startAmbient();
    }
  };
  window.addEventListener('pointerdown', resume, { once: true, passive: true });
  window.addEventListener('keydown', resume, { once: true, passive: true });
}

function startAmbient(): void {
  if (!enabledState || ambientPlaying) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  bindVisibility();

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.Q.setValueAtTime(0.7, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.024, now + 1.4);

    filter.connect(master);
    master.connect(ctx.destination);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.07, now);
    lfoGain.gain.setValueAtTime(90, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    const oscs: OscillatorNode[] = [];
    const voiceGains = [0.38, 0.28, 0.2];
    PAD_FREQS.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const vGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 1) * 3.5, now);
      vGain.gain.setValueAtTime(voiceGains[idx] ?? 0.25, now);
      osc.connect(vGain);
      vGain.connect(filter);
      osc.start(now);
      oscs.push(osc);
    });

    const graph: AmbientGraph = {
      master,
      filter,
      lfo,
      lfoGain,
      oscs,
      chimeTimer: null,
    };

    ambientGraph = graph;
    ambientPlaying = true;
    scheduleNextChime(graph);
  } catch {
    ambientPlaying = false;
  }
}

if (enabledState) {
  bindVisibility();
  bindResumeOnGesture();
}

export const sfx = {
  isEnabled(): boolean {
    return enabledState;
  },

  setEnabled(v: boolean): void {
    enabledState = Boolean(v);
    writeStoredEnabled(enabledState);
    if (enabledState) {
      startAmbient();
    } else {
      teardownAmbient();
    }
  },

  toggle(): boolean {
    enabledState = !enabledState;
    writeStoredEnabled(enabledState);
    if (enabledState) {
      this.tick();
      startAmbient();
    } else {
      teardownAmbient();
    }
    return enabledState;
  },

  isAmbientPlaying(): boolean {
    return ambientPlaying;
  },

  stopAmbient(): void {
    teardownAmbient();
  },

  tick(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      playTone(ctx, {
        type: 'triangle',
        freqStart: 680,
        freqEnd: 340,
        duration: 0.02,
        peakGain: 0.024,
        filterFreq: 1350,
      });
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  decodeBlip(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      playTone(ctx, {
        type: 'sine',
        freqStart: 940,
        freqEnd: 780,
        duration: 0.012,
        peakGain: 0.011,
        filterFreq: 1700,
      });
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  select(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      playTone(ctx, {
        type: 'triangle',
        freqStart: 520,
        freqEnd: 540,
        startOffset: 0,
        duration: 0.045,
        peakGain: 0.028,
        filterFreq: 2100,
      });
      playTone(ctx, {
        type: 'triangle',
        freqStart: 780,
        freqEnd: 800,
        startOffset: 0.048,
        duration: 0.06,
        peakGain: 0.03,
        filterFreq: 2200,
      });
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  back(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      playTone(ctx, {
        type: 'triangle',
        freqStart: 540,
        freqEnd: 320,
        duration: 0.06,
        peakGain: 0.025,
        filterFreq: 1500,
      });
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  morph(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const duration = 0.2;
      const source = ctx.createBufferSource();
      source.buffer = getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.2, now);
      filter.frequency.setValueAtTime(550, now);
      filter.frequency.exponentialRampToValueAtTime(1750, now + duration);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.02, now + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      source.start(now);
      source.stop(now + duration + 0.01);
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  dinoChirp(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      playTone(ctx, {
        type: 'square',
        freqStart: 660,
        freqEnd: 880,
        startOffset: 0,
        duration: 0.055,
        peakGain: 0.022,
        filterFreq: 2400,
      });
      playTone(ctx, {
        type: 'square',
        freqStart: 988,
        freqEnd: 1318,
        startOffset: 0.065,
        duration: 0.07,
        peakGain: 0.024,
        filterFreq: 2600,
      });
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  dinoPanic(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      playTone(ctx, {
        type: 'square',
        freqStart: 820,
        freqEnd: 940,
        startOffset: 0,
        duration: 0.038,
        peakGain: 0.026,
        filterFreq: 2500,
      });
      playTone(ctx, {
        type: 'square',
        freqStart: 1020,
        freqEnd: 1160,
        startOffset: 0.055,
        duration: 0.038,
        peakGain: 0.028,
        filterFreq: 2600,
      });
      playTone(ctx, {
        type: 'square',
        freqStart: 1220,
        freqEnd: 1440,
        startOffset: 0.11,
        duration: 0.044,
        peakGain: 0.028,
        filterFreq: 2800,
      });
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  dinoBonk(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      playTone(ctx, {
        type: 'triangle',
        freqStart: 240,
        freqEnd: 92,
        startOffset: 0,
        duration: 0.075,
        peakGain: 0.038,
        filterFreq: 900,
      });
      playTone(ctx, {
        type: 'square',
        freqStart: 780,
        freqEnd: 340,
        startOffset: 0.055,
        duration: 0.14,
        peakGain: 0.022,
        filterFreq: 2100,
      });
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  degauss(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const duration = 0.65;

      // Initial magnetic relay thump
      playTone(ctx, {
        type: 'triangle',
        freqStart: 135,
        freqEnd: 48,
        duration: 0.095,
        peakGain: 0.038,
        filterFreq: 320,
      });

      // 55-110Hz FM degauss coil hum decaying smoothly
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const master = ctx.createGain();

      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(110, now);
      carrier.frequency.exponentialRampToValueAtTime(55, now + duration);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(58, now);

      modGain.gain.setValueAtTime(42, now);
      modGain.gain.exponentialRampToValueAtTime(3, now + duration);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.exponentialRampToValueAtTime(130, now + duration);

      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.034, now + 0.014);
      master.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(filter);
      filter.connect(master);
      master.connect(ctx.destination);

      carrier.start(now);
      mod.start(now);
      carrier.stop(now + duration + 0.02);
      mod.stop(now + duration + 0.02);
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  feed(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      playTone(ctx, {
        type: 'square',
        freqStart: 523,
        freqEnd: 620,
        startOffset: 0,
        duration: 0.048,
        peakGain: 0.02,
        filterFreq: 2300,
      });
      playTone(ctx, {
        type: 'square',
        freqStart: 659,
        freqEnd: 784,
        startOffset: 0.06,
        duration: 0.048,
        peakGain: 0.022,
        filterFreq: 2400,
      });
      playTone(ctx, {
        type: 'square',
        freqStart: 880,
        freqEnd: 1046,
        startOffset: 0.12,
        duration: 0.065,
        peakGain: 0.024,
        filterFreq: 2600,
      });
    } catch {
      // Ignore autoplay/audio errors
    }
  },

  themeSwitch(): void {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      playTone(ctx, {
        type: 'sine',
        freqStart: 1450,
        freqEnd: 920,
        startOffset: 0,
        duration: 0.014,
        peakGain: 0.022,
        filterFreq: 2600,
      });
      playTone(ctx, {
        type: 'sine',
        freqStart: 980,
        freqEnd: 640,
        startOffset: 0.016,
        duration: 0.016,
        peakGain: 0.016,
        filterFreq: 1900,
      });
    } catch {
      // Ignore autoplay/audio errors
    }
  },
};
