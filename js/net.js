// Conexão direta entre aparelhos com PeerJS. Só transporte: as regras ficam no Host.
import { makeCode } from './rules.js';

const PREFIX = 'infinite-pure-v1-';
const query = new URLSearchParams(location.search);
// Só para testes na própria máquina: ?broker=9000
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && query.get('broker');
const options = local ? { host: 'localhost', port: +local, path: '/', secure: false } : {};

export const ERRORS = {
  notfound: 'Não achei essa sala. Confere o código com quem criou.',
  full: 'Essa sala já está cheia: são 8 jogadores no máximo.',
  busy: 'A partida já começou. Tenta de novo quando ela acabar.',
  blocked: 'Não consegui conectar. A rede de um de vocês pode estar bloqueando: tenta com os dados do celular.',
  server: 'Não consegui falar com o servidor das salas. Confere sua internet e tenta de novo.',
  old: 'Esse navegador não consegue jogar online. Tenta no Chrome, Edge, Firefox ou Safari atualizado.',
};
const reason = type => ({ 'peer-unavailable': 'notfound', 'browser-incompatible': 'old', webrtc: 'blocked' })[type] ?? 'server';

function newPeer(id) {
  if (!window.Peer) throw 'server';
  return id ? new window.Peer(id, options) : new window.Peer(options);
}

// Anfitrião. on: {join(id, hello) -> motivo|null, message(id, m), leave(id)}
export async function openRoom(on) {
  let peer, code;
  for (let tries = 0; ; tries++) {
    code = makeCode();
    try { peer = await ready(newPeer(PREFIX + code)); break; } catch (e) { if (e !== 'taken' || tries > 4) throw e === 'taken' ? 'server' : e; }
  }
  const conns = new Map();
  let closed = false, lastTick = Date.now();
  const drop = id => { const c = conns.get(id); if (!c) return; conns.delete(id); c.close(); on.leave(id); };

  peer.on('connection', conn => {
    const id = conn.connectionId;
    conn.on('data', m => {
      if (!m || typeof m !== 'object') return;
      const known = conns.get(id);
      if (known) { known.seen = Date.now(); if (m.type !== 'pong') on.message(id, m); return; }
      if (m.type !== 'hello') return;
      conn.seen = Date.now();
      conns.set(id, conn);
      const refused = on.join(id, m);
      if (!refused) return;
      conns.delete(id);
      conn.send({ type: 'refused', reason: refused });
      setTimeout(() => conn.close(), 1000);
    });
    conn.on('close', () => drop(id));
    conn.on('error', () => drop(id));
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
      if (now - c.seen > 20000) drop(id); else if (c.open) c.send({ type: 'ping' });
    }
  }, 2000);
  return {
    code,
    send: (id, m) => { const c = conns.get(id); if (c?.open) c.send(m); },
    broadcast: m => { for (const c of conns.values()) if (c.open) c.send(m); },
    close() {
      closed = true; clearInterval(beat); document.removeEventListener('visibilitychange', revive);
      this.broadcast({ type: 'bye' });
      setTimeout(() => peer.destroy(), 300);
    },
  };
}

function ready(peer) {
  return new Promise((ok, no) => {
    const fail = why => { clearTimeout(t); peer.destroy(); no(why); };
    const t = setTimeout(() => fail('server'), 12000);
    peer.on('open', () => { clearTimeout(t); ok(peer); });
    peer.on('error', e => fail(e.type === 'unavailable-id' ? 'taken' : reason(e.type)));
  });
}

// Convidado. on: {message(m), lost()}
export async function joinRoom(code, hello, on) {
  const peer = await ready(newPeer());
  const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
  let over = false, seen = Date.now(), last = Date.now(), beat;
  const end = () => { if (over) return; over = true; clearInterval(beat); setTimeout(() => peer.destroy(), 200); };
  await new Promise((ok, no) => {
    const fail = why => { clearTimeout(t); end(); no(why); };
    const t = setTimeout(() => fail('blocked'), 15000);
    peer.on('error', e => fail(reason(e.type)));
    conn.on('error', () => fail('blocked'));
    conn.on('open', () => conn.send({ type: 'hello', ...hello }));
    conn.on('data', m => {
      seen = Date.now();
      if (m?.type === 'refused') return fail(m.reason);
      if (m?.type === 'ping') return conn.open && conn.send({ type: 'pong' });
      clearTimeout(t); ok();
      if (!over) on.message(m);
    });
  });
  const lost = () => { if (!over) { end(); on.lost(); } };
  conn.on('close', lost);
  beat = setInterval(() => {
    const now = Date.now();
    if (now - last > 5000) seen = now;
    last = now;
    if (now - seen > 45000) lost(); // folga para o anfitrião ir ao WhatsApp e voltar
  }, 2000);
  return { id: conn.connectionId, send: m => { if (conn.open) conn.send(m); }, close: end };
}
