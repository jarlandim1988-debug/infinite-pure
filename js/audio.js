// Som do jogo: música, efeitos e narrador, cada um com seu volume. Usa os arquivos de audio/; enquanto um não chega, toca um sintetizador simples.
import { SOUNDS } from './sounds.js';
import { settings } from './settings.js';

let ctx, bus = null, noise; const clips = new Map(), lastAt = new Map();
function wake() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext ?? window.webkitAudioContext)(); const out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ctx.destination);
      bus = Object.fromEntries(['music', 'duck', 'sound', 'voice'].map(k => [k, ctx.createGain()])); bus.music.connect(bus.duck).connect(out); bus.sound.connect(out); bus.voice.connect(out);
      noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      volumes(); preload(COMMON); if (want) start(want);
    }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume();
  } catch {}
}
for (const k of ['pointerdown', 'pointerup', 'keydown', 'click']) addEventListener(k, wake, true); // no iPhone o som só liga depois de um toque
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
export function volumes() { if (!bus) return; const t = ctx.currentTime, curve = v => (v / 100) ** 1.6; bus.music.gain.setTargetAtTime(curve(settings.music) * 0.62, t, 0.05); bus.sound.gain.setTargetAtTime(curve(settings.sound), t, 0.05); bus.voice.gain.setTargetAtTime(curve(settings.voice) * 1.15, t, 0.05); }
const live = () => ctx && ctx.state === 'running';

