import { Host } from './host.js';
import { openRoom, joinRoom, ERRORS } from './net.js';
import { createGame } from './games.js';
import { cleanCode, cleanName, DURATION, TIMES } from './rules.js';
import { HEROES, COLORS } from './heroes.js';
import { Stage, portrait } from './stage.js';
import { INFO, MOD_INFO, openArena, homeScene, skinScene, podiumScene } from './arenas.js';
import { MISSIONS, loadStats, progress, isDone, hasSkin, afterRound, afterMatch } from './missions.js';
import { sfx, toggleMute, isMuted } from './sound.js';

const $ = id => document.getElementById(id);
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

let avatar = +(store.get('ip-heroi') ?? Math.floor(Math.random() * 5));
if (!HEROES[avatar]) avatar = 0;
const stats = loadStats(store.get('ip-missoes'));
let skin = +(store.get('ip-skin') ?? 0) || 0;
if (!hasSkin(stats, skin)) skin = 0;
let s = null;      // sessão: {me, host?, room?, link?, code?, practice, players, rows}
let play = null;   // rodada em andamento
let lastMods = []; // caos da última rodada, para as missões
let opening = 0;   // cancela conexões antigas

// ---------- palco 3D ----------
let stage = null, idle = null; // idle: vitrine animada da tela atual
try { stage = new Stage(); } catch { /* aparelho sem WebGL: avisa na tela inicial */ }
function scene(el, build) { idle = null; if (!stage) return; stage.mount(el); idle = build(stage); }
let before = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, now - before) / 1000); before = now;
  if (play) frame(now, dt); else if (idle) { idle(dt); stage.render(dt); }
}
requestAnimationFrame(loop);

// ---------- telas ----------
const paint = (color, light) => { document.body.style.background = light ? `radial-gradient(circle at 50% 42%, ${light}, ${color} 78%) ${color}` : color; };
function show(id) {
  for (const x of document.querySelectorAll('.screen')) x.hidden = x.id !== id;
  document.body.classList.toggle('playing', id === 'play');
  if (id !== 'play') paint({ board: '#7a4dff', lobby: '#38b6ff', missions: '#19cfd6' }[id] ?? '');
  if (id !== 'play') idle = null;
  if (id === 'home') showHero();
  scrollTo(0, 0);
}
const showHero = () => scene($('hero'), st => homeScene(st, avatar, skin));
const face = (i, mood, skin = 0) => portrait(i, skin, mood === 'tonto');
const fail = why => { $('error').textContent = window.claude && why === 'server' ? 'Esta é a prévia: aqui só dá para treinar com robôs. As salas funcionam no site.' : ERRORS[why] ?? ERRORS.server; };

