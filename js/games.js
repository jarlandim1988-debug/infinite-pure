// Lógica dos minigames, sem nada de tela. O desenho 3D fica em arenas.js.
import { rng, DURATION } from './rules.js';
import { COUNTRIES } from './flags.js';
import { track, LAPS, HALF, WALL } from './track.js';
export const W = 1000;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Chão das arenas onde se anda livre: 1000 x 760, visto de cima.
export const FIELD = { w: 1000, h: 760 };
function movePlayer(p, input, dt, { max, mods }) {
  const sign = mods.includes('invertido') ? -1 : 1, ice = mods.includes('gelo'), grip = Math.min(1, (ice ? 3 : 22) * dt);
  let wx = 0, wy = 0;
  if (input.dx || input.dy) { wx = input.dx * sign; wy = input.dy * sign; }
  else if (input.x != null) {
    wx = (sign < 0 ? FIELD.w - input.x : input.x) - p.x; wy = (sign < 0 ? FIELD.h - input.y : input.y) - p.y;
    const d = Math.hypot(wx, wy), full = ice ? 160 : 45; wx /= Math.max(d, full); wy /= Math.max(d, full);
  }
  const len = Math.max(1, Math.hypot(wx, wy));
  for (const [pos, vel, want, hi] of [['x', 'vx', wx, FIELD.w], ['y', 'vy', wy, FIELD.h]]) {
    p[vel] += (want / len * max - p[vel]) * grip; p[pos] += p[vel] * dt;
    if (p[pos] < p.r || p[pos] > hi - p.r) { p[pos] = clamp(p[pos], p.r, hi - p.r); p[vel] *= ice ? -0.4 : 0; }
  }
}
// Cada jogador começa em um ponto de uma roda, para ninguém nascer em cima de ninguém.
const spot = ({ mods, slot = 0, slots = 1 }) => ({ x: FIELD.w / 2 + (slots > 1 ? Math.cos(slot / slots * 6.283) * 230 : 0), y: FIELD.h / 2 + (slots > 1 ? Math.sin(slot / slots * 6.283) * 170 : 0), vx: 0, vy: 0, r: mods.includes('gigante') ? 58 : 45 });

// Coisas caem do céu; a sombra no chão avisa onde.
function desvia(round) {
  const { seed, speed, mods } = round;
  const rand = rng(seed), big = mods.includes('gigante') ? 1.25 : 1, fall = 1.25 / speed, drops = [];
  for (let t = 0.2; t + fall < DURATION.desvia - 0.2; t += 0.21 / speed) drops.push({ t, land: t + fall, x: 50 + rand() * (FIELD.w - 100), y: 50 + rand() * (FIELD.h - 100), kind: ['bigorna', 'piano', 'vaca'][Math.floor(rand() * 3)], r: 78 * big, turn: rand() * 6 });
  const g = {
    p: spot(round), drops, fall, t: 0, done: false, dead: false,
    update(dt, input) {
      if (g.done) return;
      const from = g.t; g.t += dt;
      movePlayer(g.p, input, dt, { max: 620, mods });
      for (const d of drops) if (d.land > from && d.land <= g.t && Math.hypot(d.x - g.p.x, d.y - g.p.y) < d.r + g.p.r * 0.5) { g.dead = g.done = true; return; }
      if (g.t >= DURATION.desvia) g.done = true;
    },
    snap: () => [Math.round(g.p.x), Math.round(g.p.y), +g.dead],
    result: () => ({ score: Math.round(g.t * 100) / 100, failed: g.dead }),
  };
  return g;
}

function naoaperta({ seed, speed, mods }) {
  const rand = rng(seed), signs = [];
  const goAt = 2.5 + rand() * 4.5;
  const fakes = [['vermelho', 'VERDE!'], ['amarelo', 'QUASE...'], ['azul', 'APERTA!'], ['vermelho', 'AGORA?'], ['roxo', 'VAI LOGO!'], ['amarelo', 'É VERDE!'], ['azul', 'CONFIA!']];
  let last = -1;
  for (let t = 0; t < goAt; t += (0.55 + rand() * 0.5) / speed) {
    let i; do i = Math.floor(rand() * fakes.length); while (i === last);
    last = i;
    signs.push({ t, color: fakes[i][0], text: fakes[i][1] });
  }
  const window = 1.2 / speed;
  const g = {
    t: 0, done: false, goAt, window, big: mods.includes('gigante'), early: false, late: false, ms: null,
    get go() { return g.t >= goAt; },
    get sign() { return g.go ? { color: 'verde', text: 'JÁ!' } : signs.findLast(s => s.t <= g.t) ?? signs[0]; },
    update(dt, input) {
      if (g.done) return;
      if (input.presses > 0) {
        if (g.go) g.ms = Math.round((g.t - goAt) * 1000); else g.early = true;
        g.done = true;
        return;
      }
      g.t += dt;
      if (g.t > goAt + window) { g.late = true; g.done = true; }
    },
    snap: () => [g.done ? (g.ms == null ? 2 : 1) : 0],
    result: () => ({ score: g.ms == null ? 0 : -g.ms, failed: g.ms == null }),
  };
  return g;
}

