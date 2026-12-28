// Mais minigames. Mesma receita de games.js: estado, update, snap (o que os amigos veem) e result.
import { rng, DURATION } from './rules.js';
import { W, clamp, FIELD, movePlayer, spot, mix, choose, quiz } from './kit.js';
import { CAPITALS, WORDS, INKS } from './words.js';

const secs = t => Math.round(t * 100) / 100;

// Bolas gigantes atravessam a arena.
export function bolas(round) {
  const { seed, speed, mods } = round, rand = rng(seed), balls = [], v = 400 * Math.sqrt(speed);
  for (let t = 0.3; t < DURATION.bolas - 1.2; t += (0.58 + rand() * 0.25) / Math.sqrt(speed)) { const dir = Math.floor(rand() * 4), side = dir < 2; balls.push({ t, dir, lane: 60 + rand() * ((side ? FIELD.h : FIELD.w) - 120), r: 62 + rand() * 26 }); }
  const g = {
    p: spot(round), balls, t: 0, done: false, dead: false, v,
    at(b) { const s = -330 + (g.t - b.t) * v; return b.dir === 0 ? [s, b.lane] : b.dir === 1 ? [FIELD.w - s, b.lane] : b.dir === 2 ? [b.lane, s] : [b.lane, FIELD.h - s]; },
    live: b => g.t >= b.t && (g.t - b.t) * v < (b.dir < 2 ? FIELD.w : FIELD.h) + 660,
    update(dt, input) {
      if (g.done) return;
      g.t += dt; movePlayer(g.p, input, dt, { max: 560, mods });
      for (const b of balls) if (g.live(b)) { const [x, y] = g.at(b); if (Math.hypot(x - g.p.x, y - g.p.y) < b.r + g.p.r * 0.55) { g.dead = g.done = true; return; } }
      if (g.t >= DURATION.bolas) g.done = true;
    },
    snap: () => [Math.round(g.p.x), Math.round(g.p.y), +g.dead], result: () => ({ score: secs(g.t), failed: g.dead }),
  };
  return g;
}

// Pegue o presente e leve até a casa que está acesa.
export const HOUSES = [[90, 90], [910, 90], [90, 670], [910, 670]];
export function entrega(round) {
  const { seed, mods, speed } = round, rand = rng(seed), jobs = Array.from({ length: 40 }, () => ({ x: 300 + rand() * 400, y: 230 + rand() * 300, house: Math.floor(rand() * 4) }));
  const g = {
    p: spot(round), t: 0, done: false, n: 0, carry: false, need: 3, event: null, get job() { return jobs[g.n]; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null; movePlayer(g.p, input, dt, { max: 620 * Math.sqrt(speed), mods }); const j = g.job, [hx, hy] = HOUSES[j.house];
      if (!g.carry && Math.hypot(j.x - g.p.x, j.y - g.p.y) < 75) { g.carry = true; g.event = 'tap'; } else if (g.carry && Math.hypot(hx - g.p.x, hy - g.p.y) < 105) { g.carry = false; g.n++; g.event = 'moeda'; }
      if (g.t >= DURATION.entrega) g.done = true;
    },
    snap: () => [Math.round(g.p.x), Math.round(g.p.y), g.n, +g.carry], result: () => ({ score: g.n, failed: g.n < g.need }),
  };
  return g;
}

