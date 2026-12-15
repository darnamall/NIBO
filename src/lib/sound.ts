// Procedural Web Audio synthesizer for NIBO reactions & mini-games (zero external files)
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(freq: number, duration = 0.12, type: OscillatorType = 'sine', volume = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration + 0.02);
  } catch {
    // ignore audio block
  }
}

export function playNiboChirp(mood: 'happy' | 'curious' | 'excited' | 'sleep' | 'tap' | 'win' | 'miss') {
  switch (mood) {
    case 'happy':
      playTone(523.25, 0.09, 'sine', 0.07);
      setTimeout(() => playTone(659.25, 0.12, 'sine', 0.07), 85);
      break;
    case 'curious':
      playTone(440, 0.1, 'triangle', 0.06);
      setTimeout(() => playTone(587.33, 0.14, 'triangle', 0.06), 100);
      break;
    case 'excited':
      playTone(523.25, 0.07, 'sine', 0.07);
      setTimeout(() => playTone(659.25, 0.07, 'sine', 0.07), 70);
      setTimeout(() => playTone(783.99, 0.14, 'sine', 0.08), 140);
      break;
    case 'sleep':
      playTone(329.63, 0.18, 'sine', 0.04);
      setTimeout(() => playTone(261.63, 0.28, 'sine', 0.04), 160);
      break;
    case 'win':
      playTone(523.25, 0.1, 'triangle', 0.08);
      setTimeout(() => playTone(659.25, 0.1, 'triangle', 0.08), 90);
      setTimeout(() => playTone(783.99, 0.1, 'triangle', 0.08), 180);
      setTimeout(() => playTone(1046.5, 0.24, 'triangle', 0.09), 270);
      break;
    case 'miss':
      playTone(220, 0.18, 'sawtooth', 0.04);
      break;
    case 'tap':
    default:
      playTone(620, 0.06, 'sine', 0.05);
      break;
  }
}
