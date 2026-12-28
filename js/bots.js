// Robôs que jogam os minigames com reflexos parecidos com os de gente.
import { createGame, FIELD, W } from './games.js';

const PILOTS = {
  desvia(g, r, m) {
    if (g.t >= (m.next ?? 0)) {
      m.next = g.t + 0.12 + r() * 0.16;
      const near = g.drops.filter(d => d.t < g.t - 0.15 && d.land > g.t && d.land - g.t < 0.95), p = g.p;
      if (near.some(d => Math.hypot(d.x - p.x, d.y - p.y) < d.r + p.r + 15)) {
        let best = -1e9;
        for (let i = 0; i < 14; i++) { const a = r() * 6.28, l = 80 + r() * 170, x = Math.max(60, Math.min(940, p.x + Math.cos(a) * l)), y = Math.max(60, Math.min(700, p.y + Math.sin(a) * l)); const v = Math.min(200, ...near.map(d => Math.hypot(d.x - x, d.y - y))) - l * 0.15; if (v > best) { best = v; m.to = { x, y }; } }
      } else if (r() < 0.12) m.to = { x: 200 + r() * 600, y: 150 + r() * 460 };
    }
    return m.to ?? {};
  },
  pega(g, r, m) {
    if (g.t >= (m.next ?? 0)) { m.next = g.t + 0.25 + r() * 0.35; const c = g.items.filter(i => g.live(i) && !i.fake).sort((a, b) => Math.hypot(a.x - g.p.x, a.y - g.p.y) - Math.hypot(b.x - g.p.x, b.y - g.p.y))[0]; m.to = c && { x: c.x, y: c.y }; }
    return m.to ?? {};
  },
  pula(g, r, m) {
    const b = g.blocks.find(b => g.t >= b.t && g.bx(b) > g.x);
    if (b && b !== m.b) { m.b = b; m.at = 165 + g.r * 0.6 + (r() - 0.5) * 60 - (r() < 0.05 ? 150 : 0); }
    return { presses: b && !g.y && g.bx(b) - g.x < m.at ? 1 : 0 };
  },
  equilibra(g, r, m) {
    if (g.t >= (m.next ?? 0)) { m.next = g.t + 0.13 + r() * 0.17; const e = g.a + g.v * 0.5; m.dx = r() < 0.09 ? 0 : Math.abs(e) < 0.08 ? 0 : -Math.sign(e); }
    return { dx: m.dx * m.sign };
  },
  esmaga(g, r, m) { m.rate ??= 6 + r() * 4; if (g.t < (m.next ?? 0.3)) return {}; m.next = g.t + (0.7 + r() * 0.6) / m.rate; return { presses: 1 }; },
  naoaperta(g, r, m) { m.early ??= r() < 0.14 ? 1 + r() * 2 : 99; m.wait ??= 0.27 + r() * 0.35; return { presses: g.t > m.early || g.t > g.goAt + m.wait ? 1 : 0 }; },
  conta(g, r, m) { m.at ??= g.look + 0.8 + r() * 2.4; m.pick ??= r() < 0.75 ? g.options.indexOf(g.right) : Math.floor(r() * 4); return g.t > m.at ? { choice: m.pick } : {}; },
  acha(g, r, m) { if (g.t < (m.next ??= 0.9 + r())) return {}; m.next = g.t + 0.9 + r() * 1.3; return { choice: r() < 0.88 ? g.board.odd : Math.floor(r() * 16) }; },
  mira(g, r, m) { m.err ??= r() * 95; if (g.left > 2.6 || Math.abs(g.x - W / 2) > m.err) return {}; m.err = null; return { presses: 1 }; },
};
Object.assign(PILOTS, {
  bandeiras(g, r, m) { if (g.stun > 0 || g.t < (m.next ??= 1.4 + r())) return {}; m.next = g.t + 1.7 + r() * 1.5; return { choice: r() < 0.82 ? g.options.indexOf(g.right) : Math.floor(r() * 4) }; },
  contas(g, r, m) { return PILOTS.bandeiras(g, r, m); },
  corcerta(g, r, m) {
    const w = g.wave;
    if (w !== m.w) { m.w = w; m.go = w.t + 0.25 + r() * 0.5; const own = w.tiles.map((c, i) => [c, i]).filter(q => q[0] === w.target).map(([, i]) => ({ x: (i % 5 + 0.3 + r() * 0.4) * 200, y: (Math.floor(i / 5) + 0.3 + r() * 0.4) * 190 })), d = q => Math.hypot(q.x - g.p.x, q.y - g.p.y); m.next = own.sort((a, b) => d(a) - d(b))[r() < 0.93 ? 0 : own.length - 1]; if (r() < 0.05) m.next = { x: r() * 1000, y: r() * 760 }; }
    if (g.t > m.go) m.to = m.next; return m.to ?? {};
  },
  batatinha(g, r, m) { const near = g.turns.find(w => g.t < w.end); if (near !== m.w) { m.w = near; m.stop = near && near.t + (r() < 0.12 ? 0.6 : r() * 0.22 - 0.25); m.wake = 0.1 + r() * 0.35; m.from = g.t; } return { hold: g.t > m.from + m.wake && (!near || g.t < m.stop) }; },
  memoria(g, r, m) { if (g.showing) { m.next = null; return {}; } m.next ??= g.t + 0.35 + r() * 0.3; if (g.t < m.next) return {}; m.next = g.t + 0.32 + r() * 0.3; return { choice: r() < 0.94 ? g.seq[g.at] : Math.floor(r() * 4) }; },
  corrida(g, r, m) {
    if (!m.max) { m.max = g.max *= 0.86 + r() * 0.12; m.lane = (r() - 0.5) * 3.4; }
    const look = 7 + g.p.v * 0.28, q = g.T.spot(g.i + look, m.lane + Math.sin(g.t * 0.5 + m.lane) * 0.8), a = Math.atan2(q.x - g.p.x, q.z - g.p.z) - g.p.h, e = Math.atan2(Math.sin(a), Math.cos(a));
    if (g.item && !m.hold) m.hold = g.t + 0.6 + r() * 4;
    const use = m.hold && g.t > m.hold; if (use) m.hold = 0;
    return { dx: Math.max(-1, Math.min(1, -e * 3)), item: use };
  },
});
const NONE = { dx: 0, dy: 0, x: null, y: null, presses: 0 };

// Controle automático para a demonstração do tutorial.
export function autopilot(round, rand = Math.random) { const m = { sign: 1 }; return g => ({ ...NONE, ...PILOTS[round.game]?.(g, rand, m) }); }

// Joga a rodada inteira de uma vez e devolve a gravação.
export function simulate(round, rand = Math.random) {
  const g = createGame(round), m = { sign: round.mods.includes('invertido') ? -1 : 1 }, frames = [], dt = 1 / 60;
  if (g.p) { g.p.x = 200 + rand() * 600; g.p.y = 180 + rand() * 400; }
  let last = '', next = 0;
  while (!g.done && g.t < 160) {
    let i = PILOTS[round.game](g, rand, m);
    if (m.sign < 0 && i.x != null) i = { ...i, x: FIELD.w - i.x, y: FIELD.h - i.y };
    g.update(dt, { ...NONE, ...i });
    if (g.drop) frames.push({ t: g.t, act: g.drop });
    if (g.t >= next || g.done) { next = g.t + 0.1; const d = g.snap(); if (String(d) !== last) { last = String(d); frames.push({ t: g.t, d }); } }
  }
  return { frames, result: g.result(), at: g.t };
}
