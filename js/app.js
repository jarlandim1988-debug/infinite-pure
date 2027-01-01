import { Host } from './host.js';
import { openRoom, joinRoom, ERRORS } from './net.js';
import { createGame } from './games.js';
import { cleanCode, cleanName, DURATION, TIMES } from './rules.js';
import { HEROES, COLORS } from './heroes.js';
import { Stage, portrait } from './stage.js';
import { INFO, MOD_INFO, MOD_TIP, GUIDE, TOUCH, ROULETTE, MORE, openArena, homeScene, skinScene, podiumScene } from './arenas.js';
import { autopilot } from './bots.js';
import { ITEMS } from './kart.js';
import { TRACKS } from './track.js';
import { MISSIONS, loadStats, progress, isDone, hasSkin, afterRound, afterMatch } from './missions.js';
import { setupSettings, buzz } from './settings.js';
import { sfx, setVolume, toggleMute, isMuted } from './sound.js';

const $ = id => document.getElementById(id);
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

let avatar = +(store.get('ip-heroi') ?? Math.floor(Math.random() * HEROES.length));
if (!HEROES[avatar]) avatar = 0;
const stats = loadStats(store.get('ip-missoes'));
let skin = +(store.get('ip-skin') ?? 0) || 0;
if (!hasSkin(stats, skin)) skin = 0;
let s = null;      // sessão: {me, host?, room?, link?, code?, practice, players, rows}
let play = null;   // rodada em andamento
let iceTrack = false; // a última corrida foi no Pico Gelado?
let opening = 0;   // cancela conexões antigas

// ---------- palco 3D ----------
let stage = null, idle = null; // idle: vitrine animada da tela atual
try { stage = new Stage(); } catch { /* aparelho sem WebGL: avisa na tela inicial */ }
function scene(el, build) { idle = null; if (!stage) return; stage.mount(el); idle = build(stage); }
let before = performance.now(), rest = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, now - before) / 1000); before = now;
  if (play) { if (stage) frame(now, dt); } else if (idle && (rest += dt) > 0.03) { const d = Math.min(0.1, rest); rest = 0; idle(d); stage.render(d, false); } // vitrines a 30 quadros, para poupar bateria
}
requestAnimationFrame(loop);

