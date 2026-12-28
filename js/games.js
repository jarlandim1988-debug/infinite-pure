// Lógica dos minigames, em um mundo de 1000 x 1200. O desenho fica em view.js.
import { rng, DURATION } from './rules.js';
export const W = 1000, H = 1200;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function movePlayer(p, input, dt, { max, mods, twoD }) {
  const inv = mods.includes('invertido'), ice = mods.includes('gelo');
  const sign = inv ? -1 : 1;
  const grip = Math.min(1, (ice ? 3 : 30) * dt);
  const axis = (pos, vel, dir, target, lo, hi) => {
    let want = 0;
    if (dir) want = dir * sign * max;
    else if (target != null) {
      const t = inv ? lo + hi - target : target;
      want = clamp((t - p[pos]) / (ice ? 0.3 : 0.05), -max, max);
    }
    p[vel] += (want - p[vel]) * grip;
    p[pos] += p[vel] * dt;
    if (p[pos] < lo || p[pos] > hi) { p[pos] = clamp(p[pos], lo, hi); p[vel] *= ice ? -0.4 : 0; }
  };
  axis('x', 'vx', input.dx, input.x, p.r, W - p.r);
  if (twoD) axis('y', 'vy', input.dy, input.y, p.r, H - p.r);
}

function desvia({ seed, speed, mods }) {
  const rand = rng(seed), big = mods.includes('gigante') ? 1.3 : 1;
  const drops = [];
  for (let t = 0.3; t < DURATION.desvia - 0.6; t += 0.75 / speed) {
    const kind = ['bigorna', 'piano', 'vaca'][Math.floor(rand() * 3)];
    drops.push({ t, x: 60 + rand() * (W - 120), kind, r: 60 * big, spin: rand() * 2 - 1 });
  }
  const g = {
    p: { x: W / 2, y: H - 110, vx: 0, vy: 0, r: 46 * big }, drops, t: 0, done: false, dead: false,
    y: d => -120 + (g.t - d.t) * 500 * speed,
    update(dt, input) {
      if (g.done) return;
      g.t += dt;
      movePlayer(g.p, input, dt, { max: 1000, mods });
      for (const d of drops) {
        if (g.t < d.t) break;
        if (Math.hypot(d.x - g.p.x, g.y(d) - g.p.y) < (d.r + g.p.r) * 0.85) { g.dead = g.done = true; g.hit = d; return; }
      }
      if (g.t >= DURATION.desvia) g.done = true;
    },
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
    result: () => ({ score: g.ms == null ? 0 : -g.ms, failed: g.ms == null }),
  };
  return g;
}

function pega({ seed, speed, mods }) {
  const rand = rng(seed), big = mods.includes('gigante') ? 1.3 : 1, items = [];
  for (let t = 0; t < DURATION.pega - 0.8; t += 0.38 / speed) {
    items.push({ t, x: 90 + rand() * (W - 180), y: 90 + rand() * (H - 180), fake: rand() < 0.32, life: 2.3 / speed, r: 44 * big, got: 0 });
  }
  const g = {
    p: { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 46 * big }, items, t: 0, coins: 0, done: false, event: null,
    // Falsas demoram um instante para valer, para não surgirem em cima de você.
    live: i => g.t >= i.t && g.t < i.t + i.life && !i.got,
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null;
      movePlayer(g.p, input, dt, { max: 1000, mods, twoD: true });
      for (const i of items) {
        if (!g.live(i) || (i.fake && g.t < i.t + 0.4)) continue;
        if (Math.hypot(i.x - g.p.x, i.y - g.p.y) < i.r + g.p.r) {
          i.got = g.t; g.coins += i.fake ? -2 : 1; g.event = i.fake ? 'falsa' : 'moeda';
        }
      }
      if (g.t >= DURATION.pega) g.done = true;
    },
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
    result: () => ({ score: Math.round(g.t * 100) / 100, failed: g.dead }),
  };
  return g;
}

