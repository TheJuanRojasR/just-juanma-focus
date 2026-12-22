let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {
      // Autoplay restriction before user interaction
    });
  }
  return audioCtx;
}

export function playChime(type: 'focusEnd' | 'breakEnd', volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const safeVol = Math.max(0, Math.min(1, volume)) * 0.22;
  if (safeVol <= 0.001) return;

  const now = ctx.currentTime;
  const notes =
    type === 'focusEnd'
      ? [
          { freq: 523.25, delay: 0, duration: 0.7 }, // C5
          { freq: 659.25, delay: 0.18, duration: 0.9 }, // E5
          { freq: 783.99, delay: 0.36, duration: 1.2 }, // G5
        ]
      : [
          { freq: 659.25, delay: 0, duration: 0.6 }, // E5
          { freq: 523.25, delay: 0.2, duration: 1.0 }, // C5
        ];

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note.freq, now + note.delay);

    gain.gain.setValueAtTime(0.0001, now + note.delay);
    gain.gain.exponentialRampToValueAtTime(safeVol, now + note.delay + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + note.delay);
    osc.stop(now + note.delay + note.duration + 0.05);
  }
}
