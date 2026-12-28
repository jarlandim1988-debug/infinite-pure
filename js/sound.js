let ctx, muted = false, volume = 1;
export const setVolume = v => { volume = v; };
try { muted = localStorage.getItem('ip-mudo') === '1'; } catch {}
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; try { localStorage.setItem('ip-mudo', muted ? '1' : '0'); } catch {} return muted; }
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
function wake() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch {} }

function tone(from, to, dur, type = 'square', vol = 0.08, wait = 0) {
  vol *= volume;
  if (muted || vol < 0.002 || !ctx || ctx.state !== 'running') return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + wait;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
export const sfx = {
  tick: () => tone(700, 500, 0.05),
  order: () => { tone(220, 440, 0.12, 'sawtooth'); tone(440, 880, 0.2, 'sawtooth', 0.08, 0.1); },
  tap: () => tone(300, 160, 0.06, 'square', 0.05),
  moeda: () => { tone(900, 900, 0.05); tone(1350, 1350, 0.1, 'square', 0.07, 0.05); },
  falsa: () => tone(200, 70, 0.25, 'sawtooth'),
  hit: () => tone(260, 40, 0.4, 'sawtooth', 0.12),
  boom: () => { tone(160, 25, 0.8, 'sawtooth', 0.2); tone(90, 20, 0.9, 'square', 0.15); },
  thud: () => tone(120, 45, 0.1, 'triangle', 0.09),
  ...Object.fromEntries([392, 523, 659, 784].map((f, i) => ['nota' + i, () => tone(f, f, 0.22, 'triangle', 0.13)])),
  turbo: () => { tone(180, 900, 0.35, 'sawtooth', 0.07); },
  good: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.12, 'square', 0.07, i * 0.08)),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'square', 0.08, i * 0.12)),
};
