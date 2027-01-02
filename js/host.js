// O anfitrião: sorteia, marca o tempo, soma pontos e avisa todo mundo.
import { MODES, GAMES, SURVIVAL, LIVE, PUSHY, FINISH, EMOTES, introOf, scoreRound, finalRank, cleanName, DURATION, TIMES, MAX_PLAYERS, MAX_ROUNDS, SKINS, TRAILS_MAX, DANCES_MAX, KARTS_MAX, BUDDIES } from './rules.js';
import { attempt, autopilot, SKILLS } from './bots.js';
import { createGame, rivals, raceScore, progressOf } from './games.js';

const GHOST = 'robo-bomba';
const BOT_NAMES = ['Zé Lata', 'Bipe', 'Parafuso', 'Faísca', 'Chip', 'Robozé', 'Mola', 'Pixel', 'Turbina', 'Ferrugem'];
const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max ? v : 0;
const nums = (d, max) => Array.isArray(d) && d.length > 0 && d.length <= max && d.every(Number.isFinite);

export class Host {
  constructor(emit, { rand = Math.random, sendTo = () => {}, owner = 'eu' } = {}) {
    this.emit = m => { if (!this.hush) emit(m); }; this.sendTo = sendTo; this.rand = rand; this.owner = owner;
    this.players = new Map(); this.mode = 'minigames'; this.rounds = MODES.minigames.rounds; this.pool = [...GAMES]; this.played = []; this.skill = 1;
    this.phase = 'lobby'; this.clock = 0; this.queue = []; this.paused = false; this.results = new Map(); this.last = new Map();
  }
  // Relógio próprio: os avisos andam juntos e dá para pausar o treino.
  after(sec, fn) { const t = { at: this.clock + sec * 1000, fn }; this.queue.push(t); this.run(); return t; }
  cancel(t) { this.queue = this.queue.filter(q => q !== t); }
  run() { if (this.beat) return; let before = Date.now(); this.beat = setInterval(() => { const now = Date.now(), ms = now - before; before = now; if (!this.paused) this.advance(ms); }, 30); }
  advance(ms) {
    const end = this.clock + ms;
    for (;;) { let next = null; for (const t of this.queue) if (t.at <= end && (!next || t.at < next.at)) next = t; if (!next) break; this.clock = Math.max(this.clock, next.at); this.cancel(next); next.fn(); }
    this.clock = end; if (this.liveOn) this.tick(Math.min(0.25, ms / 1000), end);
    if (!this.queue.length && !this.liveOn) this.rest();
  }
  rest() { clearInterval(this.beat); this.beat = null; }
  clear() { this.queue = []; this.liveOn = false; this.rest(); }
  // Quem está jogando agora: não saiu nem está esperando a próxima rodada.
  get active() { return [...this.players.values()].filter(p => !p.gone && !p.waiting); }
  get humans() { return this.active.filter(p => !p.bot); }
  byColor(color) { return this.active.find(p => p.color === color); }
  rows() { return [...this.players.values()].map(({ id, name, avatar, color, skin, trail, dance, kart, level, bot, total, wins, gone, waiting, ready }) => ({ id, name, avatar, color, skin, trail, dance, kart, level, bot, total, wins, gone, waiting, ready })); }