function pega(round) {
  const { seed, speed, mods } = round;
  const rand = rng(seed), big = mods.includes('gigante') ? 1.3 : 1, items = [];
  for (let t = 0; t < DURATION.pega - 0.8; t += 0.38 / speed) {
    items.push({ t, x: 60 + rand() * (FIELD.w - 120), y: 60 + rand() * (FIELD.h - 120), fake: rand() < 0.32, life: 2.3 / speed, r: 44 * big, got: 0 });
  }
  const g = {
    p: spot(round), items, t: 0, coins: 0, done: false, event: null,
    // Falsas demoram um instante para valer, para não surgirem em cima de você.
    live: i => g.t >= i.t && g.t < i.t + i.life && !i.got,
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null;
      movePlayer(g.p, input, dt, { max: 680, mods });
      for (const i of items) {
        if (!g.live(i) || (i.fake && g.t < i.t + 0.4)) continue;
        if (Math.hypot(i.x - g.p.x, i.y - g.p.y) < i.r + g.p.r) {
          i.got = g.t; g.coins += i.fake ? -2 : 1; g.event = i.fake ? 'falsa' : 'moeda';
        }
      }
      if (g.t >= DURATION.pega) g.done = true;
    },
    snap: () => [Math.round(g.p.x), Math.round(g.p.y), g.coins],
    result: () => ({ score: g.coins, failed: g.coins <= 0 }),
  };
  return g;
}

function esmaga({ speed, mods }) {
  const g = {
    t: 0, taps: 0, need: Math.round(12 * speed), big: mods.includes('gigante'), done: false, lastTap: -1,
    update(dt, input) {
      if (g.done) return;
      if (input.presses) { g.taps += input.presses; g.lastTap = g.t; }
      g.t += dt;
      if (g.t >= DURATION.esmaga) g.done = true;
    },
    snap: () => [g.taps],
    result: () => ({ score: g.taps, failed: g.taps < g.need }),
  };
  return g;
}

// Quem está com a bomba e quando ela explode é decidido pelo anfitrião.
function batata({ me, mods }) {
  const g = {
    t: 0, done: false, holder: null, need: 1, taps: 0, seq: -1, boom: null, passed: null, big: mods.includes('gigante'),
    bomb(m) { g.holder = m.holder; g.need = m.need; g.seq = m.seq; g.taps = 0; g.since = g.t; },
    explode(id) { g.boom = id; g.boomAt = g.t; },
    update(dt, input) {
      g.t += dt; g.passed = null;
      if (g.boom == null && g.holder === me && g.taps < g.need && input.presses) {
        g.taps = Math.min(g.need, g.taps + input.presses);
        if (g.taps === g.need) g.passed = g.seq;
      }
    },
    snap: () => [g.taps],
    result: () => null,
  };
  return g;
}

// Corrida: um toque pula. Chão em y = 960.
function pula({ seed, speed, mods }) {
  const rand = rng(seed), big = mods.includes('gigante') ? 1.25 : 1, run = 600 * speed, air = 0.64 / speed ** 0.7, high = 290, blocks = [];
  for (let t = 0.2; t < DURATION.pula - 1.2; t += (0.95 + rand() * 0.75) / speed) blocks.push({ t, kind: rand() < 0.5 ? 'cacto' : 'pedra', h: 95 * big, w: 80 * big });
  const g = {
    t: 0, done: false, dead: false, blocks, floor: 960, x: 240, r: 48 * big, y: 0, jumpAt: null, want: 0,
    bx: b => W + 80 - (g.t - b.t) * run,
    update(dt, input) {
      if (g.done) return;
      g.t += dt;
      g.want = input.presses ? 0.12 : g.want - dt; // aceita o toque um tiquinho antes de cair
      if (g.jumpAt == null && g.want > 0) { g.jumpAt = g.t; g.want = 0; }
      if (g.jumpAt != null) {
        const k = (g.t - g.jumpAt) / air;
        g.y = k >= 1 ? 0 : high * 4 * k * (1 - k);
        if (k >= 1) g.jumpAt = null;
      }
      for (const b of blocks) if (g.t >= b.t && Math.abs(g.bx(b) - g.x) < (b.w / 2 + g.r) * 0.8 && g.y < b.h * 0.85) { g.dead = g.done = true; return; }
      if (g.t >= DURATION.pula) g.done = true;
    },
    snap: () => [Math.round(g.y), +g.dead],
    result: () => ({ score: Math.round(g.t * 100) / 100, failed: g.dead }),
  };
  return g;
}

