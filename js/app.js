import { Host } from './host.js';
import { openRoom, joinRoom, ERRORS } from './net.js';
import { createGame } from './games.js';
import { cleanCode, cleanName, DURATION, TIMES } from './rules.js';
import { BUDDIES, buddy, thing, star, word } from './art.js';
import { INFO, MOD_INFO, drawGame, fit, toWorld, isCalm } from './view.js';
import { MISSIONS, loadStats, progress, isDone, hasSkin, afterRound, afterMatch } from './missions.js';
import { sfx, toggleMute, isMuted } from './sound.js';

const $ = id => document.getElementById(id);
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

let avatar = Math.min(7, Math.max(0, +(store.get('ip-boneco') ?? Math.floor(Math.random() * 8)) || 0));
const stats = loadStats(store.get('ip-missoes'));
let skin = +(store.get('ip-skin') ?? 0) || 0;
if (!hasSkin(stats, skin)) skin = 0;
let s = null;      // sessão: {me, host?, room?, link?, code?, practice, players, rows}
let play = null;   // rodada em andamento
let opening = 0;   // cancela conexões antigas

// ---------- telas ----------
function show(id) {
  for (const x of document.querySelectorAll('.screen')) x.hidden = x.id !== id;
  document.body.classList.toggle('playing', id === 'play');
  if (id !== 'play') document.body.style.background = { board: '#7a4dff', lobby: '#38b6ff', missions: '#19cfd6' }[id] ?? '';
  scrollTo(0, 0);
}
function prep(cv) {
  const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
  return [c, w, h];
}
function face(i, mood, skin = 0) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 160;
  buddy(cv.getContext('2d'), 80, 94, 48, i, { mood, skin }); cv.setAttribute('aria-hidden', 'true');
  return cv;
}
const fail = why => { $('error').textContent = window.claude && why === 'server' ? 'Esta é a prévia: aqui só dá para treinar com robôs. As salas funcionam no site.' : ERRORS[why] ?? ERRORS.server; };

// ---------- início ----------
$('name').value = store.get('ip-nome') ?? '';
$('avatars').append(...BUDDIES.map((b, i) => {
  const btn = el('button'); btn.type = 'button'; btn.setAttribute('role', 'radio'); btn.setAttribute('aria-label', b.name);
  btn.append(face(i)); btn.onclick = () => { avatar = i; store.set('ip-boneco', i); paintAvatars(); };
  return btn;
}));
function paintAvatars() { [...$('avatars').children].forEach((b, i) => b.setAttribute('aria-checked', i === avatar)); }
paintAvatars();
const readHash = () => { const c = cleanCode(location.hash); if (c.length === 4) $('code').value = c; };
readHash(); addEventListener('hashchange', readHash);
$('code').oninput = e => { e.target.value = cleanCode(e.target.value); };
function paintMute() { $('mute').textContent = isMuted() ? 'Som desligado' : 'Som ligado'; $('mute').setAttribute('aria-pressed', isMuted()); }
paintMute(); $('mute').onclick = () => { toggleMute(); paintMute(); };

const profile = () => { store.set('ip-nome', $('name').value); return { name: cleanName($('name').value), avatar, skin }; };
function busy(btn, on, text) { for (const b of document.querySelectorAll('#home .big')) b.disabled = on; if (on) { btn.dataset.t = btn.textContent; btn.textContent = text; } else if (btn.dataset.t) btn.textContent = btn.dataset.t; }

