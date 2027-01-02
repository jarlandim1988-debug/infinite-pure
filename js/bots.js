// Robôs que jogam os minigames com reflexos parecidos com os de gente.
import { createGame, FIELD, W } from './games.js';
import { HOUSES } from './games2.js';
import { LANE } from './brawl.js';
import { PUSHY } from './rules.js';
import { HALF } from './track.js';

// Piloto de kart: segue uma linha na pista, desvia de cascas, derrapa nas curvas longas, usa itens com juízo e erra de vez em quando.
const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), lim = (v, k = 1) => Math.max(-k, Math.min(k, v));
function racer(g, r, m) {
  const T = g.T, p = g.p, all = g.rivals, bend = (from, to) => { let s = 0; for (let i = from; i <= to; i++) s += T.bend[(g.i + i) % T.n]; return s / (to - from + 1); }, gap = s => ((s - g.i) % T.n + T.n) % T.n;
  if (!m.max) { m.max = g.max * (.84 + r() * .11) * (m.gift ?? 1); m.lane = (r() - .5) * 3.4; m.skill = r(); m.press = r() < .45 ? 2.68 + r() * .25 : r() < .25 ? 1.8 + r() * .7 : 9; m.next = 0; m.oops = 7 + r() * 9; m.dx = 0; m.to = m.lane; m.saw = new Map(); }
  if (!g.started) { if (g.t < m.press) return {}; m.press = 9; return { item: true }; }
  if (g.t >= m.next) {
    m.next = g.t + .12 + r() * .12; const turn = bend(12, 22); let mean = g.prog, to = m.lane * .6 + (m.skill > .3 && !m.slide && Math.abs(turn) > .03 && Math.abs(bend(0, 6)) < .02 ? -lim(turn * 30) * 2.2 : lim(bend(6, 16) * 20) * 1.3); // abre antes da curva e fecha nela
    for (const o of all) mean += Math.min(o.prog, g.laps); mean /= all.length + 1; g.max = m.max * (1 - lim((g.prog - mean) * .4, .07)); // o pelotão anda junto: quem dispara alivia, quem fica acelera
    for (const q of g.pads) { const d = gap(q.s); if (d > 2 && d < 20 && m.skill > .35) to = q.side; }
    if (!g.item) { let best = 9; for (const q of g.boxes) { const d = gap(q.s), far = Math.abs(q.side - g.side) + Math.abs(q.side - m.lane) * .5; if (d > 2 && d < 24 && g.t + d / 20 >= q.back && far < best) { best = far; to = q.side; } } }
    for (const o of all) { const e = (o.prog - g.prog) * T.n, s = T.side(g.i + e, o.x, o.z); if (e > -2 && e < 7 && Math.abs(s - to) < 1.9) to = s + (g.side > s ? 2.1 : -2.1); }
    for (const q of g.traps) { const d = gap(q.i); if (d < 1 || d > 15) continue; if (!m.saw.has(q.k)) m.saw.set(q.k, r() < .5 + m.skill * .42); if (m.saw.get(q.k) && Math.abs(q.side - to) < 1.7) to = q.side + (q.side > 0 ? -2 : 2); }
    m.to = lim(to, HALF - .7);
  }
  const look = 6 + p.v * .3, c = T.list[(g.i + Math.round(look)) % T.n], e = angle(Math.atan2(c.x - c.fz * m.to - p.x, c.z + c.fx * m.to - p.z) - p.h); let dx = lim(-e * 3);
  // curva longa: vira tudo e segura, até a pista endireitar
  const long = bend(3, 13), way = Math.sign(long);
  if (m.slide) { if (-e * m.slide < -.38 || bend(3, 7) * m.slide < .012 || g.side * m.slide > HALF - .3 || g.t > m.until || g.spin) m.slide = 0; else dx = m.slide; }
  else if (m.skill > .3 && p.v > g.max * .75 && Math.abs(long) > .036 && -e * way > .05 && g.side * way < 1.8) { m.slide = way; m.until = g.t + .95 + r() * 1.3; }
  // distração: o volante fica torto por um instante
  if (g.t > m.oops) { m.oops = g.t + 6 + r() * 8 + m.skill * 6; m.lost = g.t + .2 + r() * .35; m.bad = lim(m.dx * .6 + (r() - .5) * 1.2); m.slide = 0; }
  if (g.t < m.lost) dx = m.bad; m.dx = dx;
  if (g.item !== m.item) { m.item = g.item; m.hold = g.t + .5 + r() * 2.5; m.late = m.hold + 4 + r() * 5; }
  return { dx, item: !!g.item && !g.spin && g.t > m.hold - (g.item === 'escudo' && g.hunted ? 2 : 0) && (g.t > m.late || wise(g, m, long, all)) };
}
// A hora certa de cada item.
function wise(g, m, long, all) {
  if (g.item === 'turbo') return Math.abs(long) < .026;
  if (g.item === 'casca') return all.some(o => { const d = (g.prog - o.prog) * g.T.n; return d > 2 && d < 16; });
  if (g.item === 'foguete') { const q = g.target(); return !!q && (q.prog - g.prog) * g.T.n < 70; }
  if (g.item === 'escudo') return g.hunted;
  return all.filter(o => o.prog > g.prog && o.prog < g.laps).length > 1;
}