  // ---------- sala ----------
  // Devolve o motivo da recusa, ou null se entrou. Quem chega no meio espera a próxima rodada.
  add({ id, name, avatar, skin, trail, dance, kart, level, bot = false }) {
    if (!bot && this.players.size >= MAX_PLAYERS && this.phase === 'lobby') { const b = [...this.players.values()].findLast(p => p.bot); if (b) this.players.delete(b.id); }
    if (this.players.size >= MAX_PLAYERS) return 'full';
    const used = new Set([...this.players.values()].map(p => p.color));
    let color = 0; // cada um tem uma cor só sua, já que o personagem pode repetir
    while (used.has(color)) color++;
    this.players.set(id, {
      id, name: cleanName(name), avatar: int(avatar, BUDDIES - 1), color, skin: int(skin, SKINS), trail: int(trail, TRAILS_MAX), dance: int(dance, DANCES_MAX), kart: int(kart, KARTS_MAX), level: Math.max(1, int(level, 999)),
      bot, total: 0, wins: 0, gone: false, waiting: this.phase !== 'lobby', ready: bot || id === this.owner,
    });
    if (this.phase === 'lobby') this.lobby(); else { this.emit({ type: 'joined', players: this.rows() }); this.sync(id); }
    return null;
  }
  // Alguém que tinha caído voltou.
  back(id) {
    const p = this.players.get(id);
    if (!p || p.bot) return false;
    p.gone = false; if (this.phase !== 'lobby') p.waiting = true;
    if (this.phase === 'lobby') this.lobby(); else { this.emit({ type: 'joined', players: this.rows() }); this.sync(id); }
    return true;
  }
  sync(id) { this.sendTo(id, { type: 'wait', n: this.round?.n ?? 0, total: this.round?.total ?? this.rounds, mode: this.mode, rounds: this.rounds, owner: this.owner, over: this.phase === 'end', players: this.rows() }); }
  remove(id) {
    const p = this.players.get(id);
    if (!p || p.gone) return;
    if (this.phase === 'lobby') { this.players.delete(id); return this.lobby(); }
    p.gone = true;
    this.emit({ type: 'left', id });
    if (this.phase === 'tutorial') return this.checkReady();
    if (this.phase !== 'round') return;
    if (this.bomb?.holder === id) this.round.game === 'pegabomba' ? this.passTag() : this.passBomb();
    this.checkAllIn();
  }
  lobby() { this.emit({ type: 'lobby', players: this.rows(), rounds: this.rounds, mode: this.mode, pool: this.pool.length, bots: [...this.players.values()].filter(p => p.bot).length, skill: this.skill, owner: this.owner }); }
  setRounds(n) {
    if (this.phase !== 'lobby' || !Number.isInteger(n)) return;
    this.rounds = Math.max(1, Math.min(MAX_ROUNDS, n)); this.lobby();
  }
  setMode(mode) {
    if (this.phase !== 'lobby' || !Object.hasOwn(MODES, mode) || mode === this.mode) return;
    this.mode = mode; this.rounds = MODES[mode].rounds; this.lobby();
  }
  setPool(list) {
    if (this.phase !== 'lobby') return;
    const ok = GAMES.filter(g => list.includes(g)); this.pool = ok.length ? ok : [...GAMES]; this.lobby();
  }
  setSkill(n) { if (this.phase !== 'lobby' || !SKILLS[n]) return; this.skill = n; this.lobby(); }
  setBots(n) {
    if (this.phase !== 'lobby') return;
    const bots = [...this.players.values()].filter(p => p.bot), want = Math.max(0, Math.min(n, MAX_PLAYERS - (this.players.size - bots.length)));
    for (const b of bots.slice(want)) this.players.delete(b.id);
    for (let i = bots.length; i < want; i++) this.addBot();
    this.lobby();
  }
  addBot() {
    const all = [...this.players.values()], r = n => Math.floor(this.rand() * n), free = (list, used) => { const left = list.filter(v => !used.includes(v)); return left.length ? left[r(left.length)] : list[r(list.length)]; };
    let k = 0; while (this.players.has('bot' + k)) k++;
    const emit = this.emit; this.emit = () => {}; // entram todos de uma vez, com um aviso só
    this.add({ id: 'bot' + k, name: free(BOT_NAMES, all.map(p => p.name)), avatar: free(Array.from({ length: BUDDIES }, (_, i) => i), all.map(p => p.avatar)), skin: this.rand() < 0.55 ? 1 + r(SKINS) : 0, trail: this.rand() < 0.4 ? 1 + r(TRAILS_MAX) : 0, dance: r(DANCES_MAX + 1), kart: r(KARTS_MAX + 1), level: 1 + r(20), bot: true });
    this.emit = emit;
  }
  toLobby() {
    this.clear(); this.phase = 'lobby'; this.bomb = null; this.live = null;
    for (const p of [...this.players.values()]) { if (p.gone) this.players.delete(p.id); p.total = p.wins = 0; p.waiting = false; p.ready = p.bot || p.id === this.owner; }
    this.lobby();
  }

