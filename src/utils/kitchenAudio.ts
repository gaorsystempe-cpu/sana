// Lightweight Web Audio API service bell for incoming kitchen orders.

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

export function unlockKitchenAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {
      // Ignore autoplay errors until a real user gesture occurs
    });
  }
}

export function playKitchenBell(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const scheduleChime = () => {
    const now = ctx.currentTime;

    // Classic double-chime kitchen service bell (warm, bright, non-harsh)
    const strike = (freq: number, startOffset: number, duration: number, peakGain: number) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2.0, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      overtoneGain.gain.setValueAtTime(0.0001, now + startOffset);
      overtoneGain.gain.exponentialRampToValueAtTime(peakGain * 0.22, now + startOffset + 0.01);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration * 0.45);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + startOffset);
      overtone.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.05);
      overtone.stop(now + startOffset + duration + 0.05);
    };

    strike(880, 0, 0.55, 0.22); // A5
    strike(1318.5, 0.16, 0.75, 0.2); // E6
  };

  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running') {
          scheduleChime();
        }
      })
      .catch(() => {
        // Still blocked until user interacts
      });
    return;
  }

  scheduleChime();
}
