// O anfitrião: sorteia, marca o tempo, soma pontos e avisa todo mundo.
import { buildMatch, scoreRound, finalRank, cleanName, DURATION, TIMES, MAX_PLAYERS, MAX_ROUNDS, SKINS, BUDDIES } from './rules.js';
import { simulate } from './bots.js';

const GHOST = 'robo-bomba';

export class Host {
  constructor(emit, { rand = Math.random } = {}) {
    this.emit = emit; this.rand = rand;
    this.players = new Map(); this.rounds = 5; this.phase = 'lobby'; this.timers = new Set();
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
    if (this.phase !== 'round') return;
    if (this.bomb?.holder === id) this.passBomb();
    this.checkAllIn();
  }
  lobby() { this.emit({ type: 'lobby', players: this.rows(), rounds: this.rounds }); }
  setRounds(n) {
    if (this.phase !== 'lobby' || !Number.isInteger(n)) return;
    this.rounds = Math.max(1, Math.min(MAX_ROUNDS, n));
    this.lobby();
  }
  toLobby() {
    this.clear(); this.phase = 'lobby'; this.bomb = null;
    for (const p of [...this.players.values()]) { if (p.gone) this.players.delete(p.id); p.total = p.wins = 0; }
    this.lobby();
  }
  start() {
    if (this.phase !== 'lobby' || this.players.size < 2) return;
    this.plan = buildMatch(Math.floor(this.rand() * 2 ** 31), this.rounds);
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
    this.phase = 'round'; this.results = new Map();
    this.emit({ type: 'round', ...round });
    const intro = TIMES.roulette + TIMES.order;
    if (round.game === 'batata') return this.after(intro + 0.3, () => this.startBomb());
    this.after(intro + DURATION[round.game] + TIMES.grace, () => this.close());
    for (const p of this.active) if (p.bot) this.playBot(p, intro);
  }
  // O robô joga de verdade, em segredo, e depois a gente mostra a gravação no tempo certo.
  playBot(p, intro) {
    const { frames, result, at } = simulate(this.round, this.rand), n = this.round.n;
    for (const f of frames) this.after(intro + f.t, () => this.emit({ type: 'pos', id: p.id, n, d: f.d }));
    this.after(intro + at + 0.05, () => this.receive(p.id, { type: 'result', n, ...result }));
  }
  receive(id, m) {
    const p = this.players.get(id);
    if (!p || p.gone || this.phase !== 'round' || !m) return;
    if (m.type === 'pass' && this.bomb && this.bomb.holder === id && this.bomb.seq === m.seq) return this.passBomb();
    if (m.type === 'pos') {
      if (m.n === this.round.n && Array.isArray(m.d) && m.d.length <= 4 && m.d.every(Number.isFinite)) this.emit({ type: 'pos', id, n: m.n, d: m.d });
      return;
    }
    if (m.type !== 'result' || this.round.game === 'batata' || m.n !== this.round.n) return;
    if (this.results.has(id) || typeof m.failed !== 'boolean' || !Number.isFinite(m.score)) return;
    this.results.set(id, { score: m.score, failed: m.failed });
    this.emit({ type: 'status', id, failed: m.failed });
    this.checkAllIn();
  }
  checkAllIn() {
    if (this.round.game === 'batata' || this.closing) return;
    if (!this.active.every(p => this.results.has(p.id))) return;
    this.closing = true;
    this.after(0.9, () => this.close());
  }
  close() {
    this.closing = false; this.clear(); this.phase = 'scores'; this.bomb = null;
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
