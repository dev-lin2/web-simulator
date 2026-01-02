let ctx: AudioContext | null = null;

export function getAudio(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  return ctx!;
}

export async function resumeAudio() {
  try { const c = getAudio(); if (c.state === 'suspended') await c.resume(); } catch {}
}

export function playClick(volume = 0.08, freq = 440) {
  try {
    const c = getAudio();
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.07);
  } catch {}
}