function hostSession(room, practice) {
  const me = 'eu';
  s = { me, practice, room, code: room?.code, players: [] };
  s.host = new Host(m => { room?.broadcast(m); handle(m); });
  s.send = m => s.host.receive(me, m);
  s.host.add({ id: me, ...profile() });
}
$('practice').onclick = () => {
  $('error').textContent = '';
  hostSession(null, true);
  ['Zé Lata', 'Bipe', 'Parafuso'].forEach((name, i) => s.host.add({ id: 'bot' + i, name, avatar: [4, 6, 0][i], bot: true }));
};
$('create').onclick = async () => {
  const mine = ++opening; $('error').textContent = ''; busy($('create'), true, 'Criando...');
  try {
    let h; // o Host nasce depois que a sala abre
    const room = await openRoom({
      join(id, hello) {
        const no = h.add({ id, name: hello.name, avatar: hello.avatar, skin: hello.skin });
        if (!no) { room.send(id, { type: 'welcome', id }); h.lobby(); }
        return no;
      },
      message: (id, m) => h.receive(id, m),
      leave: id => h.remove(id),
    });
    if (mine !== opening) return room.close();
    hostSession(room, false); h = s.host;
  } catch (e) { if (mine === opening) fail(e); } finally { busy($('create'), false); }
};
$('joinForm').onsubmit = async e => {
  e.preventDefault();
  const code = cleanCode($('code').value), btn = e.target.querySelector('button');
  if (code.length < 4) { $('error').textContent = 'O código tem 4 letras.'; return $('code').focus(); }
  const mine = ++opening; $('error').textContent = ''; busy(btn, true, 'Entrando...');
  s = { me: null, code, players: [] };
  const mySession = s;
  try {
    const link = await joinRoom(code, profile(), {
      message: m => { if (s === mySession) handle(m); },
      lost: () => { if (s === mySession) hostGone(); },
    });
    if (s !== mySession) return link.close();
    s.link = link; s.send = link.send;
  } catch (err) { if (s === mySession) s = null; if (mine === opening) { show('home'); fail(err); } } finally { busy(btn, false); }
};

function leave() {
  opening++; stopPlay();
  const old = s; s = null;
  old?.host?.clear(); old?.room?.close(); old?.link?.close();
  show('home');
}
for (const b of document.querySelectorAll('.leave')) b.onclick = leave;
addEventListener('pagehide', e => { if (!e.persisted) s?.room?.broadcast({ type: 'bye' }); });

function hostGone() {
  const rows = s.rows; stopPlay(); s.link?.close();
  if (rows) { drawBoard(rows, 'Placar final', 'Quem criou a sala saiu, então a partida acabou aqui.', true); $('again').hidden = true; s = null; }
  else { s = null; show('home'); $('error').textContent = 'Quem criou a sala saiu.'; }
}

// ---------- mensagens do anfitrião ----------
function handle(m) {
  switch (m.type) {
    case 'welcome': s.me = m.id; return;
    case 'lobby': s.players = m.players; s.rounds = m.rounds; s.rows = null; stopPlay(); return drawLobby();
    case 'round': return startRound(m);
    case 'bomb': if (play?.round.n === m.n && play.game.bomb) { play.game.bomb(m); if (m.holder === s.me) sfx.order(); else sfx.tick(); } return;
    case 'boom': if (play?.round.n === m.n && play.game.explode) { play.game.explode(m.holder); sfx.boom(); navigator.vibrate?.(200); } return;
    case 'status': if (play) { play.status[m.id] = m.failed ? 'Fora' : 'Pronto'; drawStrip(); } return;
    case 'left': s.players = s.players.map(p => p.id === m.id ? { ...p, gone: true } : p); if (play) drawStrip(); return;
    case 'scores': s.rows = m.rows; stopPlay(); earn(m.rows, me => afterRound(stats, m.game, me)); return drawBoard(m.rows, INFO[m.game].name, `Rodada ${m.n} de ${m.total}`, false, m.game);
    case 'end': s.rows = m.rows; stopPlay(); earn(m.rows, me => afterMatch(stats, { rounds: s.rounds, won: me.place === 1, humans: m.rows.filter(r => !r.bot && !r.gone).length })); return drawEnd(m.rows);
    case 'bye': return hostGone();
  }
}

