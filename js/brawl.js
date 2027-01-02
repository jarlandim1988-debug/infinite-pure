// Jogos de empurrão: todo mundo no mesmo chão, e cair tira do jogo (ou atrasa).
import { rng, shuffle, DURATION } from './rules.js';
import { body, walk, punched, where, clamp, FIELD } from './kit.js';

const secs = t => Math.round(t * 100) / 100, TAU = Math.PI * 2;
const ramp = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const ring = (slot, slots, r, cx = FIELD.w / 2, cy = FIELD.h / 2) => ({ x: cx + Math.cos(slot / slots * TAU) * (slots > 1 ? r : 0), y: cy + Math.sin(slot / slots * TAU) * (slots > 1 ? r : 0), r: 42 });
const base = (round, at, more) => {
  const g = {
    t: 0, done: false, dead: false, color: round.color ?? 0, p: body(round, at), rivals: [], hits: [], out: [], event: null, pend: null, drop: false, air: 0,
    hit: m => punched(g, m), act() {},
    snap: () => where(g), result: () => ({ score: secs(g.t), failed: g.dead }),
  };
  return Object.defineProperties(g, Object.getOwnPropertyDescriptors(more(g)));
};
// Sem chão embaixo, cai. Um instante de tolerância deixa correr pela beirada.
function falls(g, dt, ground) {
  const p = g.p;
  if (g.drop) { p.vz -= 2600 * dt; p.z += p.vz * dt; p.x += (p.vx * 0.5 + p.kx) * dt; p.y += (p.vy * 0.5 + p.ky) * dt; return p.z < -520; }
  g.air = ground || p.z > 0 || p.dash > 0 ? 0 : g.air + dt;
  if (g.air > 0.075) { g.drop = true; p.z = Math.min(p.z, -1); p.vz = -60; g.event = 'fall'; }
  return false;
}

// Uma ilha que encolhe, anda e gira. O último em cima vence.
export function empurra(round) {
  const { seed, speed, slot = 0, slots = 1 } = round, rand = rng(seed), turn = rand() < 0.5 ? -1 : 1, a = rand() * TAU, b = rand() * TAU;
  return base(round, ring(slot, slots, 250), g => ({
    radius: t => 440 - 120 * ramp(t, 5, 11) - 110 * ramp(t, 15, 21) - 95 * ramp(t, 25, 33),
    center: t => { const k = 150 * ramp(t, 7, 15); return { x: FIELD.w / 2 + Math.sin(t * 0.6 * speed + a) * k, y: FIELD.h / 2 + Math.cos(t * 0.47 * speed + b) * k * 0.7 }; },
    spin: t => turn * 0.55 * ramp(t, 13, 18) * (1 + 0.6 * Math.sin(t * 0.5)),
    shrinking: t => [5, 15, 25].some(s => t > s - 1.2 && t < s + 6),
    update(dt, input) {
      if (g.done) return;
      const p = g.p, c0 = g.center(g.t); g.t += dt; g.event = null; const c = g.center(g.t), w = g.spin(g.t) * dt;
      if (g.drop) { if (falls(g, dt)) g.dead = g.done = true; return; }
      if (p.z <= 0) { const x = p.x - c0.x, y = p.y - c0.y; p.x = c.x + x * Math.cos(w) - y * Math.sin(w); p.y = c.y + x * Math.sin(w) + y * Math.cos(w); } // o chão leva você junto
      walk(g, input, dt, { max: 520, grip: 11, walls: null });
      falls(g, dt, Math.hypot(p.x - c.x, p.y - c.y) < g.radius(g.t) + 8);
      if (g.t >= DURATION.empurra) g.done = true;
    },
  }));
}