// ---------- arquivos ----------
const COMMON = ['tick', 'ui_tap', 'ui_back', 'coin', 'correct', 'wrong', 'punch', 'dash', 'go', 'ready', 'v_3', 'v_2', 'v_1', 'v_ja', 'join', 'thud', 'fall', 'cheer', 'aww'];
export function preload(names) { for (const n of names) load(n); }
function load(name) {
  if (!SOUNDS[name] || !ctx) return null; let c = clips.get(name);
  if (!c) { c = { buf: null }; clips.set(name, c); c.ready = fetch(`audio/${SOUNDS[name][0]}`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then(b => c.buf = b, () => { c.dead = true; setTimeout(() => clips.delete(name), 20000); return null; }); }
  return c;
}
function playClip(name, to, { rate = 1, vol = 1, loop = false, at = 0 } = {}) {
  const c = load(name); if (!c?.buf) return null; const [, gain = 1, from = 0, end = 0] = SOUNDS[name], s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = c.buf; s.playbackRate.value = rate; g.gain.value = gain * vol; if (loop) { s.loop = true; if (end) { s.loopStart = from; s.loopEnd = end; } } s.connect(g).connect(to); s.start(ctx.currentTime + at, loop ? from : 0); return { s, g, vol: gain * vol };
}

// ---------- efeitos ----------
function tone(from, to, dur, type = 'square', vol = 0.08, wait = 0, dest = bus.sound) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + wait; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, to), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur); }
function hiss(dur, freq, vol = 0.12, wait = 0, type = 'bandpass', to = freq, dest = bus.sound) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + wait; s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * 0.3); s.stop(t + dur); }
const run = (list, step, dur, type, vol) => list.forEach((f, i) => tone(f, f, dur, type, vol, i * step));
// nome usado pelo jogo: [arquivo, sintetizador de reserva]
const SFX = {
  tick: ['tick', () => tone(700, 500, 0.05)], tap: ['ui_tap', () => tone(420, 620, 0.06, 'sine', 0.12)], back: ['ui_back', () => tone(520, 300, 0.08, 'sine', 0.12)], buy: ['ui_buy', () => run([880, 1175, 1568, 2093], 0.06, 0.14, 'triangle', 0.12)], no: ['ui_error', () => run([220, 180], 0.1, 0.14, 'triangle', 0.14)],
  unlock: ['ui_unlock', () => run([523, 659, 784, 1047, 1319, 1568], 0.06, 0.22, 'triangle', 0.1)], whoosh: ['ui_whoosh', () => hiss(0.22, 500, 0.1, 0, 'bandpass', 2400)], join: ['join', () => run([523, 784], 0.08, 0.14, 'triangle', 0.12)], leave: ['leave', () => run([523, 392], 0.1, 0.14, 'triangle', 0.1)], ready: ['ready', () => tone(1320, 1320, 0.25, 'sine', 0.14)],
  go: ['go', () => { tone(660, 1320, 0.16, 'sawtooth', 0.09); tone(880, 1760, 0.26, 'square', 0.06, 0.08); }], levelup: ['levelup', () => run([392, 523, 659, 784, 1047], 0.07, 0.2, 'square', 0.07)],
  moeda: ['coin', () => { tone(900, 900, 0.05); tone(1350, 1350, 0.1, 'square', 0.07, 0.05); }], falsa: ['coin_bad', () => tone(200, 70, 0.25, 'sawtooth')], hit: ['squash', () => tone(260, 40, 0.4, 'sawtooth', 0.12)], thud: ['thud', () => tone(120, 45, 0.12, 'triangle', 0.16)],
  punch: ['punch', () => { hiss(0.1, 900, 0.28); tone(210, 60, 0.14, 'triangle', 0.25); }], ouch: ['punch', () => { hiss(0.12, 600, 0.3); tone(170, 45, 0.2, 'triangle', 0.3); }], dash: ['dash', () => hiss(0.16, 700, 0.12, 0, 'bandpass', 3000)], jump: ['jump', () => tone(260, 620, 0.16, 'sine', 0.16)], fall: ['fall', () => tone(900, 140, 0.55, 'sine', 0.12)],
  splash: ['splash', () => hiss(0.4, 1800, 0.2, 0, 'lowpass', 300)], crash: ['plates', () => { hiss(0.25, 2400, 0.22); tone(180, 60, 0.2, 'sawtooth', 0.1); }], boom: ['boom', () => { tone(160, 25, 0.8, 'sawtooth', 0.2); hiss(0.7, 900, 0.3, 0, 'lowpass', 80); }], bomba: ['zap', () => run([880, 660, 880], 0.07, 0.08, 'square', 0.08)],
  good: ['correct', () => run([523, 659, 784], 0.08, 0.14, 'square', 0.07)], bad: ['wrong', () => run([330, 247], 0.13, 0.2, 'triangle', 0.14)], win: ['fanfare', () => run([523, 659, 784, 1047, 784, 1047], 0.12, 0.18, 'square', 0.08)], lose: ['trombone', () => run([311, 294, 277, 262], 0.2, 0.24, 'sawtooth', 0.06)],
  drum: ['drumroll', () => { for (let i = 0; i < 16; i++) hiss(0.05, 1800, 0.05 + i * 0.006, i * 0.05); }], cheer: ['cheer', () => hiss(0.9, 1500, 0.07, 0, 'bandpass', 2200)], aww: ['aww', () => tone(330, 220, 0.4, 'sine', 0.07)], turbo: ['boost', () => tone(180, 900, 0.35, 'sawtooth', 0.07)], boost: ['boost', () => tone(180, 900, 0.3, 'sawtooth', 0.06)],
  slip: ['slip', () => tone(1100, 260, 0.4, 'sine', 0.12)], zap: ['zap', () => { hiss(0.2, 4000, 0.2); tone(1800, 90, 0.25, 'sawtooth', 0.08); }], shield: ['shield', () => tone(300, 900, 0.35, 'sine', 0.12)], pop: ['pop', () => { hiss(0.06, 1200, 0.3); tone(500, 120, 0.06, 'square', 0.1); }], chop: ['chop', () => { hiss(0.07, 700, 0.3); tone(160, 70, 0.1, 'triangle', 0.25); }],
  splat: ['splat', () => hiss(0.16, 500, 0.25, 0, 'lowpass', 150)], plates: ['plates', () => { for (let i = 0; i < 6; i++) tone(1400 + i * 230, 900, 0.1, 'triangle', 0.08, i * 0.05); }], reel: ['reel', () => { for (let i = 0; i < 6; i++) tone(900, 800, 0.03, 'square', 0.05, i * 0.04); }], moo: ['moo', () => tone(190, 130, 0.5, 'sawtooth', 0.07)], piano: ['piano', () => run([131, 139, 185, 196], 0.01, 0.5, 'triangle', 0.12)], anvil: ['anvil', () => { tone(1700, 1650, 0.4, 'triangle', 0.12); tone(2530, 2500, 0.3, 'sine', 0.08); }],
  ...Object.fromEntries([392, 523, 659, 784].map((f, i) => ['nota' + i, [null, () => tone(f, f, 0.22, 'triangle', 0.16)]])),
};
export function sfx(name, { rate = 1, vol = 1 } = {}) {
  if (!live() || settings.sound <= 0) return; const s = SFX[name]; if (!s) return;
  const now = ctx.currentTime; if (now - (lastAt.get(name) ?? -1) < 0.045) return; lastAt.set(name, now);
  if (!(s[0] && playClip(s[0], bus.sound, { rate: rate * (0.96 + Math.random() * 0.08), vol })) && vol > 0.3) s[1]();
}
// Som do personagem (a voz de cada bicho)
export function cry(kind, vol = 0.9) { if (live() && !playClip('c_' + kind, bus.sound, { vol, rate: 0.95 + Math.random() * 0.1 })) sfx('join', { rate: 0.8 + kind * 0.06 }); }
// O que as arenas recebem: c.sfx.splash() e assim por diante
const SPECIAL = { engine, fuse: on => fuse(on), count: n => { sfx('tick', { vol: 1.2 }); voice(String(n)); }, start: () => { sfx('go'); voice('ja'); }, lastLap: () => { sfx('ready'); voice('ultimavolta'); } };
export const fx = new Proxy({}, { get: (_, name) => SPECIAL[name] ?? (() => sfx(name)) });
// Chiado do pavio enquanto a bomba está por perto
let wick = null;
function fuse(on) { if (!on || !live()) { if (wick) { try { wick.s.stop(); } catch {} wick = null; } return; } wick ??= playClip('fuse', bus.sound, { loop: true, vol: 0.7 }); }
export function hush() { engine(null); fuse(false); }
// Motor do kart: v de 0 a 1; null desliga
let motor = null;
function engine(v) {
  if (v == null || !live()) { if (motor) { try { motor.g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); motor.s.stop(ctx.currentTime + 0.4); } catch {} motor = null; } return; }
  if (!motor) { const c = playClip('kart', bus.sound, { loop: true, vol: 0.3 }); if (c) motor = c; else if (!SOUNDS.kart || clips.get('kart')?.dead) { const s = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; s.connect(f).connect(g).connect(bus.sound); g.gain.value = 0.0001; s.start(); motor = { s, g, osc: true, vol: 0.05 }; } if (!motor) return; }
  const t = ctx.currentTime; if (motor.osc) { motor.s.frequency.setTargetAtTime(52 + v * 95, t, 0.06); motor.g.gain.setTargetAtTime(0.03 + v * 0.03, t, 0.08); } else { motor.s.playbackRate.setTargetAtTime(0.7 + v * 0.75, t, 0.06); motor.g.gain.setTargetAtTime(motor.vol * (0.5 + v * 0.5), t, 0.08); }
}