  // ---------- partida ----------
  start() {
    if (this.phase !== 'lobby' || this.players.size < 2) return;
    this.plan = MODES[this.mode].build(Math.floor(this.rand() * 2 ** 31), this.rounds, this.pool);
    this.index = -1; this.played = [];
    this.next();
  }
  // Treinar um minigame só, pela galeria.
  startOnly(round) { this.plan = [{ n: 1, total: 1, seed: Math.floor(this.rand() * 2 ** 31), speed: 1, mods: [], double: false, ...round }]; this.index = -1; this.next(); }
  // Assume a partida de outro anfitrião que sumiu, a partir da rodada n.
  takeOver({ players, mode, rounds, pool, n, me }) {
    this.owner = me; this.mode = Object.hasOwn(MODES, mode) ? mode : 'minigames'; this.rounds = rounds; if (pool) this.pool = pool;
    for (const p of players) this.players.set(p.id, { ...p, gone: !p.bot && p.id !== me, waiting: false, ready: p.bot || p.id === me });
    if (!n) { this.phase = 'lobby'; return; }
    this.phase = 'scores'; this.plan = MODES[this.mode].build(Math.floor(this.rand() * 2 ** 31), this.rounds, this.pool); this.index = n - 2; this.round = { ...this.plan[n - 1] };
  }
  next() {
    this.clear(); this.bomb = null; this.live = null;
    const round = this.round = this.plan[++this.index];
    if (!round) {
      this.phase = 'end';
      this.emit({ type: 'end', rows: finalRank(this.rows()), mode: this.mode, rounds: this.plan.length });
      return this.cheer(1.2);
    }
    for (const p of this.players.values()) p.waiting = false;
    this.phase = 'tutorial'; this.tagSeq = 0; this.closing = false; this.hurry = false; this.rush = false; this.acts = 0; this.results = new Map(); this.last = new Map(); this.played.push(round.game);
    this.ready = new Set(this.active.filter(p => p.bot).map(p => p.id));
    this.emit({ type: 'round', ...round, players: this.rows() });
    this.deadline = this.clock + (TIMES.roulette + TIMES.tutorial) * 1000;
    this.goTimer = this.after(TIMES.roulette + TIMES.tutorial, () => this.go());
  }
  // Tutorial: começa quando todos apertam Pronto. Com metade pronta, o resto tem poucos segundos.
  checkReady() {
    const on = this.humans, yes = on.filter(p => this.ready.has(p.id)).length, all = yes === on.length;
    const soon = all ? 0.5 : !this.rush && yes * 2 >= on.length ? TIMES.rush : null;
    if (soon != null && this.deadline - this.clock > soon * 1000) { this.rush = true; this.cancel(this.goTimer); this.deadline = this.clock + soon * 1000; this.goTimer = this.after(soon, () => this.go()); }
    this.emit({ type: 'ready', n: this.round.n, ids: [...this.ready], left: Math.max(0, Math.round((this.deadline - this.clock) / 1000)) });
  }
  go() {
    const round = this.round, intro = introOf(round.game), field = this.active;
    this.clear(); this.phase = 'round'; this.t0 = this.clock + intro * 1000; this.emit({ type: 'go', n: round.n });
    if (round.game === 'batata') return this.after(intro + 0.3, () => this.startBomb());
    this.after(intro + DURATION[round.game] + TIMES.grace, () => this.close());
    this.future = new Map();
    if (LIVE.has(round.game)) this.startLive(field, intro);
    else field.forEach((p, slot) => { if (p.bot) this.playBot(p, intro, slot, field.length); });
    if (round.game === 'pegabomba') this.after(intro + 0.8, () => this.passTag());
  }
  get seconds() { return Math.max(0, (this.clock - this.t0) / 1000); }