// Ache a saída. O labirinto é igual para todos.
export const MAZE = { c: 7, r: 5 };
export function labirinto(round) {
  const { seed, mods, speed } = round, rand = rng(seed), { c, r } = MAZE, cw = FIELD.w / c, ch = FIELD.h / r, open = new Set(), seen = new Set([0]), key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
  const near = i => [[i % c > 0, i - 1], [i % c < c - 1, i + 1], [i >= c, i - c], [i < c * (r - 1), i + c]].filter(q => q[0]).map(q => q[1]);
  for (const path = [0]; path.length;) { const i = path.at(-1), next = near(i).filter(n => !seen.has(n)); if (!next.length) { path.pop(); continue; } const n = next[Math.floor(rand() * next.length)]; seen.add(n); open.add(key(i, n)); path.push(n); }
  for (let k = 0; k < 3; k++) { const i = Math.floor(rand() * c * r), n = near(i); open.add(key(i, n[Math.floor(rand() * n.length)])); } // alguns atalhos
  const from = Math.floor(rand() * r) * c, exit = Math.floor(rand() * r) * c + c - 1, walls = [], T = 9;
  for (let i = 0; i < c * r; i++) { const x = i % c, y = Math.floor(i / c); if (x < c - 1 && !open.has(key(i, i + 1))) walls.push([(x + 1) * cw - T, y * ch - T, (x + 1) * cw + T, (y + 1) * ch + T]); if (y < r - 1 && !open.has(key(i, i + c))) walls.push([x * cw - T, (y + 1) * ch - T, (x + 1) * cw + T, (y + 1) * ch + T]); }
  const p = { ...spot(round), x: cw / 2 + ((round.slot ?? 0) % 3 - 1) * 14, y: (Math.floor(from / c) + 0.5) * ch, r: 30 };
  const g = {
    p, t: 0, done: false, walls, exit, finish: null, center: i => [(i % c + 0.5) * cw, (Math.floor(i / c) + 0.5) * ch], cell: () => Math.floor(p.y / ch) * c + Math.floor(p.x / cw),
    route() { const back = new Map([[exit, exit]]), q = [exit]; while (q.length) { const i = q.shift(); for (const n of near(i)) if (!back.has(n) && open.has(key(i, n))) { back.set(n, i); q.push(n); } } return back.get(g.cell()); },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; movePlayer(p, input, dt, { max: 430 * Math.sqrt(speed), mods });
      for (const [a, b, e, d] of walls) { const x = clamp(p.x, a, e), y = clamp(p.y, b, d), dx = p.x - x, dy = p.y - y, l = Math.hypot(dx, dy); if (l < p.r && l > 0) { p.x = x + dx / l * p.r; p.y = y + dy / l * p.r; } }
      const [x, y] = g.center(exit); if (Math.hypot(p.x - x, p.y - y) < 50) { g.finish = g.t; g.done = true; }
      if (g.t >= DURATION.labirinto) g.done = true;
    },
    snap: () => [Math.round(p.x), Math.round(p.y), 0, +(g.finish != null)], result: () => g.finish != null ? { score: secs(1000 - g.finish), failed: false } : { score: 0, failed: true },
  };
  return g;
}

// Aperte para subir e passe pelos vãos.
export function voa({ seed, speed }) {
  const rand = rng(seed), run = 400 * speed, gates = []; let mid = 500;
  for (let t = 0.2; t < DURATION.voa - 2; t += 1.75 / speed) { mid = clamp(mid + (rand() - 0.5) * 460, 250, 760); gates.push({ t, mid }); }
  const g = {
    t: 0, done: false, dead: false, x: 260, y: 520, vy: 0, gates, gap: 185, bx: b => W + 120 - (g.t - b.t) * run,
    update(dt, input) {
      if (g.done) return;
      g.t += dt; if (input.presses) g.vy = 620; g.vy -= 1750 * dt; g.y = Math.min(960, g.y + g.vy * dt); if (g.y >= 960) g.vy = Math.min(0, g.vy);
      if (g.y < 40 || gates.some(b => g.t >= b.t && Math.abs(g.bx(b) - g.x) < 92 && Math.abs(g.y - b.mid) > g.gap - 42)) { g.dead = g.done = true; return; }
      if (g.t >= DURATION.voa) g.done = true;
    },
    snap: () => [Math.round(g.y), +g.dead], result: () => ({ score: secs(g.t), failed: g.dead }),
  };
  return g;
}