// ---------- telas ----------
const paint = (color, light) => { document.body.style.background = light ? `radial-gradient(circle at 50% 42%, ${light}, ${color} 78%) ${color}` : color; };
function show(id) {
  for (const x of document.querySelectorAll('.screen')) x.hidden = x.id !== id;
  document.body.classList.toggle('playing', id === 'play');
  if (id !== 'play' && id !== 'tutorial') paint({ board: '#7a4dff', lobby: '#38b6ff', missions: '#19cfd6' }[id] ?? '');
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
  const luck = Math.random(); // três robôs diferentes de você e entre si
  ['Zé Lata', 'Bipe', 'Parafuso'].forEach((name, i) => s.host.add({ id: 'bot' + i, name, avatar: (avatar + 1 + Math.floor(luck * 11 + i * 4) % 11) % HEROES.length, bot: true }));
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
    case 'lobby': s.players = m.players; s.rounds = m.rounds; s.mode = m.mode; s.rows = null; stopPlay(); return drawLobby();
    case 'round': iceTrack = m.game === 'corrida' && TRACKS[m.track].theme === 'gelo'; return startRound(m);
    case 'bomb': if (play?.round.n === m.n && play.game.bomb) { play.game.bomb(m); if (m.holder === s.me) sfx.order(); else sfx.tick(); } return;
    case 'boom': if (play?.round.n === m.n && play.game.explode) { play.game.explode(m.holder); sfx.boom(); buzz(200); } return;
    case 'ready': if (play?.round.n === m.n) { play.ready = m.ids; drawReady(); } return;
    case 'go': if (play?.round.n === m.n) play.goAt = performance.now(); return;
    case 'act': if (play?.round.n === m.n) play.game.act?.({ from: s.players.find(p => p.id === m.id)?.color ?? -1, mine: m.id === s.me, k: m.k, d: m.d }); return;
    case 'hurry': if (play?.round.n === m.n && play.game.out) play.game.limit = Math.min(play.game.limit, play.game.t + m.secs); return;
    case 'pos': if (play?.round.n === m.n && m.id !== s.me) { play.peers[m.id] = m.d; tally(m.id, m.d); } return;
    case 'status': if (play) { play.status[m.id] = m.failed ? 'Fora' : 'Pronto'; drawStrip(); } return;
    case 'left': s.players = s.players.map(p => p.id === m.id ? { ...p, gone: true } : p); if (play) { play.ctx.players = play.ctx.players.map(p => p.id === m.id ? { ...p, gone: true } : p); drawStrip(); } return;
    case 'scores': s.rows = m.rows; stopPlay(); earn(m.rows, me => afterRound(stats, m.game, me, iceTrack)); return drawBoard(m.rows, m.game === 'corrida' ? 'Resultado da corrida' : INFO[m.game].name, `${m.game === 'corrida' ? 'Corrida' : 'Rodada'} ${m.n} de ${m.total}`, false, m.game);
    case 'end': s.rows = m.rows; stopPlay(); earn(m.rows, me => afterMatch(stats, { rounds: s.mode === 'corrida' ? 0 : s.rounds, won: me.place === 1, humans: m.rows.filter(r => !r.bot && !r.gone).length })); return drawEnd(m.rows);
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
  $('roundsTitle').textContent = s.mode === 'corrida' ? 'Quantas corridas?' : 'Quantos minigames?';
  for (const b of $('modes').children) { b.setAttribute('aria-pressed', b.dataset.mode === s.mode); b.disabled = !isHost; }
  $('start').hidden = !isHost; $('start').disabled = others < 1;
  $('lobbyNote').textContent = !isHost ? 'Esperando quem criou a sala começar.' : others < 1 ? 'Mande o código para pelo menos um amigo.' : '';
  $('lobbyNote').hidden = !$('lobbyNote').textContent;
  show('lobby');
}
for (const b of $('modes').children) b.onclick = () => s?.host?.setMode(b.dataset.mode);
$('start').onclick = () => { $('start').blur(); s?.host?.start(); };
$('copy').onclick = async () => {
  const url = location.href.split('#')[0] + '#' + s.code;
  try { await navigator.clipboard.writeText(`Bora jogar Infinite Pure! Código ${s.code}: ${url}`); $('copy').textContent = 'Copiado!'; }
  catch { $('copy').textContent = 'Não deu: passe o código'; }
};

// ---------- rodada ----------
const keys = new Set(), pointer = { x: null, y: null };
let presses = 0, confirm = 0, navX = 0, navY = 0, tap = null, choice = null, held = false, useItem = false;
const btn = { x: 0, y: 0, hold: false }; // botões da tela
function startRound(round) {
  stopPlay();
  round = { ...round, mods: round.mods.filter(m => MOD_INFO[m].games.includes(round.game)) };
  const info = INFO[round.game], players = s.players.filter(p => !p.gone), slot = players.findIndex(p => p.id === s.me), me = players[slot] ?? { id: s.me, name: '', avatar, skin, color: 0 };
  idle = null;
  play = { round, game: createGame({ ...round, me: s.me, slot: Math.max(0, slot), slots: players.length, color: me.color }), status: {}, peers: {}, t0: performance.now(), goAt: 0, ready: [], phase: 'roleta', acc: 0, sent: false, sentAt: 0, said: '' };
  play.ctx = { round, me, players: players.length ? players : [me], peers: play.peers, hud, choices, item, map: $('map'), sfx };
  pointer.x = pointer.y = null; clearInput();
  $('roundNo').textContent = `${round.game === 'corrida' ? 'Corrida' : 'Rodada'} ${round.n} de ${round.total}`; $('gameName').textContent = '';
  $('time').firstChild.style.transform = 'scaleX(1)'; $('time').style.visibility = ['batata', 'corrida'].includes(round.game) ? 'hidden' : '';
  $('map').hidden = round.game !== 'corrida';
  $('stage').classList.add('spin'); paint(info.bg, info.sky);
  show('play'); drawStrip();
}
function stopPlay() { play = null; $('overlay').className = ''; $('overlay').replaceChildren(); hud(''); choices(null); item(null); touchPad(null); $('stage').classList.remove('spin'); }
function overlay(cls, ...nodes) { const o = $('overlay'); o.className = cls; o.replaceChildren(...nodes); }