// Cada placa cai um instante depois de alguém pisar. São três andares: caiu do último, saiu.
export const FLOOR = { c: 9, r: 7, size: 108, fuse: 0.55, levels: 3, high: 330 };
export function chaocai(round) {
  const { seed, speed, slot = 0, slots = 1 } = round, rand = rng(seed), { c, r, size, fuse, levels, high } = FLOOR, left = (FIELD.w - c * size) / 2, top = (FIELD.h - r * size) / 2, n = c * r;
  const tiles = Array(n * levels).fill(null), mid = i => ({ x: left + (i % n % c + 0.5) * size, y: top + (Math.floor(i % n / c) + 0.5) * size });
  // depois de um tempo o chão também cai sozinho, de fora para dentro
  const far = Array.from({ length: n }, (_, i) => ({ i, d: Math.hypot((i % c - (c - 1) / 2) / c, (Math.floor(i / c) - (r - 1) / 2) / r) + rand() * 0.16 })).sort((p, q) => q.d - p.d).map(({ i }, k) => ({ i, t: 13 + k * 0.4 / speed }));
  return base(round, ring(slot, slots, 240), g => ({
    tiles, mid, next: 0, level: 0,
    tile: (x, y, level = g.level) => { const i = Math.floor((x - left) / size), j = Math.floor((y - top) / size); return i < 0 || j < 0 || i >= c || j >= r ? -1 : level * n + j * c + i; },
    gone: i => tiles[i] != null && g.t > tiles[i] + fuse,
    solid: (x, y, level = g.level) => level < levels && [[0, 0], [-16, 0], [16, 0], [0, -16], [0, 16]].some(([a, b]) => { const i = g.tile(x + a, y + b, level); return i >= 0 && !g.gone(i); }),
    act({ d }) { if (d[0] === 1 && tiles[d[1]] === null) tiles[d[1]] = g.t; },
    update(dt, input) {
      if (g.done) return;
      const p = g.p; g.t += dt; g.event = null;
      while (far[g.next]?.t <= g.t) { const { i } = far[g.next++]; for (let l = 0; l < levels; l++) tiles[l * n + i] ??= g.t; }
      if (g.drop) {
        falls(g, dt);
        if (p.z < -high) { g.level++; p.z += high; if (g.solid(p.x, p.y)) { g.drop = false; g.air = 0; p.z = p.vz = 0; p.stun = 0.12; g.event = 'thud'; } } // aterrissou no andar de baixo, ou achou um buraco nele também
        if (g.level >= levels) { g.level = levels; g.dead = g.done = true; }
        return;
      }
      walk(g, input, dt, { max: 470, grip: 16, walls: null, rivals: g.rivals.filter(o => o.extra === g.level) });
      const i = g.tile(p.x, p.y); if (i >= 0 && tiles[i] === null && p.z <= 0 && g.t > 1.2) { tiles[i] = g.t; g.out.push([1, i]); g.event ??= 'step'; }
      falls(g, dt, g.solid(p.x, p.y));
      if (g.t >= DURATION.chaocai) g.done = true;
    },
    snap: () => where(g, g.level),
  }));
}

// Pega-pega com bomba: quem está com ela encosta em alguém para passar.
export const PILLARS = [[290, 240], [710, 240], [290, 520], [710, 520]].map(([x, y]) => ({ x, y, r: 56 }));
export function pegabomba(round) {
  const { slot = 0, slots = 1, speed } = round;
  return base(round, ring(slot, slots, 190), g => ({
    holder: null, seq: 0, since: 0, boom: null, sent: null, passed: null,
    get mine() { return g.holder === g.color; },
    bomb(m) { g.holder = m.color; g.seq = m.seq; g.since = g.t; g.fresh = m.fresh ? g.t : g.fresh; if (g.mine && !g.done) { g.p.stun = 0.45; g.p.vx = g.p.vy = 0; g.pend = 'bomba'; } },
    explode(color) { g.boom = { color, at: g.t }; g.holder = null; if (color === g.color) g.dead = g.done = true; },
    update(dt, input) {
      if (g.done) return;
      const p = g.p; g.t += dt; g.event = null;
      walk(g, input, dt, { max: (g.mine ? 655 : 575) * Math.sqrt(speed), grip: 15 });
      for (const q of PILLARS) { const dx = p.x - q.x, dy = p.y - q.y, l = Math.hypot(dx, dy), min = q.r + p.r * 0.8; if (l < min && l > 0) { p.x = q.x + dx / l * min; p.y = q.y + dy / l * min; } }
      if (g.mine && g.t > g.since + 0.45 && g.sent !== g.seq) { const o = g.rivals.find(o => o.state < 3 && Math.hypot(o.x - p.x, o.y - p.y) < p.r * 2 + 14); if (o) { g.sent = g.seq; g.passed = { seq: g.seq, to: o.color }; g.event = 'punch'; } }
      if (g.sent === g.seq && g.mine && g.t > g.since + 1.6) g.sent = null; // o aviso se perdeu: tenta de novo
      if (g.t >= DURATION.pegabomba) g.done = true;
    },
  }));
}