// Pilha de pratos na cabeça: empurre para o lado contrário da queda.
function equilibra({ seed, speed, mods }) {
  const rand = rng(seed), a = rand() * 6, b = rand() * 6, sign = mods.includes('invertido') ? -1 : 1;
  const g = {
    t: 0, done: false, dead: false, a: (rand() < 0.5 ? -1 : 1) * 0.06, v: 0, push: 0, limit: 0.95, big: mods.includes('gigante'),
    update(dt, input) {
      if (g.done) return;
      g.t += dt;
      const want = input.dx || (input.x == null ? 0 : clamp((input.x - W / 2) / 260, -1, 1));
      g.push = want * sign;
      const wind = (Math.sin(g.t * 1.7 + a) + Math.sin(g.t * 2.9 + b)) * 0.55 * speed;
      g.v += (3 * speed * Math.sin(g.a) + wind + g.push * 6.5 * speed - g.v * 0.8) * dt;
      g.a += g.v * dt;
      if (Math.abs(g.a) > g.limit) { g.dead = g.done = true; return; }
      if (g.t >= DURATION.equilibra) g.done = true;
    },
    snap: () => [Math.round(g.a * 100), +g.dead],
    result: () => ({ score: Math.round(g.t * 100) / 100, failed: g.dead }),
  };
  return g;
}

function mix(list, rand) { return list.map(v => [rand(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]); }

// Escolha pronta (toque ou número) ou setas e espaço em uma grade.
function choose(g, input, cols, count) {
  if (input.navX || input.navY) {
    g.keys = true;
    const c = clamp(g.sel % cols + (input.navX || 0), 0, cols - 1), r = clamp(Math.floor(g.sel / cols) + (input.navY || 0), 0, count / cols - 1);
    g.sel = r * cols + c;
  }
  if (input.choice != null) { g.keys = false; return input.choice >= 0 && input.choice < count ? input.choice : null; }
  return input.confirm ? g.sel : null;
}

function conta({ seed, speed, mods }) {
  const rand = rng(seed), kinds = mix([0, 1, 2, 3, 4], rand).slice(0, 3), target = kinds[0];
  const right = 4 + Math.floor(rand() * 5), others = 5 + Math.floor(rand() * 5);
  const cells = mix(Array.from({ length: 20 }, (_, i) => i), rand);
  const crowd = Array.from({ length: right + others }, (_, i) => ({
    kind: i < right ? target : kinds[1 + Math.floor(rand() * 2)], x: 130 + (cells[i] % 4) * 245, y: 330 + Math.floor(cells[i] / 4) * 185, p: rand() * 6,
  })).sort((p, q) => p.y - q.y);
  const low = right - Math.floor(rand() * 4), look = 4.6 / Math.sqrt(speed), time = 5;
  const g = {
    t: 0, done: false, target, right, crowd, look, options: [0, 1, 2, 3].map(i => low + i), sel: 0, keys: false, pick: null, late: false, big: mods.includes('gigante'),
    get asking() { return g.t >= look; },
    update(dt, input) {
      if (g.done) return;
      if (g.asking) {
        const i = choose(g, input, 2, 4);
        if (i != null) { g.pick = i; g.done = true; return; }
      }
      g.t += dt;
      if (g.t >= look + time) { g.late = g.done = true; }
    },
    snap: () => [g.done ? 1 : 0],
    result: () => { const ok = g.pick != null && g.options[g.pick] === right; return { score: ok ? -Math.round((g.t - look) * 1000) : 0, failed: !ok }; },
  };
  return g;
}

function acha({ seed, speed, mods }) {
  const rand = rng(seed);
  const board = () => {
    const base = Math.floor(rand() * 5), type = ['boneco', 'costas', 'skin'][Math.floor(rand() * 3)];
    return { base, type, odd: Math.floor(rand() * 16), other: (base + 1 + Math.floor(rand() * 4)) % 5, skin: [2, 4, 11, 14, 13][Math.floor(rand() * 5)] };
  };
  const g = {
    t: 0, done: false, found: 0, need: Math.round(3 * speed), board: board(), since: 0, stun: 0, wrong: -1, sel: 0, keys: false, event: null, big: mods.includes('gigante'),
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null; g.stun = Math.max(0, g.stun - dt);
      const i = choose(g, input, 4, 16);
      if (i != null && !g.stun) {
        if (i === g.board.odd) { g.found++; g.board = board(); g.since = g.t; g.wrong = -1; g.event = 'moeda'; }
        else { g.wrong = i; g.stun = 0.8; g.event = 'falsa'; }
      }
      if (g.t >= DURATION.acha) g.done = true;
    },
    snap: () => [g.found],
    result: () => ({ score: g.found, failed: g.found < g.need }),
  };
  return g;
}