// ---------- sala ----------
$('rounds').append(...Array.from({ length: 10 }, (_, i) => { const b = el('button', i + 1); b.type = 'button'; b.onclick = () => s?.host?.setRounds(i + 1); return b; }));
function drawLobby() {
  const isHost = !!s.host, others = s.players.length - 1;
  $('codeBox').hidden = !!s.practice; $('roomCode').textContent = s.code ?? '';
  $('copy').textContent = 'Copiar convite';
  $('lobbyTitle').textContent = s.practice ? 'Treino com robôs' : `Jogadores: ${s.players.length} de 8`;
  $('players').replaceChildren(...s.players.map(p => { const li = el('li'); li.append(face(p.avatar, 'feliz', p.skin), el('span', p.id === s.me ? `${p.name} (você)` : p.name)); return li; }));
  [...$('rounds').children].forEach((b, i) => { b.setAttribute('aria-pressed', i + 1 === s.rounds); b.disabled = !isHost; });
  $('start').hidden = !isHost; $('start').disabled = others < 1;
  $('lobbyNote').textContent = !isHost ? 'Esperando quem criou a sala começar.' : others < 1 ? 'Mande o código para pelo menos um amigo.' : '';
  $('lobbyNote').hidden = !$('lobbyNote').textContent;
  show('lobby');
}
$('start').onclick = () => { $('start').blur(); s?.host?.start(); };
$('copy').onclick = async () => {
  const url = location.href.split('#')[0] + '#' + s.code;
  try { await navigator.clipboard.writeText(`Bora jogar Infinite Pure! Código ${s.code}: ${url}`); $('copy').textContent = 'Copiado!'; }
  catch { $('copy').textContent = 'Não deu: passe o código'; }
};

// ---------- rodada ----------
const keys = new Set(), pointer = { x: null, y: null };
let presses = 0, confirm = 0, navX = 0, navY = 0, taps = [];
function startRound(round) {
  stopPlay();
  for (const [k] of Object.entries(MOD_INFO)) if (!MOD_INFO[k].games.includes(round.game)) round = { ...round, mods: round.mods.filter(m => m !== k) };
  const info = INFO[round.game];
  play = { round, game: createGame({ ...round, me: s.me }), status: {}, t0: performance.now(), phase: 'roleta', acc: 0, sent: false };
  pointer.x = pointer.y = null; clearInput();
  $('roundNo').textContent = `Rodada ${round.n} de ${round.total}`; $('gameName').textContent = '';
  $('time').firstChild.style.transform = 'scaleX(1)'; $('time').style.visibility = round.game === 'batata' ? 'hidden' : '';
  document.body.style.background = info.bg;
  show('play'); drawStrip(); play.raf = requestAnimationFrame(frame);
}
function stopPlay() { if (play) cancelAnimationFrame(play.raf); play = null; $('overlay').className = ''; $('overlay').replaceChildren(); }
function overlay(cls, ...nodes) { const o = $('overlay'); o.className = cls; o.replaceChildren(...nodes); }