// ---------- início ----------
$('name').value = store.get('ip-nome') ?? '';
$('avatars').append(...HEROES.map((b, i) => {
  const btn = el('button'); btn.type = 'button'; btn.setAttribute('role', 'radio'); btn.setAttribute('aria-label', b.name);
  btn.append(face(i)); btn.onclick = () => { avatar = i; store.set('ip-heroi', i); paintAvatars(); showHero(); };
  return btn;
}));
function paintAvatars() { [...$('avatars').children].forEach((b, i) => b.setAttribute('aria-checked', i === avatar)); $('who').replaceChildren(el('b', HEROES[avatar].name), ` ${HEROES[avatar].trait}`); }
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
  const mine = s; // depois que eu saio, a sala antiga não mexe mais na tela
  s.host = new Host(m => { room?.broadcast(m); if (s === mine) handle(m); });
  s.send = m => s.host.receive(me, m);
  s.host.add({ id: me, ...profile() });
}
$('practice').onclick = () => {
  $('error').textContent = '';
  hostSession(null, true);
  ['Zé Lata', 'Bipe', 'Parafuso'].forEach((name, i) => s.host.add({ id: 'bot' + i, name, avatar: (avatar + 1 + i) % 5, bot: true }));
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
    case 'round': lastMods = m.mods.filter(k => MOD_INFO[k].games.includes(m.game)); return startRound(m);
    case 'bomb': if (play?.round.n === m.n && play.game.bomb) { play.game.bomb(m); if (m.holder === s.me) sfx.order(); else sfx.tick(); } return;
    case 'boom': if (play?.round.n === m.n && play.game.explode) { play.game.explode(m.holder); sfx.boom(); navigator.vibrate?.(200); } return;
    case 'pos': if (play?.round.n === m.n && m.id !== s.me) { play.peers[m.id] = m.d; tally(m.id, m.d); } return;
    case 'status': if (play) { play.status[m.id] = m.failed ? 'Fora' : 'Pronto'; drawStrip(); } return;
    case 'left': s.players = s.players.map(p => p.id === m.id ? { ...p, gone: true } : p); if (play) { play.ctx.players = play.ctx.players.map(p => p.id === m.id ? { ...p, gone: true } : p); drawStrip(); } return;
    case 'scores': s.rows = m.rows; stopPlay(); earn(m.rows, me => afterRound(stats, m.game, me, lastMods)); return drawBoard(m.rows, INFO[m.game].name, `Rodada ${m.n} de ${m.total}`, false, m.game);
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
  $('players').replaceChildren(...s.players.map(p => { const li = el('li'); li.style.setProperty('--cor', COLORS[p.color]); li.append(face(p.avatar, 'feliz', p.skin), el('span', p.id === s.me ? `${p.name} (você)` : p.name)); return li; }));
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
let presses = 0, confirm = 0, navX = 0, navY = 0, tap = null, choice = null;
function startRound(round) {
  stopPlay();
  round = { ...round, mods: round.mods.filter(m => MOD_INFO[m].games.includes(round.game)) };
  const info = INFO[round.game], players = s.players.filter(p => !p.gone), slot = players.findIndex(p => p.id === s.me), me = players[slot] ?? { id: s.me, name: '', avatar, skin, color: 0 };
  idle = null; stage.mount($('stage'));
  play = { round, game: createGame({ ...round, me: s.me, slot: Math.max(0, slot), slots: players.length }), status: {}, peers: {}, t0: performance.now(), phase: 'roleta', acc: 0, sent: false, sentAt: 0, said: '' };
  play.ctx = { round, me, players: players.length ? players : [me], peers: play.peers, hud, choices, sfx };
  play.arena = openArena(stage, play.ctx);
  pointer.x = pointer.y = null; clearInput();
  $('roundNo').textContent = `Rodada ${round.n} de ${round.total}`; $('gameName').textContent = '';
  $('time').firstChild.style.transform = 'scaleX(1)'; $('time').style.visibility = round.game === 'batata' ? 'hidden' : '';
  $('stage').classList.add('spin'); paint(info.bg, info.sky);
  show('play'); drawStrip();
}
function stopPlay() { play = null; $('overlay').className = ''; $('overlay').replaceChildren(); hud(''); choices(null); $('stage').classList.remove('spin'); }
function overlay(cls, ...nodes) { const o = $('overlay'); o.className = cls; o.replaceChildren(...nodes); }

// Texto grande por cima da arena
let hudKey = '';
function hud(main, sub = '', color = '#ffffff', pulse = false) {
  if (play && play.phase !== 'jogo') main = sub = '';
  const key = [main, sub, color, pulse].join('|'); if (key === hudKey) return; hudKey = key;
  const h = $('hud'); h.className = pulse ? 'pulse' : ''; h.style.color = color;
  h.replaceChildren(...(main ? [el('b', main, main.length > 9 ? 'long' : '')] : []), ...(sub ? [el('span', sub)] : []));
}
let choiceKey = '';
function choices(g) {
  const on = g && play?.phase === 'jogo', key = on ? [g.options, g.done, g.pick, g.late].join('|') : ''; if (key === choiceKey) return; choiceKey = key;
  $('choices').replaceChildren(...(on ? g.options.map((n, i) => { const b = el('button', n, g.done && n === g.right ? 'right' : g.done && i === g.pick ? 'wrong' : ''); b.type = 'button'; b.disabled = g.done; b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); choice = i; }; b.onclick = () => { choice = i; }; return b; }) : []));
}

