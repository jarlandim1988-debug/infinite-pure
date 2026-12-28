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

const MAKERS = { desvia, naoaperta, pega, esmaga, batata };
export const createGame = round => MAKERS[round.game](round);