function frame(now) {
  if (!play) return;
  const { round, game } = play, info = INFO[round.game], t = (now - play.t0) / 1000;
  const [c, w, h] = prep($('game'));
  play.raf = requestAnimationFrame(frame);
  if (t < TIMES.roulette) {
    const names = Object.keys(INFO), left = 1 - t / TIMES.roulette;
    const step = Math.floor((1 - left * left) * 16), key = step >= 15 ? round.game : names[(step + round.n) % names.length];
    if (step !== play.step) { play.step = step; sfx.tick(); overlay('', el('b', INFO[key].name)); document.body.style.background = INFO[key].bg; }
    return;
  }
  if (t < TIMES.roulette + TIMES.order) {
    if (play.phase !== 'ordem') {
      play.phase = 'ordem'; sfx.order(); $('gameName').textContent = info.name; document.body.style.background = info.bg;
      overlay('pop', el('b', info.name), el('span', info.hint), ...round.mods.map(m => el('em', MOD_INFO[m].name)));
    }
    return;
  }
  if (play.phase !== 'jogo') { play.phase = 'jogo'; overlay(''); clearInput(); play.last = now; }
  // passos fixos: o jogo anda igual em telas de 60 ou 120 Hz
  play.acc += Math.min(0.25, (now - play.last) / 1000); play.last = now;
  const has = (...k) => k.some(x => keys.has(x));
  let at = null;
  if (pointer.x != null) at = toWorld(fit(w, h, round.mods, game.t), pointer.x, pointer.y);
  while (play.acc >= 1 / 120) {
    play.acc -= 1 / 120;
    game.update(1 / 120, { dx: has('ArrowRight', 'd') - has('ArrowLeft', 'a'), dy: has('ArrowDown', 's') - has('ArrowUp', 'w'), x: at?.x ?? null, y: at?.y ?? null, presses, confirm, navX, navY, tapAt: taps.length ? toWorld(fit(w, h, round.mods, game.t), ...taps[0]) : null });
    if (presses && (['esmaga', 'pula', 'mira'].includes(round.game) || (round.game === 'batata' && game.holder === s.me))) sfx.tap();
    clearInput();
    if (game.event) sfx[game.event]();
    if (game.passed != null) s.send?.({ type: 'pass', seq: game.passed });
  }
  if (round.game !== 'batata') $('time').firstChild.style.transform = `scaleX(${Math.max(0, 1 - game.t / DURATION[round.game])})`;
  drawGame(c, w, h, game, round, s.players.find(p => p.id === s.me) ?? { id: s.me, avatar, skin }, s.players);
  if (game.done && !play.sent) {
    play.sent = true; const r = game.result();
    r.failed ? sfx.hit() : sfx.good();
    overlay('wait', el('span', r.failed ? 'Já era! Esperando os outros...' : 'Boa! Esperando os outros...'));
    s.send?.({ type: 'result', n: round.n, ...r }); // por último: pode encerrar a rodada na hora
  }
}
function drawStrip() {
  if (play.round.game === 'batata') return $('strip').replaceChildren();
  $('strip').replaceChildren(...s.players.map(p => {
    const st = p.gone ? 'Saiu' : play.status[p.id], d = el('div', '', st && st !== 'Pronto' ? 'out' : '');
    d.append(face(p.avatar, st === 'Fora' ? 'tonto' : 'feliz', p.skin), el('small', st ?? (p.id === s.me ? 'Você' : '')));
    return d;
  }));
}

// ---------- controles ----------
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'a', 'd', 'w', 's', 'Enter'];
const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', e => {
  if (!play || !GAME_KEYS.includes(keyOf(e)) || e.target.closest?.('button')) return;
  e.preventDefault();
  if (e.repeat) return;
  const k = keyOf(e);
  if (k === ' ' || k === 'Enter') { presses++; confirm++; } else { navX = { ArrowRight: 1, d: 1, ArrowLeft: -1, a: -1 }[k] ?? 0; navY = { ArrowDown: 1, s: 1, ArrowUp: -1, w: -1 }[k] ?? 0; keys.add(k); pointer.x = pointer.y = null; }
});
addEventListener('keyup', e => keys.delete(keyOf(e)));
addEventListener('blur', () => keys.clear());
const place = e => { const r = $('game').getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; };
$('stage').addEventListener('pointerdown', e => { e.preventDefault(); place(e); if (play?.phase === 'jogo') { presses++; taps = [[pointer.x, pointer.y]]; } });
$('stage').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) place(e); });
for (const k of ['pointerup', 'pointercancel']) $('stage').addEventListener(k, e => { if (e.pointerType !== 'mouse') pointer.x = pointer.y = null; });
$('stage').addEventListener('contextmenu', e => e.preventDefault());

function clearInput() { presses = confirm = navX = navY = 0; taps = []; }

