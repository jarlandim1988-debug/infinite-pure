// Um minigame jogando sozinho, em silêncio, com robôs: a demonstração do tutorial e da galeria.
import { createGame, rivals } from './games.js';
import { autopilot } from './bots.js';
import { openArena } from './arenas.js';
import { LIVE, BUDDIES } from './rules.js';

const quiet = new Proxy({}, { get: () => () => {} });
export class Demo {
  constructor(stage, round, me, friends = 3) {
    this.stage = stage; this.round = { ...round, mods: [], speed: 1, double: false }; this.live = LIVE.has(round.game); this.k = 0;
    this.people = [{ ...me, id: 'eu', name: me.name || 'Você', color: 0, gone: false }, ...Array.from({ length: this.live ? friends : 0 }, (_, i) => ({ id: 'd' + i, name: ['Bipe', 'Mola', 'Chip'][i], avatar: (me.avatar + 2 + i * 3) % BUDDIES, skin: 0, trail: 0, dance: 0, kart: i + 1, color: i + 1 }))];
    this.start();
  }
  start() {
    const round = { ...this.round, seed: Math.floor(Math.random() * 2 ** 31) }, slots = this.people.length; this.peers = {}; this.rest = 0; this.seq = 0; this.bomb = null; this.turn = 0;
    this.cast = this.people.map((p, slot) => { const g = createGame({ ...round, me: p.id, slot, slots, color: p.color }); if (round.game === 'corrida') g.t = 2.3; return { p, g, drive: autopilot(round) }; });
    this.me = this.cast[0].g;
    this.arena = openArena(this.stage, { round, me: this.people[0], players: this.people, peers: this.peers, hud() {}, choices() {}, item() {}, sfx: quiet, demo: true });
  }
  step(dt) {
    const { game } = this.round, all = this.cast;
    if (game === 'batata') return this.potato(dt);
    if (game === 'pegabomba') this.tag();
    for (const c of all) {
      if (c.g.done) continue;
      c.g.rivals = rivals(game, all.filter(o => o !== c && this.peers[o.p.id]).map(o => ({ color: o.p.color, d: this.peers[o.p.id], out: o.g.done })));
      c.g.update(dt, c.drive(c.g));
      for (const d of c.g.out?.splice(0) ?? []) { this.k++; for (const o of all) o.g.act?.({ from: c.p.color, mine: o === c, k: this.k, d }); }
      for (const hit of c.g.hits?.splice(0) ?? []) { all.find(o => o.p.color === hit.to)?.g.hit?.({ from: c.p.color, d: hit.d }); this.arena.hit?.(hit); }
      if (c.g.passed) { this.give(c.g.passed.to); c.g.passed = null; }
      this.peers[c.p.id] = c.g.snap();
    }
  }
  give(color, fresh = false) { this.bomb = color; this.seq++; for (const c of this.cast) c.g.bomb({ color, seq: this.seq, fresh }); }
  tag() {
    const on = this.cast.filter(c => !c.g.done), t = this.me.t;
    if (this.bomb == null && t > this.turn + 0.8 && on.length > 1) { this.blow = t + 6; this.give(on[Math.floor(Math.random() * on.length)].p.color, true); }
    if (this.bomb != null && t > this.blow) { for (const c of this.cast) c.g.explode(this.bomb); this.bomb = null; this.turn = t; }
  }
  potato(dt) {
    const g = this.me;
    if (g.boom == null && g.t >= this.turn) { this.seq++; const mine = this.seq % 2; g.bomb({ holder: mine ? 'eu' : 'robo-bomba', need: 4, seq: this.seq }); this.turn = g.t + (mine ? 1.5 : 0.9); if (this.seq > 7) g.explode('robo-bomba'); }
    this.beat = (this.beat ?? 0) + dt; const hit = this.beat > 0.35; if (hit) this.beat = 0; g.update(dt, { presses: +hit });
  }
  update(dt) {
    for (let left = Math.min(dt, 0.1); left > 1e-4; left -= 1 / 60) this.step(Math.min(left, 1 / 60));
    this.arena.update(this.me, dt); this.stage.render(dt);
    if (this.me.done || this.me.boom != null && this.round.game === 'batata' || this.cast.filter(c => !c.g.done).length < (this.live ? 2 : 1)) { this.rest += dt; if (this.rest > 1.5) this.start(); }
  }
}