function frame(now, dt) {
  const { round, game, arena } = play, info = INFO[round.game], t = (now - play.t0) / 1000;
  if (t < TIMES.roulette) {
    const names = Object.keys(INFO), left = 1 - t / TIMES.roulette;
    const step = Math.floor((1 - left * left) * 16), key = step >= 15 ? round.game : names[(step + round.n) % names.length];
    if (step !== play.step) { play.step = step; sfx.tick(); overlay('', el('b', INFO[key].name)); paint(INFO[key].bg, INFO[key].sky); }
    if (!play.warm) { play.warm = true; arena.update(game, 0); stage.render(0); } // prepara a arena escondida
    return;
  }
  if (t < TIMES.roulette + TIMES.order) {
    if (play.phase !== 'ordem') {
      play.phase = 'ordem'; sfx.order(); $('gameName').textContent = info.name; paint(info.bg, info.sky); $('stage').classList.remove('spin');
      overlay('pop', el('b', info.name), el('span', info.hint), ...round.mods.map(m => el('em', MOD_INFO[m].name)));
    }
    arena.update(game, dt); stage.render(dt); return;
  }
  if (play.phase !== 'jogo') { play.phase = 'jogo'; overlay(''); clearInput(); play.last = now; }
  // passos fixos: o jogo anda igual em telas de 60 ou 120 Hz
  play.acc += Math.min(0.25, (now - play.last) / 1000); play.last = now;
  const has = (...k) => k.some(x => keys.has(x)), box = $('stage');
  let at = null;
  if (pointer.x != null) at = arena.point ? arena.point(pointer.x, pointer.y) : { x: pointer.x / box.clientWidth * 1000, y: 0 };
  if (tap && arena.pick) choice = arena.pick(...tap);
  while (play?.acc >= 1 / 120) {
    play.acc -= 1 / 120;
    game.update(1 / 120, { dx: has('ArrowRight', 'd') - has('ArrowLeft', 'a'), dy: has('ArrowDown', 's') - has('ArrowUp', 'w'), x: at?.x ?? null, y: at?.y ?? null, presses, confirm, navX, navY, choice });
    if (presses && (['esmaga', 'pula', 'mira'].includes(round.game) || (round.game === 'batata' && game.holder === s.me))) sfx.tap();
    clearInput();
    if (game.event) sfx[game.event]();
    if (game.passed != null) s.send?.({ type: 'pass', seq: game.passed });
  }
  if (game.done && play.sent && (round.game === 'desvia' || round.game === 'pula')) game.t = Math.min(DURATION[round.game], game.t + dt); // quem caiu continua assistindo
  if (round.game !== 'batata') $('time').firstChild.style.transform = `scaleX(${Math.max(0, 1 - game.t / DURATION[round.game])})`;
  arena.update(game, dt); stage.render(dt);
  // mostra meu personagem na tela dos amigos
  if (now - play.sentAt > 95 && round.game !== 'batata') { const d = game.snap(), key = d.join(); if (key !== play.said) { play.said = key; play.sentAt = now; s.send?.({ type: 'pos', n: round.n, d }); tally(s.me, d); } }
  if (game.done && !play.sent) {
    play.sent = true; const r = game.result();
    r.failed ? sfx.hit() : sfx.good();
    overlay('wait', el('span', r.failed ? 'Já era! Esperando os outros...' : 'Boa! Esperando os outros...'));
    s.send?.({ type: 'result', n: round.n, ...r }); // por último: pode encerrar a rodada na hora
  }
}
// Pontos ao vivo de cada um, embaixo da arena
function tally(id, d) {
  const i = { pega: 2, esmaga: 0, acha: 0, mira: 1 }[play.round.game]; if (i == null) return;
  const e = [...$('strip').children].find(x => x.dataset.id === String(id)); if (e) e.querySelector('strong').textContent = d[i];
}
function drawStrip() {
  const old = new Map([...$('strip').children].map(e => [e.dataset.id, e.querySelector('strong').textContent]));
  $('strip').replaceChildren(...(play.round.game === 'batata' ? [] : s.players.map(p => {
    const st = p.gone ? 'Saiu' : play.status[p.id], d = el('div', '', st && st !== 'Pronto' ? 'out' : ''); d.dataset.id = p.id; d.style.setProperty('--cor', COLORS[p.color]);
    d.append(face(p.avatar, st === 'Fora' ? 'tonto' : 'feliz', p.skin), el('strong', play.phase === 'roleta' ? '' : old.get(String(p.id)) ?? ''), el('small', st ?? (p.id === s.me ? 'Você' : p.name)));
    return d;
  })));
}

// ---------- controles ----------
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'a', 'd', 'w', 's', 'Enter'];
const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', e => {
  if (play?.round.game === 'conta' && '1234'.includes(e.key)) choice = +e.key - 1;
  if (!play || !GAME_KEYS.includes(keyOf(e)) || (e.target.closest?.('button') && !e.target.closest('#stage'))) return;
  e.preventDefault();
  if (e.repeat) return;
  const k = keyOf(e);
  if (k === ' ' || k === 'Enter') { presses++; confirm++; } else { navX = { ArrowRight: 1, d: 1, ArrowLeft: -1, a: -1 }[k] ?? 0; navY = { ArrowDown: 1, s: 1, ArrowUp: -1, w: -1 }[k] ?? 0; keys.add(k); pointer.x = pointer.y = null; }
});
addEventListener('keyup', e => keys.delete(keyOf(e)));
addEventListener('blur', () => keys.clear());
const place = e => { const r = $('stage').getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; };
$('stage').addEventListener('pointerdown', e => { e.preventDefault(); place(e); if (play?.phase === 'jogo') { presses++; tap = [pointer.x, pointer.y]; } });
$('stage').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) place(e); });
for (const k of ['pointerup', 'pointercancel']) $('stage').addEventListener(k, e => { if (e.pointerType !== 'mouse') pointer.x = pointer.y = null; });
$('stage').addEventListener('contextmenu', e => e.preventDefault());

