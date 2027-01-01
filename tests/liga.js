// Liga: várias corridas ligadas como numa sala, para os testes. As posições chegam a cada décimo de segundo e os atos passam por todo mundo.
import { createGame } from '../js/games.js';
import { autopilot } from '../js/bots.js';
import { rng } from '../js/rules.js';

export function league({ n = 8, track = 0, speed = 1, seed = 1, every = .095, drive = [] } = {}) {
  const round = { game: 'corrida', track, seed, speed, mods: [] };
  const all = Array.from({ length: n }, (_, i) => { const g = createGame({ ...round, slot: i, slots: n, color: i }), pilot = drive[i] ?? autopilot(round, rng(seed * 31 + i)); return { g, pilot, snap: g.snap(), at: i * .013, log: {} }; });
  const L = {
    all, t: 0, k: 0, acts: [],
    send(from, d) { const k = ++L.k; L.acts.push({ t: L.t, from, k, d }); for (const q of all) q.g.act({ from, mine: q.g.color === from, k, d }); },
    step(dt = 1 / 60) {
      L.t += dt;
      for (const q of all) if (L.t >= q.at) { q.at = L.t + every; q.snap = q.g.snap(); q.row = { color: q.g.color, x: q.snap[0] / 100, z: q.snap[1] / 100, h: q.snap[2] / 100, prog: q.snap[3] / 1000, state: q.snap[4] }; }
      for (const q of all) { q.g.rivals = all.filter(o => o !== q && o.row).map(o => o.row); q.g.update(dt, { dx: 0, dy: 0, item: false, confirm: 0, ...q.pilot(q.g) }); if (q.g.event) q.log[q.g.event] = (q.log[q.g.event] ?? 0) + 1; }
      for (const q of all) for (const d of q.g.out.splice(0)) L.send(q.g.color, d);
    },
    run(secs) { for (let t = 0; t < secs && !all.every(q => q.g.done); t += 1 / 60) L.step(); return L; },
  };
  return L;
}
// Põe um kart parado ou andando num ponto da pista, já depois da largada.
export function put(g, run, side = 0, v = 0) {
  const q = g.T.spot(run, side), i = ((Math.round(run) % g.T.n) + g.T.n) % g.T.n; g.t = Math.max(g.t, 5); g.i = i; g.run = Math.round(run); g.side = side;
  Object.assign(g.p, { x: q.x, z: q.z, h: q.h, v, vx: Math.sin(q.h) * v, vz: Math.cos(q.h) * v, kx: 0, kz: 0 });
}
