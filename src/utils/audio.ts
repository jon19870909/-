let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(params: {
  freq: number;
  endFreq?: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
  delay?: number;
}): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + (params.delay ?? 0);
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();
  osc.type = params.type ?? 'sine';
  osc.frequency.setValueAtTime(params.freq, now);
  if (params.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(params.endFreq, now + params.duration);
  }
  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.linearRampToValueAtTime(params.gain, now + 0.012);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + params.duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + params.duration + 0.02);
}

export function playTapSound(enabled: boolean): void {
  if (!enabled) return;
  playTone({ freq: 520, endFreq: 380, duration: 0.06, gain: 0.045, type: 'triangle' });
}

export function playPlaceSound(enabled: boolean): void {
  if (!enabled) return;
  playTone({ freq: 440, endFreq: 660, duration: 0.085, gain: 0.055, type: 'sine' });
}

export function playNoteSound(enabled: boolean): void {
  if (!enabled) return;
  playTone({ freq: 720, duration: 0.045, gain: 0.025, type: 'sine' });
}

export function playEraseSound(enabled: boolean): void {
  if (!enabled) return;
  playTone({ freq: 300, endFreq: 180, duration: 0.075, gain: 0.035, type: 'triangle' });
}

export function playErrorSound(enabled: boolean): void {
  if (!enabled) return;
  playTone({ freq: 195, endFreq: 145, duration: 0.16, gain: 0.065, type: 'sawtooth' });
}

export function playHintSound(enabled: boolean): void {
  if (!enabled) return;
  playTone({ freq: 587.33, duration: 0.14, gain: 0.045, type: 'sine' });
  playTone({ freq: 880, duration: 0.18, gain: 0.04, type: 'sine', delay: 0.08 });
}

export function playVictorySound(enabled: boolean): void {
  if (!enabled) return;
  // Soft pentatonic chime
  const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => {
    playTone({ freq: n, duration: 0.34, gain: 0.045, type: 'sine', delay: i * 0.085 });
  });
}
