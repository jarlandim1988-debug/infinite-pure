// O anfitrião: sorteia, marca o tempo, soma pontos e avisa todo mundo.
import { buildMatch, buildRace, scoreRound, finalRank, cleanName, DURATION, TIMES, MAX_PLAYERS, MAX_ROUNDS, SKINS, BUDDIES } from './rules.js';
import { simulate, autopilot } from './bots.js';
import { createGame, raceScore } from './games.js';

const GHOST = 'robo-bomba';

export class Host {
  constructor(emit, { rand = Math.random } = {}) {
    this.emit = emit; this.rand = rand;
    this.players = new Map(); this.rounds = 5; this.mode = 'minigames'; this.phase = 'lobby'; this.timers = new Set();
  }
  after(sec, fn) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, sec * 1000);
    this.timers.add(t);
  }
  clear() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); }
  get active() { return [...this.players.values()].filter(p => !p.gone); }
  rows() { return [...this.players.values()].map(({ id, name, avatar, color, skin, bot, total, wins, gone }) => ({ id, name, avatar, color, skin, bot, total, wins, gone })); }

  // Devolve o motivo da recusa, ou null se entrou.
  add({ id, name, avatar, skin, bot = false }) {
    if (this.phase !== 'lobby') return 'busy';
    if (this.players.size >= MAX_PLAYERS) return 'full';
    const used = new Set([...this.players.values()].map(p => p.color)), a = Number.isInteger(avatar) && avatar >= 0 && avatar < BUDDIES ? avatar : 0;
    let color = 0; // cada um tem uma cor só sua, já que o personagem pode repetir
    while (used.has(color)) color++;
    this.players.set(id, { id, name: cleanName(name), avatar: a, color, skin: Number.isInteger(skin) && skin > 0 && skin <= SKINS ? skin : 0, bot, total: 0, wins: 0, gone: false });
    this.lobby();
    return null;
  }
  remove(id) {
    const p = this.players.get(id);
    if (!p || p.gone) return;
    if (this.phase === 'lobby') { this.players.delete(id); return this.lobby(); }
    p.gone = true;
    this.emit({ type: 'left', id });
    if (this.phase === 'tutorial') return this.checkReady();
    if (this.phase !== 'round') return;
    if (this.bomb?.holder === id) this.passBomb();
    this.checkAllIn();
  }
  lobby() { this.emit({ type: 'lobby', players: this.rows(), rounds: this.rounds, mode: this.mode }); }
  setRounds(n) {
    if (this.phase !== 'lobby' || !Number.isInteger(n)) return;
    this.rounds = Math.max(1, Math.min(MAX_ROUNDS, n));
    this.lobby();
  }
  setMode(mode) {
    if (this.phase !== 'lobby' || !['minigames', 'corrida'].includes(mode) || mode === this.mode) return;
    this.mode = mode; this.rounds = mode === 'corrida' ? 3 : 5; this.lobby();
  }
  toLobby() {
    this.clear(); this.phase = 'lobby'; this.bomb = null;
    for (const p of [...this.players.values()]) { if (p.gone) this.players.delete(p.id); p.total = p.wins = 0; }
    this.lobby();
  }
  start() {
    if (this.phase !== 'lobby' || this.players.size < 2) return;
    this.plan = (this.mode === 'corrida' ? buildRace : buildMatch)(Math.floor(this.rand() * 2 ** 31), this.rounds);
    this.index = -1;
    this.next();
  }
  next() {
    this.clear(); this.bomb = null;
    const round = this.round = this.plan[++this.index];
    if (!round) {
      this.phase = 'end';
      return this.emit({ type: 'end', rows: finalRank(this.rows()) });
    }
    this.phase = 'tutorial'; this.results = new Map(); this.ready = new Set(this.active.filter(p => p.bot).map(p => p.id)); this.last = new Map(); this.acts = 0; this.bots = null; this.hurry = false;
    this.emit({ type: 'round', ...round });
    this.after(TIMES.roulette + TIMES.tutorial, () => this.go());
  }
  // Tutorial: começa quando todos apertam Pronto, ou quando o tempo acaba.
  checkReady() {
    this.emit({ type: 'ready', n: this.round.n, ids: [...this.ready] });
    if (this.active.every(p => this.ready.has(p.id))) { this.clear(); this.after(0.5, () => this.go()); }
  }
  go() {
    const round = this.round, intro = TIMES.order;
    this.clear(); this.phase = 'round'; this.emit({ type: 'go', n: round.n });
    if (round.game === 'batata') return this.after(intro + 0.3, () => this.startBomb());
    this.after(intro + DURATION[round.game] + TIMES.grace, () => this.close());
    if (round.game === 'corrida') return this.after(intro, () => this.raceBots());
    this.active.forEach((p, slot) => { if (p.bot) this.playBot(p, intro, slot); });
  }
  // O robô joga de verdade, em segredo, e depois a gente mostra a gravação no tempo certo.
  playBot(p, intro, slot) {
    const { frames, result, at } = simulate({ ...this.round, slot }, this.rand), n = this.round.n;
    for (const f of frames) this.after(intro + f.t, () => this.receive(p.id, f.act ? { type: 'act', n, d: f.act } : { type: 'pos', n, d: f.d }));
    this.after(intro + at + 0.05, () => this.receive(p.id, { type: 'result', n, ...result }));
  }
  // Na corrida os robôs correm ao vivo aqui, com o mesmo jogo das pessoas: veem os outros, usam itens e levam pancada.
  raceBots() {
    const n = this.round.n, list = this.active, bots = this.bots = list.flatMap((p, slot) => p.bot ? [{ p, sent: 0, drive: autopilot(this.round, this.rand), g: createGame({ ...this.round, slot, slots: list.length, color: p.color }) }] : []), dt = 1 / 60; let before = Date.now(), left = 0;
    const tick = () => {
      if (this.phase !== 'round' || this.round.n !== n || this.bots !== bots) return;
      const now = Date.now(); left = Math.min(.5, left + (now - before) / 1000); before = now;
      for (; left >= dt; left -= dt) for (const b of bots) {
        if (b.p.gone) continue; const g = b.g;
        g.rivals = this.active.filter(o => o !== b.p && this.last.has(o.id)).map(o => { const d = this.last.get(o.id); return { color: o.color, x: d[0] / 100, z: d[1] / 100, h: d[2] / 100, prog: d[3] / 1000, state: d[4] }; });
        g.update(dt, { dx: 0, dy: 0, item: false, confirm: 0, ...b.drive(g) });
        for (const d of g.out.splice(0)) this.receive(b.p.id, { type: 'act', n, d });
        if (g.t >= b.sent) { b.sent = g.t + .095; this.receive(b.p.id, { type: 'pos', n, d: g.snap() }); }
        if (g.done && !b.over) { b.over = true; this.receive(b.p.id, { type: 'result', n, ...g.result() }); }
      }
      this.after(.03, tick);
    };
    tick();
  }
  receive(id, m) {
    const p = this.players.get(id);
    if (!p || p.gone || !m) return;
    if (this.phase === 'tutorial' && m.type === 'ready' && m.n === this.round.n && !this.ready.has(id)) { this.ready.add(id); return this.checkReady(); }
    if (this.phase !== 'round') return;
    if (m.type === 'pass' && this.bomb && this.bomb.holder === id && this.bomb.seq === m.seq) return this.passBomb();
    if (m.type === 'pos') {
      if (m.n === this.round.n && Array.isArray(m.d) && m.d.length <= 6 && m.d.every(Number.isFinite)) { this.last.set(id, m.d); this.emit({ type: 'pos', id, n: m.n, d: m.d }); }
      return;
    }
    if (m.type === 'act') { // ato da corrida (casca, foguete, raio...): ganha um número e vai para todo mundo, robôs inclusive
      if (this.round.game !== 'corrida' || m.n !== this.round.n || !Array.isArray(m.d) || !m.d.length || m.d.length > 5 || !m.d.every(Number.isFinite)) return;
      const k = ++this.acts; for (const b of this.bots ?? []) b.g.act({ from: p.color, mine: b.p === p, k, d: m.d });
      return this.emit({ type: 'act', id, n: m.n, k, d: m.d });
    }
    if (m.type !== 'result' || this.round.game === 'batata' || m.n !== this.round.n) return;
    if (this.results.has(id) || typeof m.failed !== 'boolean' || !Number.isFinite(m.score)) return;
    this.results.set(id, { score: m.score, failed: m.failed });
    this.emit({ type: 'status', id, failed: m.failed });
    if (this.round.game === 'corrida' && !this.hurry && m.score > 500) { // o primeiro chegou: os outros têm pouco tempo
      this.hurry = true; this.emit({ type: 'hurry', n: m.n, secs: TIMES.hurry }); this.after(TIMES.hurry + 1.5, () => this.close());
    }
    this.checkAllIn();
  }
  checkAllIn() {
    if (this.round.game === 'batata' || this.closing) return;
    const wait = this.round.game === 'corrida' ? this.active.filter(p => !p.bot) : this.active; // não espera robô acabar a corrida
    if (!wait.every(p => this.results.has(p.id))) return;
    this.closing = true;
    this.after(this.round.game === 'corrida' ? 2.5 : 0.9, () => this.close());
  }
  close() {
    this.closing = false; this.clear(); this.phase = 'scores'; this.bomb = null;
    if (this.round.game === 'corrida') for (const p of this.active) if (!this.results.has(p.id)) this.results.set(p.id, raceScore((this.last.get(p.id)?.[3] ?? 0) / 1000));
    const got = scoreRound(this.active.map(p => ({ id: p.id, ...(this.results.get(p.id) ?? { score: 0, failed: true }) })));
    const rows = this.rows().map(row => {
      const p = this.players.get(row.id), g = got.get(row.id);
      if (g) { p.total += g.gained; if (g.place === 1) p.wins++; }
      const res = this.results.get(row.id);
      return { ...row, total: p.total, wins: p.wins, gained: g?.gained ?? 0, spot: g?.place ?? null, failed: !g || g.place == null, score: res?.score ?? null };
    });
    this.emit({ type: 'scores', n: this.round.n, total: this.round.total, game: this.round.game, rows: finalRank(rows) });
    this.after(TIMES.scores, () => this.next());
  }

  // --- Batata-bomba ---
  startBomb() {
    this.bomb = { holder: null, seq: 0 };
    this.passBomb();
    this.after((7 + this.rand() * 6) / Math.sqrt(this.round.speed), () => this.explode());
  }
  passBomb() {
    const ids = this.active.map(p => p.id);
    if (ids.length === 1) ids.push(GHOST);
    const b = this.bomb, all = [...this.players.keys(), GHOST];
    let holder;
    if (b.holder == null) holder = ids[Math.floor(this.rand() * ids.length)];
    else { // próximo da fila que ainda está no jogo
      let i = all.indexOf(b.holder);
      do i = (i + 1) % all.length; while (!ids.includes(all[i]));
      holder = all[i];
    }
    const need = 3 + Math.floor(this.rand() * 4);
    b.holder = holder; b.seq++;
    this.emit({ type: 'bomb', n: this.round.n, holder, seq: b.seq, need });
    if (holder === GHOST || this.players.get(holder)?.bot) {
      const seq = b.seq;
      this.after((0.5 + this.rand() * 0.9) / this.round.speed, () => { if (this.bomb?.seq === seq) this.passBomb(); });
    }
  }
  explode() {
    const { holder } = this.bomb;
    this.bomb = null; this.clear();
    for (const p of this.active) this.results.set(p.id, { score: 1, failed: p.id === holder });
    this.emit({ type: 'boom', n: this.round.n, holder });
    this.after(2, () => this.close());
  }
}