function clearInput() { presses = confirm = navX = navY = 0; tap = choice = null; }

// ---------- placar ----------
function detail(r, game) {
  if (r.gone) return 'Saiu';
  if (r.failed) return { desvia: 'Achatado', batata: 'Explodiu', naoaperta: 'Errou a hora', pega: 'Ficou sem moedas', esmaga: 'Fraquinho', pula: 'Tropeçou', equilibra: 'Quebrou tudo', conta: 'Errou a conta', acha: 'Achou poucos', mira: 'Mira ruim' }[game];
  return { desvia: 'Sobreviveu', batata: 'Escapou', naoaperta: `${(-r.score / 1000).toFixed(2).replace('.', ',')} s`, pega: `${r.score} moedas`, esmaga: `${r.score} toques`, pula: 'Pulou tudo', equilibra: 'Não caiu', conta: `Acertou em ${(-r.score / 1000).toFixed(1).replace('.', ',')} s`, acha: `Achou ${r.score}`, mira: `${r.score} pontos` }[game];
}
function drawBoard(rows, title, note, final, game) {
  $('boardTitle').textContent = title; $('boardNote').textContent = note; $('podium').hidden = true;
  $('again').hidden = !final || !s?.host;
  $('board').querySelector('.leave').hidden = !final;
  $('rows').replaceChildren(...rows.map(r => {
    const li = el('li', '', r.id === s.me ? 'me' : ''), who = el('span', r.name, 'who');
    if (!final) who.append(el('small', detail(r, game)));
    li.style.setProperty('--cor', COLORS[r.color]);
    li.append(el('span', r.place + 'º'), face(r.avatar, !final && r.failed ? 'tonto' : 'feliz', r.skin), who, el('span', final ? '' : '+' + r.gained, 'plus' + (r.gained ? '' : ' zero')), el('span', r.total, 'total'));
    return li;
  }));
  show('board');
}
function drawEnd(rows) {
  const win = rows.filter(r => r.place === 1), mine = win.some(r => r.id === s.me);
  const title = win.length > 1 ? `Empate: ${win.map(r => r.name).join(' e ')}!` : mine ? 'Você venceu!' : `${win[0].name} venceu!`;
  drawBoard(rows, title, s.host ? '' : 'Quem criou a sala pode começar outra.', true);
  $('podium').hidden = false; scene($('podium'), st => podiumScene(st, rows, s.me)); sfx.win();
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
  $('missionCount').textContent = done === MISSIONS.length ? 'Você completou todas as missões!' : `${done} de ${MISSIONS.length} completas. Complete a missão para liberar a skin.`;
  const item = (id, title, desc, m) => {
    const li = el('li'), b = el('button'), info = el('span'), ok = hasSkin(stats, id);
    b.type = 'button'; b.dataset.skin = id; b.disabled = !ok; b.className = ok ? '' : 'locked'; b.setAttribute('aria-pressed', skin === id);
    info.append(el('b', title), el('span', desc));
    if (m && !ok) { const bar = el('i'), fill = el('u'); fill.style.width = progress(stats, m) / m.goal * 100 + '%'; bar.append(fill); info.append(bar); }
    b.append(face(avatar, 'feliz', id), info, el('em', ok ? skin === id ? 'Usando' : 'Usar' : m.goal > 1 ? `${progress(stats, m)} de ${m.goal}` : 'Falta'));
    b.onclick = () => { skin = id; store.set('ip-skin', id); sfx.good(); drawMissions(); $('missionList').querySelector(`[data-skin="${id}"]`).focus({ preventScroll: true }); };
    li.append(b); return li;
  };
  $('missionList').replaceChildren(item(0, 'Sem skin', 'Só o personagem'), ...MISSIONS.map(m => item(m.id, m.skin, `${m.title}: ${m.desc[0].toLowerCase()}${m.desc.slice(1)}`, m)));
  scene($('skinHero'), st => skinScene(st, avatar, skin));
}
$('openMissions').onclick = () => { show('missions'); drawMissions(); };

show('home');
if (!stage) { $('error').textContent = 'Este aparelho não consegue mostrar 3D. Tente atualizar o navegador ou usar outro aparelho.'; for (const b of document.querySelectorAll('#home .big')) b.disabled = true; }