// ---------- botões para celular ----------
let touch = matchMedia('(pointer: coarse)').matches;
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touch) { touch = true; if (play?.goAt) touchPad(play.round.game); } }, true);
function touchPad(game) {
  btn.x = btn.y = 0; btn.hold = false;
  const box = $('pad'), kinds = (touch && TOUCH[game]) || []; box.replaceChildren(); box.className = kinds.join(' '); $('stage').classList.toggle('pads', kinds.length > 0);
  const add = (text, cls, down, up = () => {}, name = text) => {
    const b = el('button', text, cls); b.type = 'button'; b.setAttribute('aria-label', name); const ids = new Set();
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch {} ids.add(e.pointerId); b.classList.add('on'); buzz(12); down(e); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, e => { if (ids.delete(e.pointerId) && !ids.size) { b.classList.remove('on'); up(); } });
    b.addEventListener('contextmenu', e => e.preventDefault()); box.append(b); return b;
  };
  for (const k of kinds) {
    if (k === 'anda') {
      const stick = add('', 'stick', e => move(e), () => { btn.x = btn.y = 0; knob.style.transform = ''; }, 'Direcional'), knob = el('i'); stick.append(knob);
      const move = e => { const r = stick.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R, d = Math.hypot(x, y), s = d > 1 ? 1 / d : 1; btn.x = d < 0.18 ? 0 : x * s; btn.y = d < 0.18 ? 0 : y * s; knob.style.transform = `translate(${x * s * R * 0.6}px,${y * s * R * 0.6}px)`; };
      stick.addEventListener('pointermove', e => { if (stick.classList.contains('on')) move(e); });
    } else if (k === 'lados' || k === 'volante') {
      const on = { l: 0, r: 0 }, set = () => { btn.x = on.r - on.l; };
      add('◀', 'left', () => { on.l = 1; navX = -1; set(); }, () => { on.l = 0; set(); }, 'Esquerda'); add('▶', 'right', () => { on.r = 1; navX = 1; set(); }, () => { on.r = 0; set(); }, 'Direita');
    } else if (k === 'danca') {
      for (const [t, name, x, y] of [['◀', 'Esquerda', -1, 0], ['▼', 'Baixo', 0, 1], ['▲', 'Cima', 0, -1], ['▶', 'Direita', 1, 0]]) add(t, 'step', () => { navX = x; navY = y; }, () => {}, name);
    } else if (k === 'freio') add('FREIO', 'brake', () => { btn.y = 1; }, () => { btn.y = 0; });
    else add(k, 'act', () => { btn.hold = true; if (play?.phase === 'jogo' && k !== 'CORRER') { presses++; } }, () => { btn.hold = false; });
  }
  reserve();
}

// Com o celular em pé, a arena sobe para não ficar atrás dos botões.
function reserve() {
  const box = $('stage'), first = $('pad').querySelector('button'), tall = box.clientHeight > box.clientWidth, on = first && tall && play?.round.game !== 'corrida';
  const px = on ? Math.round(Math.min(box.clientHeight * 0.42, first.offsetHeight + 26)) : 0; if (stage) stage.under = px; box.style.setProperty('--under', px + 'px');
}
addEventListener('resize', reserve);

// Texto grande por cima da arena
let hudKey = '';
function hud(main, sub = '', color = '#ffffff', pulse = false) {
  if (main && play && play.phase !== 'jogo') return;
  const key = [main, sub, color, pulse].join('|'); if (key === hudKey) return; hudKey = key;
  const h = $('hud'); h.className = pulse ? 'pulse' : ''; h.style.color = color;
  h.replaceChildren(...(main ? [el('b', main, main.length > 9 ? 'long' : '')] : []), ...(sub ? [el('span', sub)] : []));
}
let choiceKey = '';
function choices(g) {
  const on = g && play?.phase === 'jogo', over = on && (g.done || g.stun > 0), key = on ? [g.options, over, g.pick, g.late].join('|') : ''; if (key === choiceKey) return; choiceKey = key;
  $('choices').className = on && typeof g.options[0] === 'string' ? 'names' : '';
  $('choices').replaceChildren(...(on ? g.options.map((n, i) => { const b = el('button', n, over && n === g.right ? 'right' : over && i === g.pick ? 'wrong' : ''); b.type = 'button'; b.disabled = over; b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); choice = i; }; b.onclick = () => { choice = i; }; return b; }) : []));
}

