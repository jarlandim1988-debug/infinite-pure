// Robôs que jogam os minigames com reflexos parecidos com os de gente.
import { createGame, FIELD, W } from './games.js';
import { HOUSES } from './games2.js';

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
const quizBot = (g, r, m) => PILOTS.bandeiras(g, r, m);
Object.assign(PILOTS, {
  cortrocada: quizBot, capitais: quizBot, letra: quizBot,
  bolas(g, r, m) {
    if (g.t < (m.next ?? 0)) return m.to ?? {}; m.next = g.t + 0.1 + r() * 0.12; const p = g.p, risk = (x, y) => { let v = Math.hypot(x - 500, y - 380) * 0.12; for (const b of g.balls) { if (!g.live(b)) continue; const [bx, by] = g.at(b), along = b.dir === 0 ? x - bx : b.dir === 1 ? bx - x : b.dir === 2 ? y - by : by - y, off = Math.abs((b.dir < 2 ? y : x) - b.lane); if (along > -90 && along < 620 && off < b.r + p.r + 35) v += (900 - along) * (1 - off / 240); } return v; };
    let best = risk(p.x, p.y) - 25; m.to = { x: p.x, y: p.y }; for (let i = 0; i < 12; i++) { const a = r() * 6.28, l = 70 + r() * 190, x = Math.max(55, Math.min(945, p.x + Math.cos(a) * l)), y = Math.max(55, Math.min(705, p.y + Math.sin(a) * l)), v = risk(x, y) + l * 0.2; if (v < best) { best = v; m.to = { x, y }; } } return m.to;
  },
  entrega(g, r, m) { if (g.t < (m.next ?? 0.3)) return m.to ?? {}; m.next = g.t + 0.2 + r() * 0.3; const [x, y] = g.carry ? HOUSES[g.job.house] : [g.job.x, g.job.y]; return m.to = { x, y }; },
  labirinto(g, r, m) { const c = g.cell(); if (g.t < (m.next ?? 0.5 + r())) return m.to ?? {}; m.next = g.t + 0.12 + r() * 0.14; const n = g.route(); if (n == null) return {}; const [x, y] = g.center(n), [cx, cy] = g.center(c), side = Math.abs(x - cx) > 1; if (r() < 0.1) { m.next = g.t + 0.5; return m.to = { x: cx, y: cy }; } return m.to = side && Math.abs(g.p.y - cy) > 22 ? { x: cx, y: cy } : !side && Math.abs(g.p.x - cx) > 22 ? { x: cx, y: cy } : { x, y }; },
  voa(g, r, m) { const b = g.gates.find(b => g.t >= b.t && g.bx(b) > g.x - 100); if (b !== m.b) { m.b = b; m.off = -70 + (r() - 0.5) * 70 - (r() < 0.06 ? 90 : 0); } return { presses: g.y < (b?.mid ?? 520) + m.off && g.vy < 120 ? 1 : 0 }; },
  torre(g, r, m) { m.err ??= 8 + r() * 55; const d = g.x - g.floors.at(-1).x; if (g.wait > -0.25 || Math.abs(d) > Math.min(m.err, g.w * 0.6)) return {}; m.err = null; return { presses: 1 }; },
  giragira(g, r, m) { const w = g.rate(g.t), left = g.left() / w; m.at ??= 0.29 + (r() - 0.5) * 0.17 - (r() < 0.04 ? 0.25 : 0); if (g.y || g.t < 0.6 || left > m.at || left < 0.02) return {}; m.at = null; return { presses: 1 }; },
  balao(g, r, m) { if (g.n !== m.n) { m.n = g.n; m.to = 0.42 + r() * 0.4; m.from = g.t + (g.wait > 0 ? 0.75 : 0) + 0.3; } return { hold: g.t > m.from && g.size < m.to }; },
  pescaria(g, r, m) { const b = g.bite; if (b && b !== m.b) { m.b = b; m.at = b.t + 0.32 + r() * 0.4; if (b.fake && r() < 0.75) m.at = 99; else if (b.fake) m.at = b.t + 0.2; } if (m.at && g.t >= m.at) { m.at = 0; return { presses: 1 }; } return {}; },
  lenhador(g, r, m) { m.rate ??= 0.19 + r() * 0.12; if (g.stun || g.t < (m.next ?? 0.5)) return {}; m.next = g.t + m.rate * (0.8 + r() * 0.5); const a = g.logs[g.n], b = g.logs[g.n + 1]; let s = a ? -a : b ? -b : r() < 0.5 ? 1 : -1; if (r() < 0.05) s = -s; return { navX: s }; },
  copos(g, r, m) { if (!g.asking || g.pick != null) { m.at = null; return {}; } m.at ??= g.t + 0.4 + r() * 0.7; if (g.t < m.at) return {}; m.at = null; return { choice: r() < 0.93 - g.cycle * 0.1 ? g.right : Math.floor(r() * 3) }; },
  danca(g, r, m) { const n = g.notes.find(n => !n.state); if (n !== m.n) { m.n = n; m.at = n ? n.t + (r() - 0.5) * 0.36 : 99; } if (!n || g.t < m.at) return {}; m.at = 99; const d = r() < 0.92 ? n.d : Math.floor(r() * 4); return { navX: d === 0 ? -1 : d === 3 ? 1 : 0, navY: d === 1 ? 1 : d === 2 ? -1 : 0 }; },
  crono(g, r, m) { m.at ??= g.goal + (r() + r() + r() - 1.5) * 0.85; return { presses: g.t >= m.at ? 1 : 0 }; },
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