// Solte cada bloco em cima do outro.
export function torre({ seed, speed }) {
  const rand = rng(seed), g = {
    t: 0, done: false, floors: [{ x: 0, w: 300 }], a: rand() * 6, need: 5, event: null, fell: false, cut: null, wait: 0,
    get w() { return g.floors.at(-1).w; }, get x() { return Math.sin(g.a) * 330; }, get high() { return g.floors.length - 1; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null; g.cut = null; g.wait -= dt; g.a += dt * (1.9 + g.high * 0.09) * speed;
      if (input.presses && g.wait <= 0) {
        const top = g.floors.at(-1), d = g.x - top.x, w = top.w - Math.abs(d); g.wait = 0.22;
        if (w <= 8) { g.fell = g.done = true; g.event = 'falsa'; return; }
        const good = Math.abs(d) < 16; g.floors.push(good ? { x: top.x, w: top.w, good } : { x: top.x + d / 2, w }); g.cut = good ? 0 : d; g.event = good ? 'moeda' : 'thud'; g.a += 1.5;
      }
      if (g.t >= DURATION.torre) g.done = true;
    },
    snap: () => [g.high, +g.fell], result: () => ({ score: g.high, failed: g.high < g.need }),
  };
  return g;
}

// Uma barra gira no meio da roda: pule quando ela passar.
export function giragira({ seed, speed, slot = 0, slots = 1 }) {
  const rand = rng(seed), segs = [], me = Math.PI / 2 + slot / slots * Math.PI * 2, air = 0.6;
  for (let t = 0, a = rand() * 6, k = 0; t < DURATION.giragira; k++) { const w = (1.5 + k * 0.28 + rand() * 0.5) * speed ** 0.6, d = 1.8 + rand() * 1.4; segs.push({ t, a, w }); a += w * d; t += d; }
  const g = {
    t: 0, done: false, dead: false, y: 0, jumpAt: null, want: 0, me, angle: t => { const s = segs.findLast(s => s.t <= t) ?? segs[0]; return s.a + s.w * (t - s.t); }, rate: t => (segs.findLast(s => s.t <= t) ?? segs[0]).w,
    // quanto falta (em ângulo) para o próximo braço chegar em mim
    left: () => { const d = (g.me - g.angle(g.t)) % Math.PI; return d < 0 ? d + Math.PI : d; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.want = input.presses ? 0.1 : g.want - dt; if (g.jumpAt == null && g.want > 0) { g.jumpAt = g.t; g.want = 0; }
      if (g.jumpAt != null) { const k = (g.t - g.jumpAt) / air; g.y = k >= 1 ? 0 : 170 * 4 * k * (1 - k); if (k >= 1) g.jumpAt = null; }
      const d = g.left(); if (g.t > 1 && Math.min(d, Math.PI - d) < 0.075 && g.y < 48) { g.dead = g.done = true; return; }
      if (g.t >= DURATION.giragira) g.done = true;
    },
    snap: () => [Math.round(g.y), +g.dead], result: () => ({ score: secs(g.t), failed: g.dead }),
  };
  return g;
}

// Encha o máximo sem estourar, três vezes.
export function balao({ seed, speed }) {
  const rand = rng(seed), tops = [0, 1, 2].map(() => 0.7 + rand() * 0.5), g = {
    t: 0, done: false, n: 0, size: 0, total: 0, last: null, wait: 0, left: 3.8, need: 120, event: null, get full() { return g.size / (tops[g.n] ?? 1); },
    bank(points) { g.last = points; g.total += points; g.n++; g.wait = 0.75; g.left = 3.8; g.event = points ? 'moeda' : 'hit'; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null;
      if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0) { g.size = 0; if (g.n === 3) g.done = true; } return; }
      g.left -= dt;
      if (input.hold) { g.size += dt * 0.5 * speed; if (g.full >= 1) return g.bank(0); } else if (g.size > 0.04) return g.bank(Math.round(g.full * 100));
      if (g.left <= 0) g.bank(Math.round(g.full * 100));
    },
    snap: () => [g.n, Math.round(g.size * 100), g.total], result: () => ({ score: g.total, failed: g.total < g.need }),
  };
  return g;
}

