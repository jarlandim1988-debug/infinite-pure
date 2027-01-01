// Conexão direta entre aparelhos com PeerJS. Só transporte: as regras ficam no Host e a sessão em session.js.
import { makeCode } from './rules.js';

const PREFIX = 'infinite-pure-v10-';
const query = new URLSearchParams(location.search);
// Só para testes na própria máquina: ?broker=9000
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && query.get('broker');
const options = local ? { host: 'localhost', port: +local, path: '/', secure: false } : {};
const roomId = (code, gen) => PREFIX + code + (gen ? '-' + gen : ''); // gen sobe quando a sala troca de dono
export const MAX_GEN = 5;

export const ERRORS = {
  notfound: 'Não achei essa sala. Confere o código com quem criou.',
  full: 'Essa sala já está cheia: são 8 jogadores no máximo.',
  kicked: 'Quem criou a sala tirou você dela.',
  blocked: 'Não consegui conectar. A rede de um de vocês pode estar bloqueando: tenta com os dados do celular.',
  server: 'Não consegui falar com o servidor das salas. Confere sua internet e tenta de novo.',
  old: 'Esse navegador não consegue jogar online. Tenta no Chrome, Edge, Firefox ou Safari atualizado.',
  lost: 'A conexão com a sala caiu e não deu para voltar.',
};
const reason = type => ({ 'peer-unavailable': 'notfound', 'browser-incompatible': 'old', webrtc: 'blocked' })[type] ?? 'server';

let loading;
function library() { // a biblioteca só é baixada quando alguém vai jogar online
  if (window.Peer) return Promise.resolve();
  return loading ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js?v=10'; s.onload = ok; s.onerror = () => { loading = null; s.remove(); no('server'); }; document.head.append(s); });
}
async function newPeer(id) {
  await library();
  return new Promise((ok, no) => {
    const peer = id ? new window.Peer(id, options) : new window.Peer(options);
    const fail = why => { clearTimeout(t); peer.destroy(); no(why); };
    const t = setTimeout(() => fail('server'), 12000), bad = e => fail(e.type === 'unavailable-id' ? 'taken' : reason(e.type));
    peer.on('open', () => { clearTimeout(t); peer.off('error', bad); ok(peer); });
    peer.on('error', bad);
  });
}

// Anfitrião. on: {join(id, hello) -> motivo|null, resume(id) -> bool, message(id, m), leave(id)}
// fixed: {code, gen} para assumir uma sala que ficou sem dono.
export async function openRoom(on, fixed) {
  let peer, code = fixed?.code; const gen = fixed?.gen ?? 0;
  for (let tries = 0; ; tries++) {
    if (!fixed) code = makeCode();
    try { peer = await newPeer(roomId(code, gen)); break; } catch (e) { if (fixed || e !== 'taken' || tries > 4) throw e === 'taken' && !fixed ? 'server' : e; }
  }
  const conns = new Map(); // id do jogador -> conexão atual dele
  let closed = false, lastTick = Date.now();
  const drop = (id, conn) => { if (conns.get(id) !== conn) return; conns.delete(id); conn.close(); on.leave(id); };
  const refuse = (conn, why) => { conn.send({ type: 'refused', reason: why }); setTimeout(() => conn.close(), 1000); };

  peer.on('connection', conn => {
    let id = null;
    conn.on('data', m => {
      if (!m || typeof m !== 'object') return;
      if (id) { if (conns.get(id) !== conn) return; conn.seen = Date.now(); if (m.type !== 'pong') on.message(id, m); return; }
      if (m.type !== 'hello') return;
      conn.seen = Date.now();
      const old = typeof m.resume === 'string' && m.resume.length < 80 ? m.resume : null;
      if (old) { // voltou depois de cair: troca a conexão antiga pela nova
        const before = conns.get(old); id = old; conns.set(id, conn); if (before) before.close();
        conn.send({ type: 'welcome', id });
        if (on.resume(old)) return;
        conns.delete(old); id = null;
      }
      id = conn.connectionId; conns.set(id, conn);
      const no = on.join(id, m);
      if (no) { conns.delete(id); refuse(conn, no); }
    });
    conn.on('close', () => { if (id) drop(id, conn); });
    conn.on('error', () => { if (id) drop(id, conn); });
  });
  // Trocar de aplicativo para mandar o código derruba a ligação com o servidor: religa sozinho.
  const revive = () => { if (!closed && peer.disconnected && !peer.destroyed) peer.reconnect(); };
  peer.on('disconnected', () => setTimeout(revive, 1000));
  peer.on('error', () => {});
  document.addEventListener('visibilitychange', revive);
  const beat = setInterval(() => {
    const now = Date.now(), slept = now - lastTick > 5000;
    lastTick = now;
    revive();
    for (const [id, c] of conns) {
      if (slept) c.seen = now; // fui eu que dormi, não eles
      if (now - c.seen > 20000) drop(id, c); else if (c.open) c.send({ type: 'ping' });
    }
  }, 2000);
  return {
    code, gen,
    get size() { return conns.size; },
    send: (id, m) => { const c = conns.get(id); if (c?.open) c.send(m); },
    broadcast: m => { for (const c of conns.values()) if (c.open) c.send(m); },
    kick(id) { const c = conns.get(id); if (!c) return; conns.delete(id); refuse(c, 'kicked'); on.leave(id); },
    close(bye = true) {
      closed = true; clearInterval(beat); document.removeEventListener('visibilitychange', revive);
      if (bye) this.broadcast({ type: 'bye' });
      setTimeout(() => peer.destroy(), 300);
    },
  };
}

