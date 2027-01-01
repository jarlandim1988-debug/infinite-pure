// Uma sessão de jogo: treino, sala que eu abri ou sala em que entrei. Quem usa só recebe mensagens e manda as suas.
// Cuida também de voltar depois de uma queda e de passar a sala para outro quando o dono some.
import { Host } from './host.js';
import { openRoom, joinRoom, MAX_GEN } from './net.js';

const wait = ms => new Promise(ok => setTimeout(ok, ms));

// on: {message(m), state('ok'|'voltando'|'trocando'), over(motivo)}
export class Session {
  constructor(profile, on) { this.profile = profile; this.on = on; this.players = []; this.n = 0; this.phase = 'lobby'; this.me = null; this.owner = null; this.closed = false; }
  get hosting() { return !!this.host; }

  // ---------- jeitos de começar ----------
  static practice(profile, on, bots = 3) {
    const s = new Session(profile, on); s.practice = true; s.serve(null, 'eu'); s.host.add({ id: 'eu', ...profile() }); s.host.setBots(bots); return s;
  }
  static async create(profile, on) {
    const s = new Session(profile, on), room = await openRoom(s.doors()); s.code = room.code; s.gen = room.gen; s.serve(room, 'eu'); s.host.add({ id: 'eu', ...profile() }); return s;
  }
  static async enter(code, profile, on) {
    const s = new Session(profile, on); s.code = code; s.link = await joinRoom(code, profile(), s.ears(), { patience: () => s.patience }); s.gen = s.link.gen; return s;
  }

  // ---------- anfitrião ----------
  doors() {
    return {
      join: (id, hello) => { const no = this.host.add({ ...this.look(hello), id }); if (!no) { this.room.send(id, { type: 'welcome', id }); if (this.host.phase === 'lobby') this.host.lobby(); else this.host.sync(id); } return no; },
      resume: id => this.host?.back(id) ?? false, message: (id, m) => this.host?.receive(id, m), leave: id => { this.host?.remove(id); this.follow(); },
    };
  }
  look({ name, avatar, skin, trail, dance, kart, level }) { return { name, avatar, skin, trail, dance, kart, level }; }
  serve(room, me) {
    this.room = room; this.me = this.owner = me;
    this.host = new Host(m => { room?.broadcast(m); this.hear(m); }, { owner: me, sendTo: (id, m) => { if (id === me) this.hear(m); else room?.send(id, m); } });
    this.send = m => this.host.receive(me, m);
  }
  kick(id) { const p = this.players.find(p => p.id === id); if (!this.host || !p || id === this.me) return; if (p.bot) this.host.setBots(this.players.filter(q => q.bot).length - 1); else this.room?.kick(id); }

  // ---------- convidado ----------
  ears() { return { message: m => this.hear(m), lost: why => this.lost(why) }; }
  get patience() { return this.phase === 'lobby' || this.phase === 'end' ? 60 : 9; } // na sala, dá tempo do dono ir ao WhatsApp mandar o código
  send(m) { this.link?.send(m); }

  hear(m) {
    if (this.closed || !m) return;
    if (m.type === 'welcome') { this.me = m.id; return; }
    if (m.players) this.players = m.players;
    if (m.owner) this.owner = m.owner;
    if (m.skill != null) this.skill = m.skill; if (m.mode) this.mode = m.mode; if (m.rounds) this.rounds = m.rounds;
    if (m.type === 'lobby') { this.phase = 'lobby'; this.n = 0; }
    if (m.type === 'round') { this.phase = 'round'; this.n = m.n; this.total = m.total; }
    if (m.type === 'wait') { this.phase = m.over ? 'end' : 'round'; this.n = m.n; this.total = m.total; }
    if (m.type === 'left') this.players = this.players.map(p => p.id === m.id ? { ...p, gone: true } : p);
    if (m.type === 'scores') { this.players = m.rows; this.scored = m.n; }
    if (m.type === 'end') { this.players = m.rows; this.phase = 'end'; }
    this.on.message(m);
  }