// Puxe só quando a boia afundar de verdade.
export function pescaria({ seed, speed }) {
  const rand = rng(seed), bites = [], open = 0.75 / Math.sqrt(speed);
  for (let t = 1.1; t < DURATION.pescaria - 1; t += (0.95 + rand() * 1.1) / Math.sqrt(speed) + 0.35) bites.push({ t, fake: rand() < 0.36, kind: Math.floor(rand() * 3), got: false });
  const g = {
    t: 0, done: false, found: 0, need: 3, bites, open, stun: 0, event: null, pull: -9, get bite() { return bites.find(b => g.t >= b.t && g.t < b.t + (b.fake ? 0.3 : open) && !b.got) ?? null; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null; g.stun = Math.max(0, g.stun - dt);
      if (input.presses && !g.stun) { const b = g.bite; g.pull = g.t; if (b && !b.fake) { b.got = true; g.found++; g.event = 'moeda'; } else { g.stun = 0.9; g.event = 'falsa'; } }
      if (g.t >= DURATION.pescaria) g.done = true;
    },
    snap: () => [g.found], result: () => ({ score: g.found, failed: g.found < g.need }),
  };
  return g;
}

// Corte do lado que não tem galho.
export function lenhador({ seed, speed }) {
  const rand = rng(seed), logs = [0, 0]; while (logs.length < 200) { const last = logs.at(-1); logs.push(last ? (rand() < 0.45 ? last : 0) : rand() < 0.68 ? (rand() < 0.5 ? -1 : 1) : 0); }
  const g = {
    t: 0, done: false, n: 0, side: -1, logs, need: Math.round(14 * speed), stun: 0, at: -9, event: null,
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null; g.stun = Math.max(0, g.stun - dt);
      const s = input.navX; if (s && !g.stun) {
        g.side = s; g.at = g.t;
        if (logs[g.n] === s) { g.stun = 1; g.event = 'falsa'; logs[g.n] = 0; }
        else { g.n++; g.event = 'thud'; if (logs[g.n] === s) { g.stun = 1; g.event = 'falsa'; logs[g.n] = 0; } }
      }
      if (g.t >= DURATION.lenhador) g.done = true;
    },
    snap: () => [g.n, g.side, +(g.stun > 0)], result: () => ({ score: g.n, failed: g.n < g.need }),
  };
  return g;
}

export function cortrocada({ seed }) {
  const rand = rng(seed); return quiz(DURATION.cortrocada, 4, () => { const [a, b, ...rest] = mix(INKS, rand); return { word: a[0], ink: b[1], right: b[0], options: mix([a[0], b[0], rest[0][0], rest[1][0]], rand) }; });
}
export function capitais({ seed, speed }) {
  const rand = rng(seed), pool = CAPITALS.slice(0, Math.min(CAPITALS.length, Math.round(18 + (speed - 1) * 40))), deck = mix(pool, rand); let n = 0;
  return quiz(DURATION.capitais, 3, () => { const [place, right] = deck[n++ % deck.length]; return { place, right, options: mix([right, ...mix(pool.filter(c => c[1] !== right), rand).slice(0, 3).map(c => c[1])], rand) }; });
}
export function letra({ seed }) {
  const rand = rng(seed), deck = mix(WORDS, rand); let n = 0;
  return quiz(DURATION.letra, 3, () => { const word = deck[n++ % deck.length], i = 1 + Math.floor(rand() * (word.length - 2)), right = word[i], vowel = 'AEIOU'.includes(right), pool = [...(vowel ? 'AEIOU' : 'BCDFGLMNPRSTVXZ')].filter(c => c !== right); return { word, text: word.slice(0, i) + '_' + word.slice(i + 1), right, options: mix([right, ...mix(pool, rand).slice(0, 3)], rand) }; });
}

