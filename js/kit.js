// Peças usadas por vários minigames.
export const W = 1000;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Chão das arenas onde se anda livre: 1000 x 760, visto de cima.
export const FIELD = { w: 1000, h: 760 };
// ---------- corpo que anda, dá investida, empurra e é empurrado ----------
export const STATE = { ok: 0, dash: 1, hit: 2, out: 3, won: 4 };
const DASH = { time: 0.17, speed: 1080, wait: 0.95, power: 900 };
// k = empurrão recebido, z = altura, f = para onde olha
export const body = (round, at = spot(round)) => ({ ...at, vx: 0, vy: 0, kx: 0, ky: 0, z: 0, vz: 0, fx: 0, fy: 1, dash: 0, wait: 0, stun: 0, met: new Set() });

// Um passo de quem anda livre. Cada aparelho move só o próprio personagem; os outros chegam em g.rivals.
export function walk(g, input, dt, { max = 600, grip = 20, walls = FIELD, push = true, mods = [], rivals = g.rivals } = {}) {
  const p = g.p, sign = mods.includes('invertido') ? -1 : 1, ice = mods.includes('gelo'); max *= input.pace ?? 1;
  if (g.pend) { g.event = g.pend; g.pend = null; }
  p.wait = Math.max(0, p.wait - dt); p.stun = Math.max(0, p.stun - dt);
  let wx = 0, wy = 0;
  if (input.dx || input.dy) { wx = input.dx * sign; wy = input.dy * sign; }
  else if (input.x != null) {
    wx = (sign < 0 ? FIELD.w - input.x : input.x) - p.x; wy = (sign < 0 ? FIELD.h - input.y : input.y) - p.y;
    const d = Math.hypot(wx, wy), full = ice ? 160 : 45; wx /= Math.max(d, full); wy /= Math.max(d, full);
  }
  if (!Number.isFinite(wx + wy)) wx = wy = 0;
  const len = Math.hypot(wx, wy); if (len > 1) { wx /= len; wy /= len; }
  if (len > 0.25) { const l = Math.min(1, len); p.fx = wx / l; p.fy = wy / l; }
  if (push && (input.presses || input.confirm) && !p.wait && !p.stun) { p.dash = DASH.time; p.wait = DASH.wait; p.met.clear(); p.ax = p.fx; p.ay = p.fy; g.event = 'dash';
    // ajuda na mira: se tem alguém perto e mais ou menos na frente, o encontrão vai nele
    let near = 215; for (const o of rivals ?? []) { const x = o.x - p.x, y = o.y - p.y, d = Math.hypot(x, y) || 1; if (o.state < STATE.out && d < near && (x * p.fx + y * p.fy) / d > 0.35) { near = d; p.ax = x / d; p.ay = y / d; } } }
  if (p.dash > 0) { p.dash -= dt; p.vx = p.ax * DASH.speed; p.vy = p.ay * DASH.speed; if (p.dash <= 0) { p.vx *= 0.4; p.vy *= 0.4; } }
  else { const q = Math.min(1, (ice ? 3 : grip) * dt), go = p.stun ? max * 0.2 : max; p.vx += (wx * go - p.vx) * q; p.vy += (wy * go - p.vy) * q; }
  const fade = Math.exp(-3.5 * dt); p.kx *= fade; p.ky *= fade;
  p.x += (p.vx + p.kx) * dt; p.y += (p.vy + p.ky) * dt;
  if (p.z > 0 || p.vz > 0) { p.vz -= 2600 * dt; p.z += p.vz * dt; if (p.z <= 0) p.z = p.vz = 0; }
  for (const o of rivals ?? []) {
    if (o.state >= STATE.out || Math.abs((o.z ?? 0) - p.z) > 70) continue;
    let nx = p.x - o.x, ny = p.y - o.y; const d = Math.hypot(nx, ny) || 1, min = p.r * 1.85; nx /= d; ny /= d;
    if (push && p.dash > 0 && d < min + 24 && !p.met.has(o.color) && -(p.ax * nx + p.ay * ny) > 0.3) {
      let hx = p.ax * 0.7 - nx * 0.3, hy = p.ay * 0.7 - ny * 0.3; const h = Math.hypot(hx, hy); hx /= h; hy /= h;
      p.met.add(o.color); (g.hits ??= []).push({ to: o.color, d: [Math.round(hx * DASH.power), Math.round(hy * DASH.power)] });
      p.dash = 0; p.vx *= -0.2; p.vy *= -0.2; g.event = 'punch';
    } else if (d < min) { const s = (min - d) * Math.min(1, dt * 14); p.x += nx * s; p.y += ny * s; }
  }
  if (walls) for (const [pos, vel, k, hi] of [['x', 'vx', 'kx', walls.w], ['y', 'vy', 'ky', walls.h]]) if (p[pos] < p.r || p[pos] > hi - p.r) { p[pos] = clamp(p[pos], p.r, hi - p.r); p[vel] *= ice ? -0.4 : 0; p[k] *= -0.45; }
}
// Levou um empurrão de alguém.
export function punched(g, { d }) {
  if (g.done || g.drop) return;
  const p = g.p; p.kx = d[0]; p.ky = d[1]; p.vx = p.vy = 0; p.dash = 0; p.stun = 0.38; p.vz = 430; p.z = Math.max(p.z, 0.1); g.pend = 'ouch';
}
// O que os outros precisam saber: posição, altura, estado e mais um número do jogo.
export const where = (g, extra = 0) => [Math.round(g.p.x), Math.round(g.p.y), Math.round(g.p.z), g.done ? g.dead ? STATE.out : STATE.won : g.p.dash > 0 ? STATE.dash : g.p.stun ? STATE.hit : STATE.ok, extra];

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