// Onde estão os outros karts, pela última posição que chegou.
function rivals() {
  const list = []; for (const p of s.players) { const d = play.peers[p.id]; if (d && !p.gone && p.id !== s.me) list.push({ color: p.color, x: d[0] / 100, z: d[1] / 100, h: d[2] / 100, prog: d[3] / 1000, state: d[4] }); } return list;
}
function frame(now, dt) {
  const { round, game } = play, info = INFO[round.game];
  if (!play.goAt && now - play.t0 < TIMES.roulette * 1000) {
    const t = (now - play.t0) / 1000, race = round.game === 'corrida', names = race ? TRACKS.map(k => k.name) : ROULETTE, left = 1 - t / TIMES.roulette;
    const step = Math.floor((1 - left * left) * 16), key = step >= 15 ? (race ? TRACKS[round.track].name : round.game) : names[(step + round.n) % names.length], look = race ? info : INFO[key];
    if (step !== play.step) { play.step = step; sfx.tick(); overlay('', el('b', race ? key : look.name)); paint(look.bg, look.sky); }
    return;
  }
  if (!play.goAt) return tutorial(dt);
  if (now - play.goAt < TIMES.order * 1000) {
    if (play.phase !== 'ordem') {
      play.phase = 'ordem'; sfx.order(); show('play'); stage.mount($('stage')); play.arena = openArena(stage, play.ctx); clearInput(); $('gameName').textContent = info.name; paint(info.bg, info.sky); $('stage').classList.remove('spin'); touchPad(round.game);
      overlay('pop', el('b', info.name), ...round.mods.map(m => el('em', MOD_INFO[m].name)));
    }
    play.arena.update(game, dt); stage.render(dt); return;
  }
  const arena = play.arena ??= openArena(stage, play.ctx);
  if (play.phase !== 'jogo') { play.phase = 'jogo'; overlay(''); clearInput(); play.last = now; }
  // passos fixos: o jogo anda igual em telas de 60 ou 120 Hz
  play.acc += Math.min(0.25, (now - play.last) / 1000); play.last = now;
  const has = (...k) => k.some(x => keys.has(x)), box = $('stage');
  let at = null;
  if (pointer.x != null) at = arena.point ? arena.point(pointer.x, pointer.y) : { x: pointer.x / box.clientWidth * 1000, y: 0 };
  if (tap && arena.pick) choice = arena.pick(...tap);
  if (tap && arena.sides) navX = tap[0] < box.clientWidth / 2 ? -1 : 1;
  const steer = arena.race && held && pointer.x != null ? Math.sign(pointer.x - box.clientWidth / 2) : 0; // na corrida, segurar um lado da tela vira
  if (game.rivals) game.rivals = rivals();
  while (play?.acc >= 1 / 120) {
    play.acc -= 1 / 120;
    game.update(1 / 120, { dx: has('ArrowRight', 'd') - has('ArrowLeft', 'a') || btn.x || steer, hold: btn.hold || has(' ', 'Enter') || (held && ['batatinha', 'balao'].includes(round.game)), item: useItem, dy: has('ArrowDown', 's') - has('ArrowUp', 'w') || btn.y, x: at?.x ?? null, y: at?.y ?? null, presses, confirm, navX, navY, choice });
    if (presses && (['esmaga', 'pula', 'mira', 'voa', 'giragira'].includes(round.game) || (round.game === 'batata' && game.holder === s.me))) sfx.tap();
    clearInput();
    if (game.event) sfx[game.event]?.();
    if (game.out?.length) for (const d of game.out.splice(0)) s.send?.({ type: 'act', n: round.n, d });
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
// ---------- tutorial ----------
function tutorial(dt) {
  const { round } = play, info = INFO[round.game], guide = GUIDE[round.game];
  if (play.phase !== 'tutorial') {
    play.phase = 'tutorial'; overlay(''); show('tutorial'); paint(info.bg, info.sky); stage.mount($('demo'));
    $('tutNo').textContent = `${round.game === 'corrida' ? 'Corrida' : 'Rodada'} ${round.n} de ${round.total}`;
    $('tutName').textContent = round.game === 'corrida' ? TRACKS[round.track].name : info.name; $('tutGoal').textContent = guide.goal; $('tutTip').textContent = guide.tip;
    const block = (title, list) => { const d = el('div'); d.append(el('h4', title), ...list.map(([k, v]) => { const p = el('p'); p.append(el('kbd', k), ` ${v}`); return p; })); return d; };
    const pc = block('No computador', guide.pc), cel = block('No celular', guide.cel); $('tutKeys').replaceChildren(...(touch ? [cel, pc] : [pc, cel])); $('tutKeys').firstChild.className = 'mine';
    $('tutMods').replaceChildren(...round.mods.map(m => el('em', `${MOD_INFO[m].name}: ${MOD_TIP[m]}`)));
    play.until = performance.now() + TIMES.tutorial * 1000; play.left = null; startDemo(); drawReady();
  }
  const left = Math.max(0, Math.ceil((play.until - performance.now()) / 1000)); if (left !== play.left) { play.left = left; drawReady(); }
  runDemo(dt);
}
function drawReady() {
  if (play?.phase !== 'tutorial') return;
  const on = s.players.filter(p => !p.gone), mine = play.ready.includes(s.me);
  $('ready').disabled = mine; $('ready').textContent = mine ? 'Esperando os outros...' : 'Pronto!';
  $('readyNote').textContent = `${play.ready.length} de ${on.length} prontos. Começa em ${play.left ?? TIMES.tutorial} s.`;
}
function sendReady() { if (play?.phase === 'tutorial' && !play.ready.includes(s.me)) { $('ready').disabled = true; sfx.good(); s.send?.({ type: 'ready', n: play.round.n }); } }
$('ready').onclick = sendReady;
// Demonstração: seu personagem jogando sozinho, em silêncio, com outro sorteio.
function startDemo() {
  const round = { ...play.round, seed: (play.round.seed ^ 0x5f3759) >>> 0, mods: [], speed: 1 }, me = { ...play.ctx.me, gone: false }, quiet = { thud() {}, tick() {} };
  const g = createGame({ ...round, me: me.id, slot: 0, slots: 1, color: me.color }); if (round.game === 'corrida') g.t = 2.4;
  play.demo = { g, drive: autopilot(round), arena: openArena(stage, { round, me, players: [me], peers: {}, hud() {}, choices() {}, item() {}, sfx: quiet }), wait: 0, seq: 0, next: 0 };
}
function runDemo(dt) {
  const d = play.demo, g = d.g;
  if (play.round.game === 'batata' && g.boom == null) {
    if (g.t >= d.next) { d.seq++; const me = d.seq % 2; g.bomb({ holder: me ? s.me : 'robo-bomba', need: 4, seq: d.seq }); d.next = g.t + (me ? 1.5 : 0.9); d.tap = 0; if (d.seq > 7) g.explode('robo-bomba'); }
    d.tap = (d.tap ?? 0) + dt; const hit = d.tap > 0.35; if (hit) d.tap = 0; g.update(dt, { presses: +hit });
  } else for (let left = dt; left > 0; left -= 1 / 60) { if (!g.done || play.round.game === 'batata') { g.update(Math.min(left, 1 / 60), d.drive(g)); if (g.out) for (const a of g.out.splice(0)) g.act({ from: g.color, mine: true, k: ++d.seq, d: a }); } }
  d.arena.update(g, dt); stage.render(dt);
  if (g.done || g.boom != null) { d.wait += dt; if (d.wait > 1.6) startDemo(); }
}
let itemKey;
function item(kind) { if (kind === itemKey) return; itemKey = kind; const b = $('item'); b.hidden = !kind; b.textContent = kind ? `${ITEMS[kind].icon} ${ITEMS[kind].name}` : ''; b.className = kind ?? ''; }

// Pontos ao vivo de cada um, embaixo da arena
function tally(id, d) {
  const i = { pega: 2, esmaga: 0, acha: 0, mira: 1, bandeiras: 0, contas: 0, memoria: 0 }[play.round.game] ?? MORE[play.round.game]?.tally; if (i == null) return;
  const e = [...$('strip').children].find(x => x.dataset.id === String(id)); if (e) e.querySelector('strong').textContent = d[i];
}
function drawStrip() {
  const old = new Map([...$('strip').children].map(e => [e.dataset.id, e.querySelector('strong').textContent]));
  $('strip').replaceChildren(...(['batata', 'corrida'].includes(play.round.game) ? [] : s.players.map(p => {
    const st = p.gone ? 'Saiu' : play.status[p.id], d = el('div', '', st && st !== 'Pronto' ? 'out' : ''); d.dataset.id = p.id; d.style.setProperty('--cor', COLORS[p.color]);
    d.append(face(p.avatar, st === 'Fora' ? 'tonto' : 'feliz', p.skin), el('strong', play.phase === 'roleta' ? '' : old.get(String(p.id)) ?? ''), el('small', st ?? (p.id === s.me ? 'Você' : p.name)));
    return d;
  })));
}

// ---------- controles ----------
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'a', 'd', 'w', 's', 'Enter'];
const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', e => {
  if ($('settings').open) return;
  if (play?.phase === 'tutorial') { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); sendReady(); } return; }
  if (['conta', 'bandeiras', 'contas', 'memoria', 'cortrocada', 'letra', 'copos'].includes(play?.round.game) && '1234'.includes(e.key)) choice = +e.key - 1;
  if (!play || !GAME_KEYS.includes(keyOf(e)) || (e.target.closest?.('button') && !e.target.closest('#stage'))) return;
  e.preventDefault();
  if (e.repeat) return;
  const k = keyOf(e);
  if (k === ' ' || k === 'Enter') { presses++; confirm++; keys.add(k); } else { navX = { ArrowRight: 1, d: 1, ArrowLeft: -1, a: -1 }[k] ?? 0; navY = { ArrowDown: 1, s: 1, ArrowUp: -1, w: -1 }[k] ?? 0; keys.add(k); pointer.x = pointer.y = null; }
});
addEventListener('keyup', e => keys.delete(keyOf(e)));
addEventListener('blur', () => keys.clear());
const place = e => { const r = $('stage').getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; };
$('stage').addEventListener('pointerdown', e => { e.preventDefault(); held = true; place(e); if (play?.phase === 'jogo') { presses++; tap = [pointer.x, pointer.y]; } });
$('stage').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) place(e); });
for (const k of ['pointerup', 'pointercancel']) $('stage').addEventListener(k, e => { if (e.pointerType !== 'mouse') pointer.x = pointer.y = null; });
for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => { held = false; });
$('item').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); useItem = true; });
$('stage').addEventListener('contextmenu', e => e.preventDefault());

