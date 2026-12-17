const SFX_STORAGE_KEY = 'wecom_sfx_enabled';

type SfxListener = (enabled: boolean) => void;
const listeners = new Set<SfxListener>();

let cachedEnabled: boolean | null = null;
let audioCtx: AudioContext | null = null;

function readInitialEnabled(): boolean {
  if (cachedEnabled !== null) return cachedEnabled;
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SFX_STORAGE_KEY);
    cachedEnabled = raw === null ? true : raw === '1' || raw === 'true';
  } catch {
    cachedEnabled = true;
  }
  return cachedEnabled;
}

export function isSfxEnabled(): boolean {
  return readInitialEnabled();
}

export function setSfxEnabled(next: boolean): void {
  cachedEnabled = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SFX_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Ignorar errores de almacenamiento
    }
  }
  listeners.forEach((cb) => cb(next));
}

export function toggleSfxEnabled(): boolean {
  const next = !isSfxEnabled();
  setSfxEnabled(next);
  if (next) {
    soundFx.playTick();
  }
  return next;
}

export function subscribeSfx(listener: SfxListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!isSfxEnabled()) return null;

  const AudioCtor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtor) return null;

  try {
    if (!audioCtx) {
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        // Respetar política de autoplay antes de interacción directa
      });
    }
    return audioCtx.state === 'running' ? audioCtx : null;
  } catch {
    return null;
  }
}

function playFilteredTone(options: {
  freqStart: number;
  freqEnd: number;
  durationSec: number;
  gainPeak: number;
  type: OscillatorType;
  filterType: BiquadFilterType;
  filterFreq: number;
  delaySec?: number;
}): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  try {
    const startAt = ctx.currentTime + (options.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = options.type;
    osc.frequency.setValueAtTime(options.freqStart, startAt);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, options.freqEnd),
      startAt + options.durationSec
    );

    filter.type = options.filterType;
    filter.frequency.setValueAtTime(options.filterFreq, startAt);
    filter.Q.setValueAtTime(1.4, startAt);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(options.gainPeak, startAt + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + options.durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startAt);
    osc.stop(startAt + options.durationSec + 0.01);
  } catch {
    // Nunca propagar fallos de audio procedural
  }
}

export const soundFx = {
  playTick: (): void => {
    if (isReducedMotionPreferred()) return;
    playFilteredTone({
      freqStart: 920,
      freqEnd: 460,
      durationSec: 0.024,
      gainPeak: 0.032,
      type: 'triangle',
      filterType: 'bandpass',
      filterFreq: 1150,
    });
  },

  playDrop: (): void => {
    playFilteredTone({
      freqStart: 240,
      freqEnd: 110,
      durationSec: 0.095,
      gainPeak: 0.07,
      type: 'sine',
      filterType: 'lowpass',
      filterFreq: 520,
    });
    playFilteredTone({
      freqStart: 540,
      freqEnd: 680,
      durationSec: 0.055,
      gainPeak: 0.025,
      type: 'triangle',
      filterType: 'lowpass',
      filterFreq: 950,
      delaySec: 0.025,
    });
  },

  playReward: (): void => {
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      playFilteredTone({
        freqStart: freq,
        freqEnd: freq * 1.005,
        durationSec: 0.16,
        gainPeak: 0.042,
        type: 'triangle',
        filterType: 'lowpass',
        filterFreq: 1650,
        delaySec: idx * 0.065,
      });
    });
  },

  playWheelPin: (): void => {
    if (isReducedMotionPreferred()) return;
    playFilteredTone({
      freqStart: 1280,
      freqEnd: 520,
      durationSec: 0.022,
      gainPeak: 0.036,
      type: 'triangle',
      filterType: 'bandpass',
      filterFreq: 1400,
    });
  },

  playCatchCombo: (comboLevel = 1): void => {
    const baseFreq = 520 + Math.min(8, Math.max(0, comboLevel - 1)) * 55;
    playFilteredTone({
      freqStart: baseFreq,
      freqEnd: baseFreq * 1.24,
      durationSec: 0.085,
      gainPeak: 0.04,
      type: 'triangle',
      filterType: 'lowpass',
      filterFreq: 2100,
    });
  },

  playPenalty: (): void => {
    playFilteredTone({
      freqStart: 185,
      freqEnd: 82,
      durationSec: 0.13,
      gainPeak: 0.065,
      type: 'sawtooth',
      filterType: 'lowpass',
      filterFreq: 420,
    });
  },

  playBoxBreak: (step = 1): void => {
    const pitch = 380 + step * 110;
    playFilteredTone({
      freqStart: pitch,
      freqEnd: pitch * 1.35,
      durationSec: 0.09,
      gainPeak: 0.048,
      type: 'triangle',
      filterType: 'bandpass',
      filterFreq: 1250,
    });
  },

  playHorseWhinny: (): void => {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      const startAt = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';

      // Relincho expresivo: 680Hz -> 780Hz -> 260Hz
      osc1.frequency.setValueAtTime(680, startAt);
      osc1.frequency.exponentialRampToValueAtTime(780, startAt + 0.22);
      osc1.frequency.exponentialRampToValueAtTime(260, startAt + 1.1);

      osc2.frequency.setValueAtTime(340, startAt);
      osc2.frequency.exponentialRampToValueAtTime(390, startAt + 0.22);
      osc2.frequency.exponentialRampToValueAtTime(130, startAt + 1.1);

      // Vibrato rápido de 14Hz
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(14, startAt);
      lfoGain.gain.setValueAtTime(28, startAt);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, startAt);
      filter.Q.setValueAtTime(2.2, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(0.065, startAt + 0.04);
      gain.gain.setValueAtTime(0.065, startAt + 0.85);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 1.15);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      lfo.start(startAt);
      osc1.start(startAt);
      osc2.start(startAt);
      lfo.stop(startAt + 1.16);
      osc1.stop(startAt + 1.16);
      osc2.stop(startAt + 1.16);

      // Bufido nasal suave subsiguiente (ruido blanco filtrado)
      const bufStart = startAt + 1.12;
      const bufferSize = ctx.sampleRate * 0.35;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.setValueAtTime(650, bufStart);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, bufStart);
      noiseGain.gain.linearRampToValueAtTime(0.045, bufStart + 0.05);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, bufStart + 0.35);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      noise.start(bufStart);
      noise.stop(bufStart + 0.38);
    } catch {
      // Ignorar fallos de audio procedural
    }
  },
};