export const PILOTS = {
  desvia(g, r, m) {
    if (g.t >= (m.next ?? 0)) {
      const slow = m.slow ?? 1; m.next = g.t + (0.12 + r() * 0.16) * slow;
      const near = g.drops.filter(d => d.t < g.t - 0.15 * slow * slow && d.land > g.t && d.land - g.t < 0.95), p = g.p;
      if (near.some(d => Math.hypot(d.x - p.x, d.y - p.y) < d.r + p.r + 15)) {
        let best = -1e9;
        for (let i = 0; i < 14; i++) { const a = r() * 6.28, l = 80 + r() * 170, x = Math.max(60, Math.min(940, p.x + Math.cos(a) * l)), y = Math.max(60, Math.min(700, p.y + Math.sin(a) * l)); const v = Math.min(200, ...near.map(d => Math.hypot(d.x - x, d.y - y))) - l * 0.15; if (v > best) { best = v; m.to = { x, y }; } }
      } else if (r() < 0.12) m.to = { x: 200 + r() * 600, y: 150 + r() * 460 };
    }
    return m.to ?? {};
  },
  pega(g, r, m) {
    if (g.t >= (m.next ?? 0)) { m.next = g.t + (0.25 + r() * 0.35) * (m.slow ?? 1); const c = g.items.filter(i => g.live(i) && !i.fake).sort((a, b) => Math.hypot(a.x - g.p.x, a.y - g.p.y) - Math.hypot(b.x - g.p.x, b.y - g.p.y))[0]; m.to = c && { x: c.x, y: c.y }; }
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
    if (w !== m.w) { m.w = w; m.go = w.t + (0.25 + r() * 0.5) * (m.slow ?? 1); const own = w.tiles.map((c, i) => [c, i]).filter(q => q[0] === w.target).map(([, i]) => ({ x: (i % 5 + 0.3 + r() * 0.4) * 200, y: (Math.floor(i / 5) + 0.3 + r() * 0.4) * 190 })), d = q => Math.hypot(q.x - g.p.x, q.y - g.p.y); m.next = own.sort((a, b) => d(a) - d(b))[r() < 0.93 ? 0 : own.length - 1]; if (r() < 0.05) m.next = { x: r() * 1000, y: r() * 760 }; }
    if (g.t > m.go) m.to = m.next; return m.to ?? {};
  },
  batatinha(g, r, m) { const near = g.turns.find(w => g.t < w.end); if (near !== m.w) { m.w = near; m.stop = near && near.t + (r() < 0.12 ? 0.6 : r() * 0.22 - 0.25); m.wake = 0.1 + r() * 0.35; m.from = g.t; } return { hold: g.t > m.from + m.wake && (!near || g.t < m.stop) }; },
  memoria(g, r, m) { if (g.showing) { m.next = null; return {}; } m.next ??= g.t + 0.35 + r() * 0.3; if (g.t < m.next) return {}; m.next = g.t + 0.32 + r() * 0.3; return { choice: r() < 0.94 ? g.seq[g.at] : Math.floor(r() * 4) }; },
  corrida(g, r, m) { return racer(g, r, m); },
});
const quizBot = (g, r, m) => PILOTS.bandeiras(g, r, m);
Object.assign(PILOTS, {
  cortrocada: quizBot, letra: quizBot,
  bolas(g, r, m) {
    if (g.t < (m.next ?? 0)) return m.to ?? {}; m.next = g.t + (0.1 + r() * 0.12) * (m.slow ?? 1) ** 2; const p = g.p, risk = (x, y) => { let v = Math.hypot(x - 500, y - 380) * 0.12; for (const b of g.balls) { if (!g.live(b)) continue; const [bx, by] = g.at(b), along = b.dir === 0 ? x - bx : b.dir === 1 ? bx - x : b.dir === 2 ? y - by : by - y, off = Math.abs((b.dir < 2 ? y : x) - b.lane); if (along > -90 && along < 620 && off < b.r + p.r + 35) v += (900 - along) * (1 - off / 240); } return v; };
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
// ---------- jogos de empurrão ----------
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const closest = (g, list = g.rivals ?? []) => list.filter(o => o.state < 3 && Math.abs(o.z ?? 0) < 80).sort((a, b) => gap(a, g.p) - gap(b, g.p))[0];
Object.assign(PILOTS, {
  empurra(g, r, m) {
    const p = g.p, soon = g.t + 0.35, c = g.center(soon), R = g.radius(soon), far = Math.hypot(p.x - c.x, p.y - c.y), o = closest(g);
    m.brave ??= 0.45 + r() * 0.55; m.side ??= 0;
    if (far > R - 95 - (1 - m.brave) * 60) return { x: c.x, y: c.y }; // longe da beirada
    if (!o) return { x: c.x, y: c.y };
    const d = gap(o, p), ox = o.x - c.x, oy = o.y - c.y, ol = Math.hypot(ox, oy) || 1, out = ((o.x - p.x) * ox + (o.y - p.y) * oy) / (d || 1) / ol; // empurra para fora?
    if (d < 165 && !p.wait && out > 0.15 && g.t > (m.next ?? 0)) { m.next = g.t + 0.35 + r() * 0.9; if (r() < 0.55 + 0.4 * m.brave) return { x: o.x, y: o.y, presses: 1 }; }
    // procura ficar entre o centro e o adversário
    if (g.t > (m.think ?? 0)) { m.think = g.t + 0.2 + r() * 0.25; m.side = (r() - 0.5) * 110; }
    return { x: c.x + ox * 0.55 - oy / ol * m.side, y: c.y + oy * 0.55 + ox / ol * m.side };
  },
  chaocai(g, r, m) {
    const p = g.p, n = g.tiles.length / 3, from = g.level * n; if (g.drop || (g.t < (m.next ?? 0) && m.to && m.level === g.level)) return m.to ?? {};
    const o = closest(g, g.rivals.filter(o => o.extra === g.level)); if (o && gap(o, p) < 145 && !p.wait && g.t > (m.shove ?? 2)) { m.shove = g.t + 0.7 + r() * 1.5; if (r() < 0.5) return { x: o.x, y: o.y, presses: 1 }; }
    const here = g.tile(p.x, p.y); m.level = g.level; m.calm ??= 0.3 + r() * 0.7;
    // espera a placa começar a tremer antes de sair: gasta menos chão
    if (here >= 0 && g.tiles[here] != null && g.t - g.tiles[here] < 0.3 * m.calm && m.to && gap(m.to, p) < 60) return m.to;
    m.next = g.t + 0.12 + r() * 0.14; let best = -1e9;
    for (let i = from; i < from + n; i++) {
      if (g.gone(i)) continue; const q = g.mid(i), d = gap(q, p); if (d > 300) continue;
      let v = -d * 0.016 - (g.tiles[i] != null ? 4 : 0) + r() * 1.2;
      for (let j = from; j < from + n; j++) if (j !== i && g.tiles[j] == null && gap(g.mid(j), q) < 165) v += 0.5;
      for (const o of g.rivals) if (o.state < 3 && o.extra === g.level && gap(o, q) < 120) v -= 0.8;
      for (const k of [0.35, 0.7]) if (d > 120 && !g.solid(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k)) v -= 2.4; // tem buraco no caminho
      if (v > best) { best = v; m.to = { x: q.x, y: q.y }; }
    }
    const t = m.to ?? p, hole = gap(t, p) > 110 && !g.solid(p.x + (t.x - p.x) * 0.5, p.y + (t.y - p.y) * 0.5); // investida pula buraco
    return { ...t, presses: hole && !p.wait && r() < 0.8 ? 1 : 0 };
  },
  pegabomba(g, r, m) {
    const p = g.p, inside = q => ({ x: Math.max(70, Math.min(930, q.x)), y: Math.max(70, Math.min(690, q.y)) });
    if (g.mine) { const o = closest(g); if (!o) return {}; m.lag ??= 0.5 + r() * 0.5; return { x: o.x + (o.x - (m.ox ?? o.x)) * 4 * m.lag, y: o.y + (o.y - (m.oy ?? o.y)) * 4 * m.lag, presses: gap(o, p) < 190 && gap(o, p) > 90 && !p.wait && r() < 0.05 ? 1 : 0, ...(m.ox = o.x, m.oy = o.y, {}) }; }
    const h = g.rivals.find(o => o.color === g.holder);
    if (g.t > (m.next ?? 0)) {
      m.next = g.t + 0.16 + r() * 0.2; let best = -1e9;
      for (let i = 0; i < 12; i++) { const a = r() * 6.283, q = inside({ x: p.x + Math.cos(a) * 230, y: p.y + Math.sin(a) * 230 }); let v = -Math.hypot(q.x - 500, q.y - 380) * 0.28 + r() * 60; if (h) v += Math.min(520, gap(q, h)) - Math.max(0, 200 - gap({ x: (q.x + p.x) / 2, y: (q.y + p.y) / 2 }, h)) * 2; if (v > best) { best = v; m.to = q; } }
    }
    return { ...m.to, presses: h && gap(h, p) < 170 && !p.wait && r() < 0.03 ? 1 : 0 };
  },
  pista(g, r, m) {
    const p = g.p, s = g.part(p.y + 50), near = (a, b, n) => Math.max(-1, Math.min(1, (a - b) / n)); m.lane ??= 330 + r() * 340; m.care ??= 0.6 + r() * 0.4;
    let x = m.lane, go = 1, jump = 0; if (s !== m.s) { m.s = s; m.door = {}; m.lane = 330 + r() * 340; }
    if (s?.kind === 'barras') for (const h of s.hubs) { const dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy); if (d > h.len + 60) continue; const at = Math.atan2(dy, dx), w = Math.abs(h.w); let left = Math.sign(h.w) * (at - g.arm(h)) % Math.PI; if (left < 0) left += Math.PI; if (left / w < 0.2 + 0.08 * m.care && d > 50) jump = r() < 0.35 ? 1 : 0; x = h.x < 500 ? 690 : 310; }
    if (s?.kind === 'pistoes') { const q = s.rams.find(q => q.y > p.y - 20); if (q) { const d = q.y - p.y, eta = Math.max(0, d / 540); x = q.side < 0 ? 660 : 340; if (d < 190 && d > 60 && m.care > r() * 0.7 && [0, 0.12, 0.25].some(k => g.reach(q, g.t + eta + k) > 0.05)) go = d > 120 ? 0.25 : 0; } }
    if (s?.kind === 'vaos') { const q = s.gaps.find(([a]) => p.y < a + 20); if (q && q[0] - p.y < 42) jump = 1; }
    if (s?.kind === 'gelo') { x = g.bendX(s, Math.min(s.end - 1, Math.max(s.y, p.y + 95))) - p.vx * 0.12; go = Math.abs(x - p.x) > 110 ? 0.3 : 0.85; }
    if (s?.kind === 'esteiras') x = 120 + (s.belts.indexOf(Math.max(...s.belts)) + 0.5) * LANE.half * 2 / 3;
    if (s?.kind === 'bolas') { if (g.t > (m.look ?? 0)) { m.look = g.t + 0.22; m.free = s.lanes.map(q => ({ x: q.x, v: Math.min(...[0, 0.25, 0.5].map(k => { const d = g.ballY(s, q, g.t + k) - p.y; return d < -90 ? 700 : d; })) - Math.abs(q.x - p.x) * 0.6 })).sort((a, b) => b.v - a.v)[0].x; } x = m.free ?? x; }
    if (s?.kind === 'portas') { const w = s.walls.find(w => w.y > p.y); if (w) { const k = s.walls.indexOf(w), open = w.open.indexOf(true); m.door[k] ??= Math.floor(r() * 4); if (p.stun && p.ky < -100 && g.t > (m.bump ?? 0)) { m.bump = g.t + 0.6; m.door[k] = (m.door[k] + 1 + Math.floor(r() * 2)) % 4; } x = 120 + 95 + (open >= 0 ? open : m.door[k]) * 190; if (w.y - p.y < 130 && Math.abs(x - p.x) > 60) go = 0; } }
    return { dx: near(x, p.x, 50), dy: -go, presses: jump };
  },
});
Object.assign(PILOTS, {
  morro(g, r, m) {
    const p = g.p, z = g.zone(g.t + 0.3), o = closest(g); if (g.t > (m.think ?? 0)) { m.think = g.t + (0.25 + r() * 0.4) * (m.slow ?? 1); const a = r() * 6.283, l = r() * z.r * 0.55; m.dx = Math.cos(a) * l; m.dy = Math.sin(a) * l; }
    if (o && gap(o, p) < 155 && !p.wait && g.t > (m.next ?? 1) && gap(o, z) < z.r + 60) { m.next = g.t + 0.5 + r() * 1.1; if (r() < 0.6) return { x: o.x, y: o.y, presses: 1 }; }
    return { x: z.x + (m.dx ?? 0), y: z.y + (m.dy ?? 0) };
  },
  pinta(g, r, m) {
    const p = g.p; if (m.to && g.t < m.next && gap(m.to, p) > 26) return m.to; m.next = g.t + (0.5 + r() * 0.4) * (m.slow ?? 1); let best = -1e9;
    g.owner.forEach((c, i) => { if (c === g.color) return; const q = g.mid(i), d = gap(q, p); if (d > 420) return; const v = -d * 0.02 + (c != null ? 1.2 : 0) + r() * 2.4; if (v > best) { best = v; m.to = q; } });
    for (const b of g.buckets) if (g.on(b) && gap(g.mid(b.i), p) < 430 && r() < 0.7) m.to = g.mid(b.i);
    const o = closest(g); return { ...m.to, presses: o && gap(o, p) < 140 && !p.wait && r() < 0.25 ? 1 : 0 };
  },
  coroa(g, r, m) {
    const p = g.p, inside = q => ({ x: clampTo(q.x, 60, 940), y: clampTo(q.y, 60, 700) });
    if (g.mine) {
      if (g.t > (m.next ?? 0)) { m.next = g.t + (0.16 + r() * 0.2) * (m.slow ?? 1); let best = -1e9; for (let i = 0; i < 12; i++) { const a = r() * 6.283, q = inside({ x: p.x + Math.cos(a) * 230, y: p.y + Math.sin(a) * 230 }); const v = Math.min(...g.rivals.filter(o => o.state < 3).map(o => gap(o, q)), 480) - Math.hypot(q.x - 500, q.y - 380) * 0.3 + r() * 70; if (v > best) { best = v; m.to = q; } } }
      return { ...m.to };
    }
    const k = g.rivals.find(o => o.color === g.holder), to = k ?? g.spot; m.lag ??= 0.4 + r() * 0.6; const x = to.x + (k ? (k.x - (m.ox ?? k.x)) * 5 * m.lag : 0), y = to.y + (k ? (k.y - (m.oy ?? k.y)) * 5 * m.lag : 0); m.ox = k?.x; m.oy = k?.y;
    const near = k && gap(k, p) < 165 && !p.wait && g.t > (m.jab ?? 0); if (near) m.jab = g.t + (0.35 + r() * 0.7) * (m.slow ?? 1); return { x: near ? k.x : x, y: near ? k.y : y, presses: near && r() < 0.75 ? 1 : 0 };
  },
});
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
// Nos jogos de andar, o robô às vezes resolve empurrar quem está perto.
function shove(g, r, m) {
  const o = closest(g); if (!o || g.p.wait || g.t < (m.shove ?? 1.5)) return null;
  m.shove = g.t + 0.5 + r() * 1.2; return gap(o, g.p) < 150 && r() < 0.3 ? { x: o.x, y: o.y, presses: 1 } : null;
}
const SHOVERS = new Set(['desvia', 'corcerta', 'bolas', 'pega', 'entrega'].filter(k => PUSHY.has(k)));

const NONE = { dx: 0, dy: 0, x: null, y: null, presses: 0 };

// Controle automático: a demonstração do tutorial e os robôs ao vivo.
// skill: 0 fácil, 1 normal, 2 difícil
export const SKILLS = ['Fácil', 'Normal', 'Difícil'];
export function autopilot(round, rand = Math.random, skill = 1) {
  const m = { sign: 1, gift: [0.93, 1, 1.05][skill], slow: [1.9, 1, 0.75][skill] }, pace = [0.8, 1, 1.07][skill];
  return g => { const i = { ...NONE, pace, ...((SHOVERS.has(round.game) && shove(g, rand, m)) || PILOTS[round.game]?.(g, rand, m)) }; if (!skill && i.presses && PUSHY.has(round.game) && round.game !== 'pista' && rand() < 0.6) i.presses = 0; return i; };
}
const better = (a, b) => a.failed !== b.failed ? !a.failed : a.score > b.score;
// Nos jogos em que ele joga escondido: o difícil fica com a melhor de três tentativas, e o fácil com a pior.
export function attempt(round, rand, skill = 1) { let best = simulate(round, rand); for (let i = 0; i < 2 && skill !== 1; i++) { const r = simulate(round, rand); if (better(r.result, best.result) === (skill === 2)) best = r; } return best; }

// Joga a rodada inteira de uma vez e devolve a gravação. Sem ninguém por perto: o que ele manda volta para ele mesmo.
export function simulate(round, rand = Math.random) {
  const g = createGame(round), m = { sign: round.mods.includes('invertido') ? -1 : 1 }, frames = [], dt = 1 / 60;
  if (g.p && !['corrida', 'labirinto', 'pista', 'empurra', 'chaocai'].includes(round.game)) { g.p.x = 200 + rand() * 600; g.p.y = 180 + rand() * 400; }
  let last = '', next = 0, k = 0;
  while (!g.done && g.t < 160) {
    let i = PILOTS[round.game](g, rand, m);
    if (m.sign < 0 && i.x != null) i = { ...i, x: FIELD.w - i.x, y: FIELD.h - i.y };
    g.update(dt, { ...NONE, ...i });
    for (const d of g.out?.splice(0) ?? []) g.act({ from: g.color ?? 0, mine: true, k: ++k, d });
    if (g.t >= next || g.done) { next = g.t + 0.1; const d = g.snap(); if (String(d) !== last) { last = String(d); frames.push({ t: g.t, d }); } }
  }
  return { frames, result: g.result(), at: g.t };
}