// Três tomates em um alvo que vai e volta.
function mira({ seed, speed, mods }) {
  const rand = rng(seed), big = mods.includes('gigante') ? 1.25 : 1;
  const g = {
    t: 0, done: false, a: rand() * 6, shots: [], wait: 0, left: 3.2, need: 100, r: 165 * big, event: null,
    get x() { return W / 2 + Math.sin(g.a) * 370; },
    get total() { return g.shots.reduce((s, v) => s + v, 0); },
    shoot(points) { g.shots.push(points); g.wait = 0.75; g.left = 3.2; g.event = points ? 'moeda' : 'falsa'; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null;
      if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0 && g.shots.length === 3) g.done = true; return; }
      if (input.presses) return g.shoot(Math.max(0, Math.round(100 * (1 - Math.max(0, Math.abs(g.x - W / 2) - 12) / g.r))));
      g.a += dt * (2.1 + g.shots.length * 0.6) * speed; g.left -= dt;
      if (g.left <= 0) g.shoot(0);
    },
    snap: () => [g.shots.length, g.total],
    result: () => ({ score: g.total, failed: g.total < g.need }),
  };
  return g;
}

// Que país é esse? O máximo de bandeiras no tempo.
function bandeiras({ seed, speed }) {
  const rand = rng(seed), pool = COUNTRIES.slice(0, Math.min(COUNTRIES.length, Math.round(22 + (speed - 1) * 90))), deck = mix(pool, rand);
  let n = 0;
  const ask = () => { const [code, name] = deck[n++ % deck.length]; return { code, name, options: mix([name, ...mix(pool.filter(c => c[1] !== name), rand).slice(0, 3).map(c => c[1])], rand) }; };
  const g = {
    t: 0, done: false, found: 0, need: 3, sel: 0, keys: false, stun: 0, pick: null, since: 0, event: null, codes: deck.map(c => c[0]), q: ask(),
    get options() { return g.q.options; }, get right() { return g.q.name; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null;
      if (g.stun > 0) { g.stun -= dt; if (g.stun <= 0) { g.pick = null; g.q = ask(); g.since = g.t; } }
      else { const i = choose(g, input, 2, 4); if (i != null) { g.pick = i; const ok = g.options[i] === g.right; g.found += ok; g.event = ok ? 'moeda' : 'falsa'; g.stun = ok ? 0.35 : 1.3; } }
      if (g.t >= DURATION.bandeiras) g.done = true;
    },
    snap: () => [g.found],
    result: () => ({ score: g.found, failed: g.found < g.need }),
  };
  return g;
}