// ---------- narrador ----------
let speaking = null;
export function voice(key, { late = 0.5 } = {}) {
  if (!live() || settings.voice <= 0) return; const name = 'v_' + key, c = load(name); if (!c) return; const asked = ctx.currentTime;
  const say = () => { if (!live() || ctx.currentTime - asked > late) return; try { speaking?.s.stop(); } catch {} speaking = playClip(name, bus.voice); if (!speaking) return; const d = clips.get(name).buf.duration, t = ctx.currentTime, g = bus.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.45, t, 0.04); g.setTargetAtTime(1, t + d, 0.25); };
  if (c.buf) say(); else c.ready.then(b => b && say());
}

// ---------- música ----------
let want = null, tune = null;
export function music(name, level = 1) { if (want?.name === name && want?.level === level) return; if (want?.name === name && name && tune) { want.level = level; tune.level(level); return; } want = name ? { name, level } : null; if (ctx) start(want); }
function start(w) {
  const t = ctx.currentTime; tune?.stop(); tune = null; if (!w) return; const key = 'music_' + w.name, g = ctx.createGain(); g.gain.value = 0.0001; g.connect(bus.music); g.gain.setTargetAtTime(w.level, t, 0.15);
  const mine = tune = { level: v => g.gain.setTargetAtTime(v, ctx.currentTime, 0.2), stop() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.12); clearInterval(mine.beat); setTimeout(() => { try { mine.clip?.s.stop(); } catch {} g.disconnect(); }, 900); } };
  const c = load(key), file = () => { if (tune !== mine) return; clearInterval(mine.beat); mine.clip = playClip(key, g, { loop: true }); for (const k of clips.keys()) if (k.startsWith('music_') && k !== key && k !== 'music_menu') clips.delete(k); }; // só duas músicas abertas por vez, para caber na memória do celular
  if (c?.buf) file(); else if (c) c.ready.then(b => { if (b) file(); else if (tune === mine) synth(mine, w.name, g); }); else synth(mine, w.name, g);
}
// Música de reserva: baixo, acordes, melodia e bateria a partir de poucas notas.
const TUNES = { menu: [112, [[48, 0], [45, 1], [41, 0], [43, 0]], 'x..x..x.', [0, 2, 4, 2, 5, 4, 2, 1]], action1: [138, [[45, 1], [41, 0], [48, 0], [43, 0]], 'x.x.x.x.', [4, 4, 2, 4, 5, 4, 2, 0]], action2: [150, [[40, 1], [43, 0], [45, 1], [47, 0]], 'x.xxx.x.', [0, 0, 3, 2, 0, 5, 4, 2]], brain: [98, [[45, 1], [45, 1], [41, 0], [40, 0]], 'x...x...', [0, 2, 1, 2, 4, 2, 1, 0]], race: [160, [[45, 1], [48, 0], [43, 0], [50, 1]], 'xxxxxxxx', [4, 2, 4, 5, 7, 5, 4, 2]], podium: [122, [[48, 0], [53, 0], [55, 0], [48, 0]], 'x..x..x.', [7, 5, 4, 5, 7, 7, 5, 4]] };
function synth(mine, name, out) {
  const [bpm, chords, bass, tune1] = TUNES[name] ?? TUNES.menu, step = 30 / bpm, hz = n => 440 * 2 ** ((n - 69) / 12), scale = [0, 2, 4, 7, 9, 12, 14, 16]; let i = 0, next = ctx.currentTime + 0.1;
  const note = (n, dur, type, vol, at) => tone(hz(n), hz(n), dur, type, vol, at - ctx.currentTime, out);
  mine.beat = setInterval(() => {
    if (!live()) { next = ctx.currentTime + 0.1; return; }
    while (next < ctx.currentTime + 0.35) {
      const s = i % 8, bar = Math.floor(i / 8), [root, minor] = chords[bar % 4], at = Math.max(next, ctx.currentTime + 0.005), w = at - ctx.currentTime;
      if (bass[s] === 'x') note(root - 12 + (s === 6 ? 7 : 0), step * 1.5, 'triangle', 0.34, at);
      if (s % 2) for (const k of [0, minor ? 3 : 4, 7]) note(root + 12 + k, step * 0.7, 'triangle', 0.05, at);
      if (bar % 8 > 1 && (s % 2 === 0 || bar % 2)) note(root + 24 + (minor && scale[tune1[s]] === 4 ? 3 : scale[tune1[(s + bar) % 8]]), step * 0.9, 'square', 0.035, at);
      if (s % 4 === 0) tone(130, 42, 0.14, 'sine', 0.5, w, out); if (s % 4 === 2) hiss(0.1, 1800, 0.14, w, 'bandpass', 1500, out); hiss(0.03, 8000, 0.045, w, 'highpass', 8000, out);
      i++; next += step;
    }
  }, 90);
}