  // ---------- quedas ----------
  async lost(why) {
    if (this.closed) return;
    this.link?.close(); this.link = null;
    if (why === 'kicked' || !this.me) return this.finish(why);
    const people = this.players.filter(p => !p.bot && !p.gone), others = people.filter(p => p.id !== this.owner), turn = others.findIndex(p => p.id === this.me), gen = this.gen, t0 = Date.now(), ok = () => !this.closed;
    this.on.state(why === 'bye' ? 'trocando' : 'voltando');
    // 1. a queda foi só minha? tenta a mesma sala
    if (why !== 'bye') for (let i = 0; i < 2 && ok(); i++) { if (await this.rejoin(gen, gen)) return; await wait(600); }
    if (!ok()) return;
    if (this.phase === 'end' && why === 'bye') return this.finish('bye'); // a partida já tinha acabado
    if (others.length < 2 && !this.players.some(p => p.bot) && this.phase !== 'lobby') return this.finish('bye'); // não sobrou ninguém para continuar
    this.on.state('trocando');
    // 2. o dono sumiu: o próximo da lista assume; os outros procuram a sala nova
    while (ok() && Date.now() - t0 < 45000 && gen + 1 <= MAX_GEN) {
      if (Date.now() - t0 >= Math.max(0, turn) * 9000 + (why === 'bye' ? 0 : 1500)) { if (await this.inherit(gen + 1)) return; }
      if (await this.rejoin(gen + 1, Math.min(MAX_GEN, gen + 2))) return;
      await wait(900);
    }
    if (ok()) this.finish('lost');
  }
  async rejoin(from, to) {
    try {
      const link = await joinRoom(this.code, { ...this.profile(), resume: this.me }, this.ears(), { from, to, patience: () => this.patience });
      if (this.closed) { link.close(); return true; }
      this.link = link; this.gen = link.gen; this.on.state('ok'); return true;
    } catch { return false; }
  }
  // Sou o dono, mas todo mundo sumiu de uma vez: talvez meu aparelho tenha dormido e a sala continuou com outro dono.
  async follow() {
    if (this.closed || this.following || !this.room || this.room.size || this.phase !== 'round') return;
    this.following = true; const host = this.host, room = this.room;
    for (let i = 0; i < 5 && !this.closed && this.room === room && !room.size; i++) {
      await wait(2500); if (this.closed || this.room !== room || room.size) break;
      let link; try { link = await joinRoom(this.code, { ...this.profile(), resume: this.me }, this.ears(), { from: room.gen + 1, patience: () => this.patience }); } catch { continue; }
      if (this.closed) { link.close(); break; }
      host.clear(); room.close(false); this.host = this.room = null; delete this.send; this.link = link; this.gen = link.gen; this.on.state('ok');
    }
    this.following = false;
  }
  async inherit(gen) {
    let room; const me = this.me;
    try { room = await openRoom(this.doors(), { code: this.code, gen }); } catch { return false; }
    if (this.closed) { room.close(); return true; }
    const playing = this.phase !== 'lobby', n = playing ? Math.min(this.total ?? 1, this.scored === this.n ? this.n + 1 : this.n) : 0, done = playing && this.scored === this.n && this.n >= this.total;
    this.gen = gen; this.serve(room, me); this.host.skill = this.skill ?? 1; this.host.takeOver({ players: this.players, mode: this.mode, rounds: playing ? this.total : this.rounds, n: done ? 0 : n, me });
    if (!playing || done) { for (const p of [...this.host.players.values()]) if (p.gone) this.host.players.delete(p.id); this.on.state('ok'); this.host.toLobby(); return true; }
    // espera os outros voltarem por alguns segundos e continua
    const need = this.players.filter(p => !p.bot && !p.gone && p.id !== me).length - 1;
    for (let i = 0; i < 16 && !this.closed && room.size < need; i++) await wait(500);
    if (this.closed) return true;
    this.on.state('ok'); if (this.host.players.size - [...this.host.players.values()].filter(p => p.gone).length < 2) { this.finish('bye'); return true; }
    this.host.next(); return true;
  }
  finish(why) { if (this.closed) return; this.close(); this.on.over(why); }
  close() { if (this.closed) return; this.closed = true; this.host?.clear(); this.room?.close(); this.link?.close(); }
}