// Corrida de kart: acelera sozinho; você vira, freia e usa itens.
function corrida({ seed, speed, track: k = 0, slot = 0 }) {
  const rand = rng(seed + slot * 97), T = track(k), ice = k === 1, start = T.spot(-4 - Math.floor(slot / 2) * 3.4, slot % 2 ? 1.7 : -1.7);
  const pads = [0.16, 0.43, 0.7, 0.9].map((f, i) => { const s = Math.round(f * T.n); return { s, ...T.spot(s, [0, 1.6, -1.6, 0][i]) }; });
  const boxes = [0.27, 0.55, 0.82].flatMap(f => [-2.2, 0, 2.2].map(side => ({ ...T.spot(f * T.n, side), back: 0 })));
  const g = {
    T, t: 0, done: false, laps: LAPS, pads, boxes, traps: [], item: null, boost: 0, spin: 0, event: null, drop: null, gone: null, limit: DURATION.corrida, finish: null, max: 18 * speed, dx: 0,
    p: { x: start.x, z: start.z, h: start.h, v: 0, vx: 0, vz: 0 }, i: (T.n - 4 - Math.floor(slot / 2) * 3 + T.n) % T.n, run: -4 - Math.floor(slot / 2) * 3, off: false,
    get started() { return g.t >= 3; }, get prog() { return g.run / T.n; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = g.drop = g.gone = null;
      if (!g.started) return;
      const p = g.p, use = input.confirm || input.item;
      g.boost = Math.max(0, g.boost - dt); g.spin = Math.max(0, g.spin - dt);
      if (use && g.item && !g.spin) { if (g.item === 'turbo') { g.boost = 1.5; g.event = 'turbo'; } else g.drop = [p.x - Math.sin(p.h) * 2, p.z - Math.cos(p.h) * 2]; g.item = null; }
      g.dx += ((input.dx || 0) - g.dx) * Math.min(1, dt * 12);
      if (!g.spin) p.h -= g.dx * 2.25 * Math.min(1, p.v / 7) * dt;
      const want = g.spin ? 2 : g.max * (g.boost ? 1.42 : 1) * (g.off && !g.boost ? 0.55 : 1) * (input.dy > 0 ? 0.4 : 1) * (1 - Math.abs(g.dx) * 0.08);
      p.v += (want - p.v) * Math.min(1, (want < p.v ? 3 : g.boost ? 4 : 1.3) * dt);
      const grip = Math.min(1, (ice ? 3.2 : 11) * dt); p.vx += (Math.sin(p.h) * p.v - p.vx) * grip; p.vz += (Math.cos(p.h) * p.v - p.vz) * grip;
      p.x += p.vx * dt; p.z += p.vz * dt;
      // ponto mais perto da pista, procurando só por perto: não dá para cortar caminho
      let best = 1e9, step = 0; for (let d = -5; d <= 6; d++) { const q = T.list[(g.i + d + T.n) % T.n], e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (e < best) { best = e; step = d; } }
      g.i = (g.i + step + T.n) % T.n; g.run += step;
      const c = T.list[g.i], side = -(p.x - c.x) * c.fz + (p.z - c.z) * c.fx; g.off = Math.abs(side) > HALF; g.side = side;
      if (Math.abs(side) > HALF + WALL) { const k = Math.sign(side) * (HALF + WALL); p.x = c.x - c.fz * k; p.z = c.z + c.fx * k; const along = p.vx * c.fx + p.vz * c.fz; p.vx = c.fx * along; p.vz = c.fz * along; p.v = Math.min(p.v, Math.max(3, g.max * 0.4)); }
      for (const q of pads) if (g.boost < 0.5 && Math.hypot(q.x - p.x, q.z - p.z) < 1.9) { g.boost = 0.9; g.event = 'turbo'; }
      for (const q of boxes) if (g.t >= q.back && Math.hypot(q.x - p.x, q.z - p.z) < 1.5) { q.back = g.t + 5; if (!g.item) g.item = rand() < 0.5 ? 'turbo' : 'casca'; g.event = 'moeda'; }
      for (const q of g.traps) if ((!q.mine || g.t > q.at + 1) && !g.spin && Math.hypot(q.x - p.x, q.z - p.z) < 1.25) { g.spin = 1.1; g.boost = 0; g.gone = q.k; g.event = 'falsa'; break; }
      if (g.gone != null) g.traps = g.traps.filter(q => q.k !== g.gone);
      if (g.prog >= LAPS) { g.finish = g.t - 3; g.done = true; }
      if (g.t >= g.limit) g.done = true;
    },
    snap: () => [Math.round(g.p.x * 100), Math.round(g.p.z * 100), Math.round(g.p.h * 100), Math.round(g.prog * 1000), g.spin ? 2 : g.boost ? 1 : 0],
    result: () => raceScore(g.prog, g.finish),
  };
  return g;
}
export const raceScore = (prog, finish) => finish != null ? { score: 1000 - finish, failed: false } : { score: Math.max(0, prog * 100), failed: prog < 0.5 };

const MAKERS = { bandeiras, corrida, desvia, naoaperta, pega, esmaga, batata, pula, equilibra, conta, acha, mira };
export const createGame = round => MAKERS[round.game](round);