  // ---------- robôs ----------
  // Nos jogos em que um não atrapalha o outro, o robô joga escondido e a gente mostra a gravação no tempo certo.
  playBot(p, intro, slot, slots) {
    const { frames, result, at } = attempt({ ...this.round, slot, slots, color: p.color }, this.rand, this.skill), n = this.round.n;
    this.future.set(p.id, result);
    for (const f of frames) this.after(intro + f.t, () => this.receive(p.id, { type: 'pos', n, d: f.d }));
    this.after(intro + at + 0.05, () => this.receive(p.id, { type: 'result', n, ...result }));
  }
  // Nos outros, ele joga ao vivo: vê onde estão os outros, empurra e é empurrado.
  startLive(field, intro) {
    this.live = new Map();
    field.forEach((p, slot) => { if (p.bot) this.live.set(p.id, { p, g: createGame({ ...this.round, me: p.id, slot, slots: field.length, color: p.color }), drive: autopilot(this.round, this.rand, this.skill), sentAt: 0, said: '' }); });
    if (this.live.size) this.after(intro, () => { this.liveOn = true; });
  }
  tick(dt, now) {
    if (this.phase !== 'round' || !this.live) return;
    const n = this.round.n;
    for (const b of this.live.values()) {
      if (b.p.gone || this.results.has(b.p.id)) continue;
      const g = b.g; g.rivals = this.seenBy(b.p.id, now);
      for (let left = dt; left > 1e-6 && !g.done; left -= 1 / 60) {
        g.update(Math.min(left, 1 / 60), b.drive(g));
        for (const d of g.out?.splice(0) ?? []) this.receive(b.p.id, { type: 'act', n, d });
        for (const h of g.hits?.splice(0) ?? []) this.receive(b.p.id, { type: 'hit', n, ...h });
        if (g.passed) { this.receive(b.p.id, { type: 'pass', ...g.passed }); g.passed = null; }
      }
      if (now - b.sentAt > 90 || g.done) { const d = g.snap(), key = d.join(); if (key !== b.said) { b.said = key; b.sentAt = now; this.receive(b.p.id, { type: 'pos', n, d }); } }
      if (g.done) this.receive(b.p.id, { type: 'result', n, ...g.result() });
      if (this.phase !== 'round' || !this.live) return;
    }
  }
  seenBy(id, now) { return rivals(this.round.game, this.active.filter(o => o.id !== id && this.last.has(o.id)).map(o => { const l = this.last.get(o.id); return { color: o.color, d: l.d, age: (now - l.at) / 1000, vx: l.vx, vy: l.vy, out: this.results.has(o.id) }; })); }
  // Robôs também reagem no placar.
  cheer(wait) { for (const p of this.active) if (p.bot && this.rand() < 0.35) this.after(wait + this.rand() * 1.6, () => this.receive(p.id, { type: 'emote', e: [0, 1, 4, 5, 3][Math.floor(this.rand() * 5)] })); }