// ---------- placar ----------
function detail(r, game) {
  if (r.gone) return 'Saiu';
  if (r.failed) return { desvia: 'Achatado', batata: 'Explodiu', naoaperta: 'Errou a hora', pega: 'Ficou sem moedas', esmaga: 'Fraquinho', pula: 'Tropeçou', equilibra: 'Quebrou tudo', conta: 'Errou a conta', acha: 'Achou poucos', mira: 'Mira ruim' }[game];
  return { desvia: 'Sobreviveu', batata: 'Escapou', naoaperta: `${(-r.score / 1000).toFixed(2).replace('.', ',')} s`, pega: `${r.score} moedas`, esmaga: `${r.score} toques`, pula: 'Pulou tudo', equilibra: 'Não caiu', conta: `Acertou em ${(-r.score / 1000).toFixed(1).replace('.', ',')} s`, acha: `Achou ${r.score}`, mira: `${r.score} pontos` }[game];
}
function drawBoard(rows, title, note, final, game) {
  $('boardTitle').textContent = title; $('boardNote').textContent = note; $('podium').replaceChildren();
  $('again').hidden = !final || !s?.host;
  $('board').querySelector('.leave').hidden = !final;
  $('rows').replaceChildren(...rows.map(r => {
    const li = el('li', '', r.id === s.me ? 'me' : ''), who = el('span', r.name, 'who');
    if (!final) who.append(el('small', detail(r, game)));
    li.append(el('span', r.place + 'º'), face(r.avatar, !final && r.failed ? 'tonto' : 'feliz', r.skin), who, el('span', final ? '' : '+' + r.gained, 'plus' + (r.gained ? '' : ' zero')), el('span', r.total, 'total'));
    return li;
  }));
  show('board');
}
function drawEnd(rows) {
  const win = rows.filter(r => r.place === 1), mine = win.some(r => r.id === s.me);
  const title = win.length > 1 ? `Empate: ${win.map(r => r.name).join(' e ')}!` : mine ? 'Você venceu!' : `${win[0].name} venceu!`;
  drawBoard(rows, title, s.host ? '' : 'Quem criou a sala pode começar outra.', true);
  const cv = document.createElement('canvas'); $('podium').append(cv);
  const [c, w, h] = prep(cv), k = w / 400;
  rows.slice(0, 3).forEach((r, i) => {
    const x = [200, 75, 325][i] * k, top = [95, 130, 150][i];
    c.fillStyle = ['#ffd21f', '#c9c2dc', '#ff9b3d'][r.place - 1] ?? '#c9c2dc'; c.strokeStyle = '#1c1230'; c.lineWidth = 5;
    c.beginPath(); c.roundRect(x - 55 * k, top, 110 * k, h, 10); c.fill(); c.stroke();
    buddy(c, x, top - 40, 36, r.avatar, { skin: r.skin, mood: i ? 'panico' : 'feliz' });
    word(c, r.place + 'º', x, top + 34, 34);
  });
  sfx.win(); if (!isCalm()) confetti();
}
function confetti() {
  const bits = Array.from({ length: 110 }, (_, i) => ({ x: Math.random(), y: -Math.random(), v: .25 + Math.random() * .35, r: Math.random() * 6, c: ['#ffd21f', '#2fe04f', '#ff3d8b', '#38b6ff', '#fff'][i % 5] }));
  const t0 = performance.now();
  (function go(now) {
    const [c, w, h] = prep($('confetti')), t = Math.max(0, now - t0) / 1000;
    if (t > 6 || $('board').hidden) return c.clearRect(0, 0, w, h);
    for (const b of bits) { c.save(); c.translate(b.x * w + Math.sin(t * 2 + b.r) * 20, (b.y + b.v * t) * h); c.rotate(b.r + t * 4); c.fillStyle = b.c; c.fillRect(-7, -4, 14, 8); c.restore(); }
    requestAnimationFrame(go);
  })(t0);
}
$('again').onclick = () => s?.host?.toLobby();

