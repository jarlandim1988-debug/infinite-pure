// Peças usadas por vários minigames.
export const W = 1000;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Chão das arenas onde se anda livre: 1000 x 760, visto de cima.
export const FIELD = { w: 1000, h: 760 };
export function movePlayer(p, input, dt, { max, mods }) {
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
export const spot = ({ mods, slot = 0, slots = 1 }) => ({ x: FIELD.w / 2 + (slots > 1 ? Math.cos(slot / slots * 6.283) * 230 : 0), y: FIELD.h / 2 + (slots > 1 ? Math.sin(slot / slots * 6.283) * 170 : 0), vx: 0, vy: 0, r: mods.includes('gigante') ? 58 : 45 });

export function mix(list, rand) { return list.map(v => [rand(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]); }

// Escolha pronta (toque ou número) ou setas e espaço em uma grade.
export function choose(g, input, cols, count) {
  if (input.navX || input.navY) {
    g.keys = true;
    const c = clamp(g.sel % cols + (input.navX || 0), 0, cols - 1), r = clamp(Math.floor(g.sel / cols) + (input.navY || 0), 0, count / cols - 1);
    g.sel = r * cols + c;
  }
  if (input.choice != null) { g.keys = false; return input.choice >= 0 && input.choice < count ? input.choice : null; }
  return input.confirm ? g.sel : null;
}

// Perguntas em sequência com 4 respostas: Bandeiras! e Faz a conta!.
export function quiz(time, need, ask, extra = {}) {
  const g = {
    t: 0, done: false, found: 0, need, sel: 0, keys: false, stun: 0, pick: null, since: 0, event: null, ...extra, q: ask(0),
    get options() { return g.q.options; }, get right() { return g.q.right; },
    update(dt, input) {
      if (g.done) return;
      g.t += dt; g.event = null;
      if (g.stun > 0) { g.stun -= dt; if (g.stun <= 0) { g.pick = null; g.q = ask(g.found); g.since = g.t; } }
      else { const i = choose(g, input, 2, 4); if (i != null) { g.pick = i; const ok = g.options[i] === g.right; g.found += ok; g.event = ok ? 'moeda' : 'falsa'; g.stun = ok ? 0.35 : 1.3; } }
      if (g.t >= time) g.done = true;
    },
    snap: () => [g.found],
    result: () => ({ score: g.found, failed: g.found < g.need }),
  };
  return g;
}