  // ---------- mensagens ----------
  receive(id, m) {
    const p = this.players.get(id), now = this.clock;
    if (!p || p.gone || !m || typeof m !== 'object') return;
    if (m.type === 'emote') { if (Number.isInteger(m.e) && m.e >= 0 && m.e < EMOTES.length && Date.now() - (p.emoteAt ?? -1e9) > 600) { p.emoteAt = Date.now(); this.emit({ type: 'emote', id, e: m.e }); } return; }
    if (this.phase === 'lobby') {
      if (m.type === 'pronto') { p.ready = !!m.on || id === this.owner; this.lobby(); }
      if (m.type === 'look') { Object.assign(p, { avatar: int(m.avatar, BUDDIES - 1), skin: int(m.skin, SKINS), trail: int(m.trail, TRAILS_MAX), dance: int(m.dance, DANCES_MAX), kart: int(m.kart, KARTS_MAX) }); this.lobby(); }
      return;
    }
    if (p.waiting) return;
    if (this.phase === 'tutorial') { if (m.type === 'ready' && m.n === this.round.n && !this.ready.has(id)) { this.ready.add(id); this.checkReady(); } return; }
    if (this.phase !== 'round') return;
    const { game, n } = this.round;
    if (m.type === 'pass') {
      if (!this.bomb || this.bomb.holder !== id || this.bomb.seq !== m.seq) return;
      if (game === 'batata') return this.passBomb();
      const to = this.byColor(m.to); if (to && to.id !== id && !this.results.has(to.id) && now - this.bomb.at > 300) this.passTag(to);
      return;
    }
    if (m.n !== n) return;
    if (m.type === 'pos') { if (nums(m.d, 6)) { const o = this.last.get(id), dt = o ? (now - o.at) / 1000 : 0; this.last.set(id, { d: m.d, at: now, vx: dt > 0.02 && dt < 0.4 ? (m.d[0] - o.d[0]) / dt : 0, vy: dt > 0.02 && dt < 0.4 ? (m.d[1] - o.d[1]) / dt : 0 }); this.emit({ type: 'pos', id, n, d: m.d }); } return; }
    if (m.type === 'act') {
      if (!LIVE.has(game) || !nums(m.d, 5)) return;
      const k = ++this.acts; this.emit({ type: 'act', id, from: p.color, n, k, d: m.d });
      for (const b of this.live?.values() ?? []) b.g.act?.({ from: p.color, mine: b.p.id === id, k, d: m.d });
      return;
    }
    if (m.type === 'hit') {
      const to = PUSHY.has(game) && Number.isInteger(m.to) ? this.byColor(m.to) : null;
      if (!to || to.id === id || this.results.has(to.id) || this.results.has(id) || !nums(m.d, 2) || m.d.length !== 2 || Math.hypot(...m.d) > 1700 || now - (p.hitAt?.[m.to] ?? -1e9) < 150) return;
      (p.hitAt ??= {})[m.to] = now; this.emit({ type: 'hit', n, from: p.color, to: m.to, d: m.d });
      this.live?.get(to.id)?.g.hit?.({ from: p.color, d: m.d });
      return;
    }
    if (m.type !== 'result' || game === 'batata' || game === 'pegabomba') return;
    if (typeof m.failed !== 'boolean' || !Number.isFinite(m.score)) return;
    this.finish(id, { score: m.score, failed: m.failed });
  }
  finish(id, result) {
    if (this.results.has(id)) return;
    const { game, n } = this.round;
    this.results.set(id, result);
    this.emit({ type: 'status', id, failed: result.failed, score: result.score });
    if (FINISH[game] && !this.hurry && result.score > 500) { // o primeiro chegou: os outros têm pouco tempo
      this.hurry = true; this.emit({ type: 'hurry', n, secs: FINISH[game] }); this.after(FINISH[game] + 1.5, () => this.close());
    }
    this.checkAllIn();
  }
  checkAllIn() {
    const { game } = this.round;
    if (game === 'batata' || this.closing) return;
    const left = this.active.filter(p => !this.results.has(p.id)), end = sec => { this.closing = true; this.after(sec, () => this.close()); };
    if (!left.length) return end(FINISH[game] ? 2.2 : 1);
    // só sobrou um de pé: ele venceu
    if (SURVIVAL.has(game) && left.length === 1 && this.active.length > 1) {
      const win = left[0], best = Math.max(0, ...[...this.results.values()].map(r => r.score));
      this.results.set(win.id, { score: Math.max(this.seconds, best) + 0.5, failed: false }); this.bomb = null;
      this.emit({ type: 'status', id: win.id, failed: false, last: true }); return end(TIMES.lastOne + 0.6);
    }
    // gente nenhuma jogando mais: não faz ninguém esperar os robôs
    if (left.every(p => p.bot)) end(FINISH[game] ? 2.5 : 2.2);
  }
  // Só sobraram robôs: resolve o resto num instante e em silêncio, para ninguém ficar esperando.
  settle() {
    const left = () => this.active.filter(p => !this.results.has(p.id));
    if (!this.live || !SURVIVAL.has(this.round.game) || left().some(p => !p.bot)) return;
    const now = this.clock; this.hush = true;
    while (this.clock < now + 60000 && left().length > 1) this.advance(33);
    this.hush = false; this.clock = now;
  }
  close() {
    this.settle(); this.clear(); this.phase = 'scores'; this.bomb = null; this.liveOn = false;
    const { game, n, total, double } = this.round, survival = SURVIVAL.has(game);
    for (const p of this.active) if (!this.results.has(p.id)) {
      const d = this.last.get(p.id)?.d, known = this.future?.get(p.id);
      if (FINISH[game] && d) this.results.set(p.id, raceScore(progressOf(game, d)));
      else if (game === 'pegabomba' && !p.bot) this.results.set(p.id, { score: DURATION.pegabomba, failed: false }); // sobrou gente quando o tempo acabou
      else if (known) this.results.set(p.id, known);
      else if (p.bot && survival) this.results.set(p.id, { score: Math.max(this.seconds, ...[...this.results.values()].map(r => r.score)) + 0.5, failed: false });
      else if (p.bot && ['pega', 'morro', 'pinta', 'coroa'].includes(game) && d) this.results.set(p.id, { score: d[4] ?? 0, failed: !(d[4] > 0) });
      else if (p.bot && game === 'entrega' && d) this.results.set(p.id, { score: d[4] ?? 0, failed: !(d[4] >= 3) });
    }
    this.live = null;
    const got = scoreRound(this.active.map(p => ({ id: p.id, ...(this.results.get(p.id) ?? { score: 0, failed: true, idle: true }) })), { survival, double });
    const rows = this.rows().map(row => {
      const p = this.players.get(row.id), g = got.get(row.id), res = this.results.get(row.id);
      if (g) { p.total += g.gained; if (g.win) p.wins++; }
      return { ...row, before: row.total, total: p.total, wins: p.wins, gained: g?.gained ?? 0, spot: g?.place ?? null, failed: res?.failed ?? true, score: res?.score ?? null };
    });
    this.emit({ type: 'scores', n, total, game, double, track: this.round.track, rows: finalRank(rows) });
    this.cheer(1);
    this.after(TIMES.scores, () => this.next());
  }