// Corrida a pé com obstáculos. Cair só faz voltar ao começo do trecho.
export const LANE = { half: 380, section: 580, start: 330, end: 300 };
export const PARTS = ['barras', 'pistoes', 'vaos', 'gelo', 'esteiras', 'bolas', 'portas'];
export function pista(round) {
  const { seed, speed, slot = 0, slots = 1 } = round, rand = rng(seed), { half, section, start, end } = LANE, kinds = shuffle(PARTS, rand), goal = start + kinds.length * section + 60;
  const parts = kinds.map((kind, k) => {
    const y = start + k * section, s = { kind, y, end: y + section, k }, flip = rand() < 0.5 ? -1 : 1;
    if (kind === 'barras') s.hubs = [[330, 170], [670, 410]].map(([x, d], i) => ({ x: flip > 0 ? x : 1000 - x, y: y + d, len: 300, w: (i ? -1 : 1) * flip * (1.7 + rand() * 0.4) * speed ** 0.5, a: rand() * TAU }));
    if (kind === 'pistoes') s.rams = [120, 290, 460].map((d, i) => ({ y: y + d, side: i % 2 ? flip : -flip, phase: rand() * 2, every: 1.9 / speed ** 0.5 }));
    if (kind === 'vaos') s.gaps = [[y + 130, y + 290], [y + 400, y + 560 - 10]];
    if (kind === 'gelo') s.bend = [flip * (110 + rand() * 50), rand() * 0.6];
    if (kind === 'esteiras') s.belts = shuffle([-250, 330, -120], rand);
    if (kind === 'bolas') s.lanes = [0, 1, 2, 3].map(i => ({ x: 120 + 95 + i * 190, v: (330 + rand() * 170) * speed ** 0.5, off: rand() * 900 }));
    if (kind === 'portas') s.walls = [200, 440].map(d => ({ y: y + d, real: shuffle([true, true, false, false], rand), open: [false, false, false, false] }));
    return s;
  });
  const g = base(round, { x: 500 + (slot - (slots - 1) / 2) * 84, y: 90, r: 40 }, g => ({
    parts, goal, finish: null, limit: DURATION.pista, tries: 0, back: 90,
    part: y => parts.find(s => y >= s.y && y < s.end) ?? null,
    bendX: (s, y) => 500 + s.bend[0] * Math.sin((y - s.y) / section * TAU + s.bend[1]) - s.bend[0] * Math.sin(s.bend[1]) * (1 - Math.min(1, (y - s.y) / 90)),
    reach: (q, t = g.t) => { const k = ((t + q.phase) % q.every) / q.every; return k < 0.42 ? 0 : k < 0.5 ? (k - 0.42) / 0.08 : k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3); }, // soco rápido, volta devagar
    ballY: (s, q, t = g.t) => s.end + 60 - ((t * q.v + q.off) % (section + 260)),
    arm: (h, t = g.t) => h.a + h.w * t,
    solid(x, y) {
      if (y < 0 || y > goal + end || Math.abs(x - 500) > half + 10) return y > goal || (y < 0 && y > -60);
      const s = g.part(y); if (!s) return true;
      if (s.kind === 'vaos') return !s.gaps.some(([a, b]) => y > a + 12 && y < b - 12);
      if (s.kind === 'gelo') return Math.abs(x - g.bendX(s, y)) < 165;
      return true;
    },
    get prog() { return clamp(g.p.y / goal, 0, 1); },
    update(dt, input) {
      if (g.done) return;
      const p = g.p, t = g.t += dt; g.event = null;
      if (g.drop) { if (falls(g, dt)) { g.tries++; g.drop = false; g.air = 0; Object.assign(p, { x: 500 + (slot - (slots - 1) / 2) * 60, y: g.back, z: 260, vz: 0, vx: 0, vy: 0, kx: 0, ky: 0, stun: 0.3, dash: 0 }); } return; }
      const s = g.part(p.y), ice = s?.kind === 'gelo';
      if (s) g.back = Math.max(g.back, s.y + 34);
      if (input.presses && p.z <= 0 && !p.stun) { p.vz = 770; p.z = 0.1; g.event = 'jump'; }
      walk(g, { ...input, dy: -(input.dy || 0), presses: 0, confirm: 0 }, dt, { max: 560, grip: p.z > 0 ? 5 : ice ? 3.4 : 16, walls: null, push: false });
      const knock = (x, y, ev = 'punch') => { p.kx = x; p.ky = y; p.stun = 0.34; p.vz = 380; p.z = Math.max(p.z, 0.1); p.vx *= 0.2; p.vy *= 0.2; g.event = ev; };
      if (s && !p.stun) {
        if (s.kind === 'barras' && p.z < 62) for (const h of s.hubs) { const a = g.arm(h), dx = p.x - h.x, dy = p.y - h.y, along = dx * Math.cos(a) + dy * Math.sin(a), off = -dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(along) < h.len && Math.abs(off) < p.r * 0.7 + 12) { const v = Math.sign(h.w) * Math.sign(along); knock(-Math.sin(a) * v * 800, Math.cos(a) * v * 800); break; } }
        if (s.kind === 'pistoes') for (const q of s.rams) { const k = g.reach(q), edge = q.side < 0 ? 500 - half + k * 470 : 500 + half - k * 470; if (k > 0.06 && Math.abs(p.y - q.y) < 58 + p.r * 0.5 && (q.side < 0 ? p.x < edge + p.r * 0.6 : p.x > edge - p.r * 0.6)) { p.x = edge - q.side * p.r * 0.6; if (((t + q.phase) % q.every) / q.every < 0.56) knock(-q.side * 1150, -60); } }
        if (s.kind === 'esteiras' && p.z <= 0) p.y += s.belts[clamp(Math.floor((p.x - 120) / (half * 2 / 3)), 0, 2)] * dt;
        if (s.kind === 'bolas') for (const q of s.lanes) { const by = g.ballY(s, q); if (Math.hypot(p.x - q.x, p.y - by) < 62 + p.r * 0.7 && p.z < 90) { knock((p.x - q.x) * 5, -820); break; } }
        if (s.kind === 'portas') for (const w of s.walls) if (Math.abs(p.y - w.y) < 20 + p.r * 0.7) { const d = clamp(Math.floor((p.x - 120) / 190), 0, 3); if (w.open[d]) continue; if (w.real[d] && p.y < w.y) { w.open[d] = true; g.event = 'crash'; g.out.push([2, s.k, s.walls.indexOf(w), d]); } else { const side = p.y < w.y ? -1 : 1; p.y = w.y + side * (20 + p.r * 0.7); if (side < 0 && p.vy > 60) knock(0, -430, 'thud'); } }
      }
      if (p.y < 30) p.y = 30;
      falls(g, dt, g.solid(p.x, p.y));
      if (p.y >= goal && !g.drop) { g.finish = t; g.done = true; } else if (t >= g.limit) g.done = true;
    },
    act({ mine, d }) { if (d[0] === 2 && !mine) { const w = parts[d[1]]?.walls?.[d[2]]; if (w?.real[d[3]]) w.open[d[3]] = true; } },
    snap: () => where(g, Math.round(g.prog * 1000)),
    result: () => g.finish != null ? { score: secs(1000 - g.finish), failed: false } : { score: Math.round(g.prog * 100), failed: g.prog < 0.5 },
  }));
  return g;
}

