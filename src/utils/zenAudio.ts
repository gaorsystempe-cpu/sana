// Pure Web Audio API Zen & Wellness Soundscape for Sana intro
// Synthesizes a warm singing-bowl chime, soft breathing pad, and gentle morning breeze
// with zero external audio downloads and graceful browser autoplay handling.

interface ZenChord {
  frequencies: number[];
  duration: number;
  gain: number;
}

const CHAPTER_CHORDS: ZenChord[] = [
  // 01 · Saludable — Grounded warm Cmaj9 / pentatonic singing bowl
  { frequencies: [261.63, 392.0, 523.25, 659.25], duration: 3.1, gain: 0.11 },
  // 02 · Natural — Airy botanical Fmaj7 crystal chime
  { frequencies: [349.23, 523.25, 659.25, 880.0], duration: 2.9, gain: 0.095 },
  // 03 · Delicioso — Peaceful resolving G6 warm resonance
  { frequencies: [392.0, 493.88, 587.33, 783.99], duration: 3.3, gain: 0.105 },
];

const ENTER_CHORD: ZenChord = {
  frequencies: [523.25, 659.25, 783.99, 1046.5],
  duration: 2.2,
  gain: 0.075,
};

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
    b6 = white * 0.115926;
  }

  return buffer;
}

export class ZenSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private lfoOsc: OscillatorNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private ambientStarted = false;
  private disposed = false;

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  public isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  public async tryStartAmbient(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      return false;
    }

    if (ctx.state !== 'running' || this.disposed) return false;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.75, now, 0.25);

    if (!this.ambientStarted) {
      this.buildAmbientBed(ctx);
      this.ambientStarted = true;
    } else if (this.ambientGain) {
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(1, now, 0.35);
    }

    return true;
  }

  private buildAmbientBed(ctx: AudioContext): void {
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    const ambientGain = ctx.createGain();
    ambientGain.gain.setValueAtTime(0.0001, now);
    ambientGain.gain.exponentialRampToValueAtTime(1, now + 1.4);
    ambientGain.connect(this.masterGain);
    this.ambientGain = ambientGain;

    // Warm breathing drone (C3 + G3 fifth) through a softly moving low-pass filter
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(380, now);
    padFilter.Q.setValueAtTime(1.2, now);

    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.16, now); // slow calm breathing cycle (~6s)
    lfoDepth.gain.setValueAtTime(120, now);
    lfo.connect(lfoDepth);
    lfoDepth.connect(padFilter.frequency);
    lfo.start(now);
    this.lfoOsc = lfo;

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.042, now);
    padFilter.connect(padGain);
    padGain.connect(ambientGain);

    const droneNotes = [130.81, 196.0, 261.63];
    droneNotes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 1) * 3.5, now);

      const noteGain = ctx.createGain();
      noteGain.gain.setValueAtTime(idx === 0 ? 0.55 : idx === 1 ? 0.35 : 0.16, now);
      osc.connect(noteGain);
      noteGain.connect(padFilter);
      osc.start(now);
      this.droneOscs.push(osc);
    });

    // Whisper-soft filtered pink noise resembling morning wind through leaves
    const noiseBuffer = createPinkNoiseBuffer(ctx, 3.5);
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.setValueAtTime(520, now);
    breezeFilter.Q.setValueAtTime(0.7, now);

    const breezeGain = ctx.createGain();
    breezeGain.gain.setValueAtTime(0.065, now);

    noiseSource.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(ambientGain);
    noiseSource.start(now);
    this.noiseSource = noiseSource;
  }

  private playChord(chord: ZenChord): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || ctx.state !== 'running' || this.disposed) return;

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2100, now);
    filter.frequency.exponentialRampToValueAtTime(700, now + chord.duration);
    filter.connect(this.masterGain);

    chord.frequencies.forEach((freq, idx) => {
      const startOffset = idx * 0.065; // gentle harp/bowl roll
      const t = now + startOffset;

      // Fundamental singing bowl tone
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 1.8, t);

      // Subtle crystalline harmonic overtone
      const overtone = ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.003, t);

      const noteGain = ctx.createGain();
      const peak = (chord.gain / Math.sqrt(chord.frequencies.length)) * (idx === 0 ? 1.1 : 0.85);
      noteGain.gain.setValueAtTime(0.0001, t);
      noteGain.gain.exponentialRampToValueAtTime(peak, t + 0.055);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, t + chord.duration);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.0001, t);
      overtoneGain.gain.exponentialRampToValueAtTime(peak * 0.14, t + 0.03);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, t + chord.duration * 0.55);

      osc.connect(noteGain);
      noteGain.connect(filter);

      overtone.connect(overtoneGain);
      overtoneGain.connect(filter);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + chord.duration + 0.1);
      overtone.stop(t + chord.duration * 0.65);
    });
  }

  public playChapterChime(chapterIndex: number): void {
    const chord = CHAPTER_CHORDS[chapterIndex] ?? CHAPTER_CHORDS[0];
    this.playChord(chord);
  }

  public playEnterChime(): void {
    this.playChord(ENTER_CHORD);
  }

  public mute(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);
  }

  public async unmuteAndPlay(chapterIndex: number): Promise<boolean> {
    const ok = await this.tryStartAmbient();
    if (ok) {
      this.playChapterChime(chapterIndex);
    }
    return ok;
  }

  public dispose(fadeOut = true, fadeDelaySeconds = 0): void {
    if (this.disposed) return;
    this.disposed = true;

    const ctx = this.ctx;
    if (!ctx) return;

    const closeAudio = () => {
      try {
        this.droneOscs.forEach((o) => {
          try { o.stop(); } catch { /* already stopped */ }
        });
        try { this.lfoOsc?.stop(); } catch { /* already stopped */ }
        try { this.noiseSource?.stop(); } catch { /* already stopped */ }
        void ctx.close();
      } catch {
        // Ignore teardown errors
      }
      this.ctx = null;
      this.masterGain = null;
      this.ambientGain = null;
      this.droneOscs = [];
      this.lfoOsc = null;
      this.noiseSource = null;
    };

    if (fadeOut && this.masterGain && ctx.state === 'running') {
      const startFadeAt = ctx.currentTime + Math.max(0, fadeDelaySeconds);
      this.masterGain.gain.cancelScheduledValues(startFadeAt);
      this.masterGain.gain.setTargetAtTime(0.0001, startFadeAt, 0.24);
      window.setTimeout(closeAudio, Math.round((fadeDelaySeconds + 1.0) * 1000));
    } else {
      closeAudio();
    }
  }
}