  // ---------- Batata-bomba: passa pela roda ----------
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
    for (const p of this.active) this.results.set(p.id, { score: p.id === holder ? 0 : 1, failed: p.id === holder });
    this.emit({ type: 'boom', n: this.round.n, holder });
    this.after(2, () => this.close());
  }

  // ---------- Pega-bomba: passa encostando, e quem explode sai ----------
  passTag(to) {
    const alive = this.active.filter(p => !this.results.has(p.id)); if (alive.length < 2) return;
    const fresh = !this.bomb; if (fresh) this.bomb = { seq: this.tagSeq ?? 0 };
    to ??= alive[Math.floor(this.rand() * alive.length)];
    this.bomb.holder = to.id; this.bomb.seq++; this.tagSeq = this.bomb.seq; this.bomb.at = this.clock;
    const msg = { type: 'bomb', n: this.round.n, holder: to.id, color: to.color, seq: this.bomb.seq, fresh };
    this.emit(msg); for (const b of this.live?.values() ?? []) b.g.bomb?.(msg);
    if (fresh) this.after(Math.max(5, 11.5 - (this.active.length - alive.length) * 1.3) + this.rand() * 2.5, () => this.explodeTag());
  }
  explodeTag() {
    const id = this.bomb?.holder; if (!id || this.phase !== 'round') return;
    this.bomb = null; this.emit({ type: 'boom', n: this.round.n, holder: id, color: this.players.get(id).color });
    for (const b of this.live?.values() ?? []) b.g.explode?.(this.players.get(id).color);
    this.finish(id, { score: this.seconds, failed: true });
    if (!this.closing || this.hush) this.after(1.5, () => this.passTag());
  }
}