// Um círculo dourado passeia pela arena: dentro dele você ganha pontos, e sozinho ganha o dobro.
export function morro(round) {
  const { seed, slot = 0, slots = 1, speed } = round, rand = rng(seed), stops = [{ t: 0, x: 500, y: 380 }];
  for (let t = 5; t < DURATION.morro; t += 4.6 - t * 0.06) { const a = stops.at(-1); let x, y; do { x = 170 + rand() * 660; y = 160 + rand() * 440; } while (Math.hypot(x - a.x, y - a.y) < 260); stops.push({ t, x, y }); }
  return base(round, ring(slot, slots, 320), g => ({
    pts: 0, own: 0,
    zone: t => { const i = stops.findLastIndex(s => s.t <= t), a = stops[Math.max(0, i - 1)], b = stops[i], k = ramp(t, b.t, b.t + 1.1); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, r: 140 - 40 * ramp(t, 4, 18), next: stops[i + 1]?.t ?? 99 }; },
    inside: q => { const z = g.zone(g.t); return Math.hypot(q.x - z.x, q.y - z.y) < z.r; },
    update(dt, input) {
      if (g.done) return; g.t += dt; g.event = null; walk(g, input, dt, { max: 590 * Math.sqrt(speed) });
      const before = Math.floor(g.pts / 10); g.own = g.p.z <= 0 && g.inside(g.p) ? g.rivals.some(o => o.state < 3 && g.inside(o)) ? 1 : 2 : 0; g.pts += g.own * 6 * dt; if (Math.floor(g.pts / 10) > before) g.event ??= 'moeda';
      if (g.t >= DURATION.morro) g.done = true;
    },
    snap: () => where(g, Math.floor(g.pts)), result: () => ({ score: Math.floor(g.pts), failed: g.pts < 12 }),
  }));
}