function mix(list, rand) { return list.map(v => [rand(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]); }

// Opções tocáveis, com as setas e espaço como alternativa.
function choose(g, input, cols, count, hit) {
  if (input.navX || input.navY) {
    g.keys = true;
    const c = clamp(g.sel % cols + (input.navX || 0), 0, cols - 1), r = clamp(Math.floor(g.sel / cols) + (input.navY || 0), 0, count / cols - 1);
    g.sel = r * cols + c;
  }
  if (input.tapAt) { g.keys = false; const i = hit(input.tapAt); return i >= 0 ? i : null; }
  return input.confirm ? g.sel : null;
}

function conta({ seed, speed, mods }) {
  const rand = rng(seed), kinds = mix([0, 1, 2, 3, 4, 5, 6, 7], rand).slice(0, 3), target = kinds[0];
  const right = 4 + Math.floor(rand() * 5), others = 5 + Math.floor(rand() * 5);
  const cells = mix(Array.from({ length: 20 }, (_, i) => i), rand);
  const crowd = Array.from({ length: right + others }, (_, i) => ({
    kind: i < right ? target : kinds[1 + Math.floor(rand() * 2)], x: 130 + (cells[i] % 4) * 245, y: 330 + Math.floor(cells[i] / 4) * 185, p: rand() * 6,
  })).sort((p, q) => p.y - q.y);
  const low = right - Math.floor(rand() * 4), look = 4.6 / Math.sqrt(speed), time = 5;
  const g = {
    t: 0, done: false, target, right, crowd, look, options: [0, 1, 2, 3].map(i => low + i), sel: 0, keys: false, pick: null, late: false, big: mods.includes('gigante'),
    get asking() { return g.t >= look; },
    at: i => ({ x: 270 + (i % 2) * 460, y: 560 + Math.floor(i / 2) * 300 }),
    update(dt, input) {
      if (g.done) return;
      if (g.asking) {
        const i = choose(g, input, 2, 4, p => [0, 1, 2, 3].findIndex(i => Math.abs(p.x - g.at(i).x) < 210 && Math.abs(p.y - g.at(i).y) < 130));
        if (i != null) { g.pick = i; g.done = true; return; }
      }
      g.t += dt;
      if (g.t >= look + time) { g.late = g.done = true; }
    },
    result: () => { const ok = g.pick != null && g.options[g.pick] === right; return { score: ok ? -Math.round((g.t - look) * 1000) : 0, failed: !ok }; },
  };
  return g;
}

function acha({ seed, speed, mods }) {
  const rand = rng(seed);
  const board = () => {
    const base = Math.floor(rand() * 8), type = ['boneco', 'cara', 'virado'][Math.floor(rand() * 3)];
    return { base, type, odd: Math.floor(rand() * 16), other: (base + 1 + Math.floor(rand() * 7)) % 8 };
  };
  const g = {
    t: 0, done: false, found: 0, need: Math.round(3 * speed), board: board(), since: 0, stun: 0, wrong: -1, sel: 0, keys: false, event: null, big: mods.includes('gigante'),
    at: i => ({ x: 140 + (i % 4) * 240, y: 340 + Math.floor(i / 4) * 235 }),
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null; g.stun = Math.max(0, g.stun - dt);
      const i = choose(g, input, 4, 16, p => Array.from({ length: 16 }, (_, i) => g.at(i)).findIndex(c => Math.abs(p.x - c.x) < 118 && Math.abs(p.y - c.y) < 116));
      if (i != null && !g.stun) {
        if (i === g.board.odd) { g.found++; g.board = board(); g.since = g.t; g.wrong = -1; g.event = 'moeda'; }
        else { g.wrong = i; g.stun = 0.8; g.event = 'falsa'; }
      }
      if (g.t >= DURATION.acha) g.done = true;
    },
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
    result: () => ({ score: g.total, failed: g.total < g.need }),
  };
  return g;
}

const MAKERS = { desvia, naoaperta, pega, esmaga, batata, pula, equilibra, conta, acha, mira };
export const createGame = round => MAKERS[round.game](round);