// Convidado. on: {message(m), lost(why)}; patience() = segundos de silêncio que ele aguenta.
// Se a sala trocou de dono, tenta os endereços seguintes.
export async function joinRoom(code, hello, on, { from = 0, to = MAX_GEN, patience = () => 45 } = {}) {
  const peer = await newPeer();
  for (let gen = from; ; gen++) {
    try { return await attach(peer, roomId(code, gen), gen, hello, on, patience); }
    catch (e) { if (e !== 'notfound' || gen >= to) { peer.destroy(); throw e; } }
  }
}
function attach(peer, address, gen, hello, on, patience) {
  const conn = peer.connect(address, { reliable: true, serialization: 'json' });
  let over = false, joined = false, seen = Date.now(), last = Date.now(), beat;
  const end = () => { if (over) return; over = true; clearInterval(beat); setTimeout(() => peer.destroy(), 250); };
  const lost = why => { if (!over && joined) { end(); on.lost(why); } };
  return new Promise((ok, no) => {
    const fail = why => { clearTimeout(t); peer.off('error', bad); if (joined) return; over = true; conn.close(); no(why); };
    const bad = e => fail(reason(e.type)), t = setTimeout(() => fail('blocked'), 12000);
    peer.on('error', bad);
    conn.on('error', () => joined ? lost('lost') : fail('blocked'));
    conn.on('close', () => joined ? lost('lost') : fail('blocked'));
    conn.on('open', () => conn.send({ type: 'hello', ...hello }));
    conn.on('data', m => {
      if (over) return; seen = Date.now();
      if (m?.type === 'refused') { if (joined) { end(); return on.lost(m.reason); } return fail(m.reason); }
      if (m?.type === 'ping') return conn.open && conn.send({ type: 'pong' });
      if (!joined) {
        joined = true; clearTimeout(t); peer.off('error', bad); peer.on('error', () => {});
        beat = setInterval(() => { const now = Date.now(); if (now - last > 5000) seen = now; last = now; if (now - seen > patience() * 1000) lost('lost'); }, 1000);
        ok({ id: conn.connectionId, gen, send: m => { if (conn.open && !over) conn.send(m); }, close: end });
      }
      if (m?.type === 'bye') { end(); return on.lost('bye'); }
      on.message(m);
    });
  });
}