function clearInput() { presses = confirm = navX = navY = 0; tap = choice = null; useItem = false; }

// ---------- placar ----------
const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
function detail(r, game) {
  if (r.gone) return 'Saiu';
  if (MORE[game]) return r.failed ? MORE[game].bad : MORE[game].ok(r.score);
  if (r.failed) return { desvia: 'Achatado', batata: 'Explodiu', naoaperta: 'Errou a hora', pega: 'Ficou sem moedas', esmaga: 'Fraquinho', pula: 'Tropeçou', equilibra: 'Quebrou tudo', conta: 'Errou a conta', acha: 'Achou poucos', bandeiras: 'Acertou poucas', contas: 'Errou as contas', memoria: 'Esqueceu tudo', corcerta: 'Caiu', batatinha: 'Não chegou', corrida: 'Ficou para trás', mira: 'Mira ruim' }[game];
  return { desvia: 'Sobreviveu', batata: 'Escapou', naoaperta: `${(-r.score / 1000).toFixed(2).replace('.', ',')} s`, pega: `${r.score} moedas`, esmaga: `${r.score} toques`, pula: 'Pulou tudo', equilibra: 'Não caiu', conta: `Acertou em ${(-r.score / 1000).toFixed(1).replace('.', ',')} s`, acha: `Achou ${r.score}`, bandeiras: `${r.score} bandeiras`, contas: `${r.score} contas`, memoria: `${r.score} sequências`, corcerta: 'Ficou de pé', batatinha: r.score > 500 ? `Chegou em ${(1000 - r.score).toFixed(1).replace('.', ',')} s` : 'Quase chegou', corrida: r.score > 500 ? clock(1000 - r.score) : 'Não terminou', mira: `${r.score} pontos` }[game];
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

setupSettings(c => { setVolume(c.volume / 100); stage?.quality(c.quality); if (play) reserve(); });
show('home');
if (!stage) { $('error').textContent = 'Este aparelho não consegue mostrar 3D. Tente atualizar o navegador ou usar outro aparelho.'; for (const b of document.querySelectorAll('#home .big')) b.disabled = true; }

if (location.hostname === 'localhost') window.rodada = () => play; // só para os testes