// O chão fica da cor de quem pisou por último. Baldes de tinta pintam tudo em volta.
export const GRID = { c: 10, r: 7, w: FIELD.w / 10, h: FIELD.h / 7 };
export function pinta(round) {
  const { seed, slot = 0, slots = 1, speed } = round, rand = rng(seed), { c, r, w, h } = GRID, buckets = []; for (let t = 3.2; t < DURATION.pinta - 2; t += 2.5) buckets.push({ t, i: Math.floor(rand() * c * r), used: false });
  const cells = i => { const x = i % c, y = Math.floor(i / c), list = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (x + a >= 0 && x + a < c && y + b >= 0 && y + b < r) list.push((y + b) * c + x + a); return list; };
  return base(round, ring(slot, slots, 300), g => ({
    owner: Array(c * r).fill(null), stamp: Array(c * r).fill(-9), asked: Array(c * r).fill(-9), buckets,
    tile: (x, y) => clamp(Math.floor(y / h), 0, r - 1) * c + clamp(Math.floor(x / w), 0, c - 1), mid: i => ({ x: (i % c + 0.5) * w, y: (Math.floor(i / c) + 0.5) * h }), on: b => !b.used && g.t >= b.t,
    get mine() { let n = 0; for (const o of g.owner) if (o === g.color) n++; return n; },
    paint(i, color) { if (g.owner[i] === color) return; g.owner[i] = color; g.stamp[i] = g.t; },
    // o anfitrião numera os atos, e todo mundo pinta na mesma ordem: [1, placa] ou [2, balde]
    act({ from, d: [code, n] }) { if (code === 1 && n >= 0 && n < c * r) g.paint(n, from); if (code === 2 && buckets[n]) { buckets[n].used = true; for (const i of cells(buckets[n].i)) g.paint(i, from); } },
    update(dt, input) {
      if (g.done) return; g.t += dt; g.event = null; walk(g, input, dt, { max: 610 * Math.sqrt(speed) }); const p = g.p;
      if (p.z <= 0 && !p.stun) {
        const i = g.tile(p.x, p.y); if (g.owner[i] !== g.color && g.t - g.asked[i] > 0.3) { g.asked[i] = g.t; g.paint(i, g.color); g.out.push([1, i]); g.event ??= 'step'; }
        buckets.forEach((b, n) => { const q = g.mid(b.i); if (g.on(b) && Math.hypot(q.x - p.x, q.y - p.y) < 62) { b.used = true; for (const k of cells(b.i)) g.paint(k, g.color); g.out.push([2, n]); g.event = 'moeda'; } });
      }
      if (g.t >= DURATION.pinta) g.done = true;
    },
    snap: () => where(g, g.mine), result: () => ({ score: g.mine, failed: g.mine < 5 }),
  }));
}

// Uma coroa só: quem está com ela ganha pontos, e um encontrão no rei passa a coroa para você.
export function coroa(round) {
  const { slot = 0, slots = 1, speed } = round;
  return base(round, ring(slot, slots, 330), g => ({
    pts: 0, holder: null, seq: 0, since: -9, spot: { x: 500, y: 380 }, asked: -9, lost: 0,
    get mine() { return g.holder === g.color; },
    // [1, número da vez]: só vale se ninguém pegou antes
    act({ from, d: [code, seq] }) { if (code !== 1 || seq !== g.seq) return; g.holder = from; g.seq++; g.since = g.t; g.asked = -9; if (from === g.color) g.pend = 'good'; },
    update(dt, input) {
      if (g.done) return; g.t += dt; g.event = null; const p = g.p; walk(g, input, dt, { max: (g.mine ? 540 : 600) * Math.sqrt(speed) });
      const king = g.mine ? p : g.rivals.find(o => o.color === g.holder);
      if (king) { g.spot = { x: king.x, y: king.y }; g.lost = 0; } else if (g.holder != null && (g.lost += dt) > 1.2) { g.holder = null; g.lost = 0; } // o rei caiu da internet: a coroa fica no chão
      const free = g.holder == null && p.z <= 0 && Math.hypot(g.spot.x - p.x, g.spot.y - p.y) < 66, steal = g.holder != null && !g.mine && g.t > g.since + 0.45 && g.hits.some(h => h.to === g.holder);
      if ((free || steal) && g.t - g.asked > 0.6) { g.asked = g.t; g.out.push([1, g.seq]); }
      if (g.mine) { const before = Math.floor(g.pts / 10); g.pts += 10 * dt; if (Math.floor(g.pts / 10) > before) g.event ??= 'moeda'; }
      if (g.t >= DURATION.coroa) g.done = true;
    },
    snap: () => where(g, Math.floor(g.pts)), result: () => ({ score: Math.floor(g.pts), failed: g.pts < 10 }),
  }));
}