// ---------- missões ----------
function earn(rows, apply) {
  const me = rows.find(r => r.id === s.me);
  if (!me || me.gone) return;
  const won = apply(me);
  store.set('ip-missoes', JSON.stringify(stats));
  won.forEach((m, i) => setTimeout(() => toast(m), 500 + i * 900));
}
function toast(m) {
  const d = el('div'), t = el('span', `Missão completa: ${m.title}`);
  t.prepend(el('b', `Skin nova: ${m.skin}!`)); d.append(face(avatar, 'feliz', m.id), t);
  $('toasts').append(d); sfx.win(); setTimeout(() => d.remove(), 4500);
}
function drawMissions() {
  const done = MISSIONS.filter(m => isDone(stats, m)).length;
  $('missionCount').textContent = done === 12 ? 'Você completou todas as missões!' : `${done} de 12 completas. Complete a missão para liberar a skin.`;
  const item = (id, title, desc, m) => {
    const li = el('li'), b = el('button'), info = el('span'), ok = hasSkin(stats, id);
    b.type = 'button'; b.disabled = !ok; b.className = ok ? '' : 'locked'; b.setAttribute('aria-pressed', skin === id);
    info.append(el('b', title), el('span', desc));
    if (m && !ok) { const bar = el('i'), fill = el('u'); fill.style.width = progress(stats, m) / m.goal * 100 + '%'; bar.append(fill); info.append(bar); }
    b.append(face(avatar, 'feliz', id), info, el('em', ok ? skin === id ? 'Usando' : 'Usar' : m.goal > 1 ? `${progress(stats, m)} de ${m.goal}` : 'Falta'));
    b.onclick = () => { skin = id; store.set('ip-skin', id); sfx.good(); drawMissions(); [...$('missionList').querySelectorAll('button')][id].focus({ preventScroll: true }); };
    li.append(b); return li;
  };
  $('missionList').replaceChildren(item(0, 'Sem skin', 'Só o boneco'), ...MISSIONS.map(m => item(m.id, m.skin, `${m.title}: ${m.desc[0].toLowerCase()}${m.desc.slice(1)}`, m)));
  const [c, w, h] = prep($('skinHero'));
  star(c, w / 2, h / 2, h * .85, '#ffe880', 16); buddy(c, w / 2, h * .62, h * .27, avatar, { skin });
}
$('openMissions').onclick = () => { show('missions'); drawMissions(); };

// ---------- cartaz da tela inicial ----------
function hero(now) {
  requestAnimationFrame(hero);
  if ($('home').hidden) return;
  const [c, w, h] = prep($('hero')), t = isCalm() ? 1.2 : now / 1000, r = Math.min(h * .15, w * .1), ground = h * .8;
  star(c, w / 2, h * .52, Math.min(w, h) * .47, '#ff6aa6', 16, t * .1);
  ['piano', 'vaca', 'bigorna', 'moeda', 'bomba'].forEach((k, i) => {
    const y = ((t * .16 + i * .37) % 1.25) * h * .72 - r;
    c.globalAlpha = Math.max(0, Math.min(1, (h * .6 - y) / (h * .12)));
    thing(c, k, w * (.12 + i * .19), y, r * (i > 2 ? .6 : .85), Math.sin(t * 2 + i) * .4);
    c.globalAlpha = 1;
  });
  const order = [1, 5, 0, 3, 6]; order[2] = avatar; if (order.indexOf(avatar) !== 2) order[order.indexOf(avatar)] = 2;
  order.forEach((a, i) => {
    const mid = i === 2, hop = Math.abs(Math.sin(t * 3 + i * 1.1));
    buddy(c, w * (.12 + i * .19), ground - hop * h * .08 + (mid ? 0 : r * .2), r * (mid ? 1.45 : 1), a, { skin: mid ? skin : 0, mood: mid ? 'feliz' : i % 2 ? 'panico' : 'feliz', squash: hop < .15 ? .15 : 0, tilt: Math.sin(t * 2 + i) * .1 });
  });
}
requestAnimationFrame(hero);