// Siga o copo que esconde a bolinha.
export function copos({ seed, speed }) {
  const rand = rng(seed), step = 0.46 / speed ** 0.8, g = {
    t: 0, done: false, found: 0, need: 2, cycle: -1, from: 0, ball: 0, swaps: [], sel: 0, keys: false, pick: null, right: null, pickAt: 0, event: null, step, show: 1.1,
    deal() { g.cycle++; g.from = g.t; g.pick = null; g.ball = Math.floor(rand() * 3); g.swaps = Array.from({ length: 3 + g.cycle * 2 }, () => [[0, 1], [1, 2], [0, 2]][Math.floor(rand() * 3)]); g.right = g.swaps.reduce((b, [x, y]) => b === x ? y : b === y ? x : b, g.ball); },
    get k() { return (g.t - g.from - g.show) / step; }, get asking() { return g.k >= g.swaps.length; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null; const i = choose(g, input, 3, 3);
      if (g.pick != null) { if (g.t > g.pickAt + 1) g.deal(); } else if (g.asking && i != null) { g.pick = i; g.pickAt = g.t; const ok = i === g.right; g.found += ok; g.event = ok ? 'moeda' : 'falsa'; }
      if (g.t >= DURATION.copos) g.done = true;
    },
    snap: () => [g.found], result: () => ({ score: g.found, failed: g.found < g.need }),
  };
  g.deal(); return g;
}

// 0 esquerda, 1 baixo, 2 cima, 3 direita
export function danca({ seed, speed }) {
  const rand = rng(seed), beat = 0.62 / Math.sqrt(speed), notes = []; for (let t = 1.7; t < DURATION.danca - 0.5; t += beat * (rand() < 0.22 ? 0.5 : 1)) { let d; do d = Math.floor(rand() * 4); while (d === notes.at(-1)?.d && rand() < 0.7); notes.push({ t, d, state: 0 }); }
  const g = {
    t: 0, done: false, found: 0, need: Math.ceil(notes.length * 0.45), notes, last: -1, lastAt: -9, event: null, good: false,
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null; const d = input.navX < 0 ? 0 : input.navX > 0 ? 3 : input.navY > 0 ? 1 : input.navY < 0 ? 2 : -1;
      for (const n of notes) if (!n.state && g.t > n.t + 0.17) n.state = 2;
      if (d >= 0) { const n = notes.find(n => !n.state && Math.abs(n.t - g.t) <= 0.17); g.last = d; g.lastAt = g.t; g.good = !!n && n.d === d; if (n) n.state = g.good ? 1 : 2; if (g.good) { g.found++; g.event = 'nota' + d; } else g.event = 'tick'; }
      if (g.t >= DURATION.danca) g.done = true;
    },
    snap: () => [g.found, g.last], result: () => ({ score: g.found, failed: g.found < g.need }),
  };
  return g;
}

// Pare o relógio no segundo pedido; ele some no caminho.
export function crono({ seed, speed }) {
  const rand = rng(seed), goal = 4 + Math.floor(rand() * 5), g = {
    t: 0, done: false, goal, hide: 1.8 / speed, err: null,
    update(dt, input) { if (g.done) return; if (input.presses && g.t > 0.5) { g.err = Math.round((g.t - goal) * 1000); g.done = true; return; } g.t += dt; if (g.t >= goal + 2.5) g.done = true; },
    snap: () => [g.err == null ? +g.done * 2 : Math.abs(g.err) <= 800 ? 1 : 2], result: () => ({ score: g.err == null ? -9999 : -Math.abs(g.err), failed: g.err == null || Math.abs(g.err) > 800 }),
  };
  return g;
}
