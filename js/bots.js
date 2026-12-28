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
const NONE = { dx: 0, dy: 0, x: null, y: null, presses: 0 };

// Joga a rodada inteira de uma vez e devolve a gravação.
export function simulate(round, rand = Math.random) {
  const g = createGame(round), m = { sign: round.mods.includes('invertido') ? -1 : 1 }, frames = [], dt = 1 / 60;
  if (g.p) { g.p.x = 200 + rand() * 600; g.p.y = 180 + rand() * 400; }
  let last = '', next = 0;
  while (!g.done && g.t < 20) {
    let i = PILOTS[round.game](g, rand, m);
    if (m.sign < 0 && i.x != null) i = { ...i, x: FIELD.w - i.x, y: FIELD.h - i.y };
    g.update(dt, { ...NONE, ...i });
    if (g.t >= next || g.done) { next = g.t + 0.1; const d = g.snap(); if (String(d) !== last) { last = String(d); frames.push({ t: g.t, d }); } }
  }
  return { frames, result: g.result(), at: g.t };
}
