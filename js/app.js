// Liga tudo: telas, sessão (sala ou treino), partida e resultados.
import { $, h, icon, toast, ask, store } from './dom.js';
import { me, stats, save, look, myName, setName, face } from './me.js';
import { Session } from './session.js';
import { ERRORS } from './net.js';
import { EMOTES, cleanCode, LIVE } from './rules.js';
import { COLORS } from './heroes.js';
import { waiting, count1, dare } from './profile.js';
import { setupSettings, settings } from './settings.js';
import { stage } from './view3d.js';
import { volumes, sfx, voice, music, preload } from './audio.js';
import { setupPlay, setupControls, startRound, stopPlay, hearPlay, freeze, reserve, current } from './play.js';
import { setupHome, goHome, openCloset, drawTop } from './home.js';
import { setupLobby, useSession, drawLobby, backToLobby, redrawLobby, sayLobby } from './lobby.js';
import { setupResults, newMatch, drawScores, drawEnd } from './results.js';

let session = null, round = null, solo = null, held = null, lock = null;

// ---------- telas ----------
const shown = () => [...document.querySelectorAll('main')].find(m => !m.hidden)?.id;
const PAGES = new Set(['closet', 'shop', 'rewards', 'gallery']), calm = matchMedia('(prefers-reduced-motion: reduce)');
function show(id) {
  const old = shown(); if (old === id) return;
  for (const m of document.querySelectorAll('main')) m.hidden = m.id !== id;
  $('top').hidden = !(id === 'home' || PAGES.has(id)); document.body.dataset.screen = id; scrollTo(0, 0);
  if (!['play', 'tutorial', 'board'].includes(id)) paint(id === 'lobby' ? '#6a4df5' : '#ff3d8b', id === 'lobby' ? '#b7a6ff' : '#ff8fbe');
  if (old && !calm.matches && !(old === 'home' && PAGES.has(id))) { const w = $('wipe'); w.className = ''; void w.offsetWidth; w.className = 'go'; }
  if (id === 'home' || PAGES.has(id) || id === 'lobby') music('menu');
  if (id !== 'home') deeper();
}
function paint(bg, sky) { const r = document.documentElement.style; r.setProperty('--bg', bg); r.setProperty('--sky', sky); document.querySelector('meta[name=theme-color]').content = bg; }
// Botão Voltar do celular: volta uma tela em vez de fechar o jogo
let deep = false;
function deeper() { if (!deep) { deep = true; history.pushState({ ip: 1 }, ''); } }
addEventListener('popstate', () => {
  if (!deep) return; deep = false; const open = document.querySelector('dialog[open]'), at = shown();
  if (open) { open.close(); deeper(); } else if (session && PAGES.has(at)) { backToLobby(); deeper(); } else if (session && at !== 'lobby') { deeper(); pause(); } else if (at !== 'home') leave(true);
});
function home() { goHome(); if (deep) { deep = false; history.back(); } }

// ---------- sessão ----------
const on = {
  message: hear,
  state(s) { $('net').hidden = s === 'ok'; $('net').lastElementChild.textContent = s === 'trocando' ? 'Quem criou a sala saiu. Passando a sala para outra pessoa...' : 'A conexão caiu. Voltando...'; },
  over(why) { end(); home(); if (why === 'bye') $('error').textContent = 'Quem criou a sala saiu, e a partida acabou.'; else if (why) $('error').textContent = ERRORS[why] ?? ERRORS.server; },
};
function begin(s) { session = s; useSession(s); stayAwake(); return s; }
function end() { const s = session; session = null; round = null; solo = null; $('net').hidden = true; closeAll(); stopPlay(); freeze(false); s?.close(); useSession(null); lock?.release?.().catch(() => {}); lock = null; }
const closeAll = () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); };
async function stayAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && session) stayAwake(); if (document.hidden && session?.practice && shown() === 'play') pause(); });
addEventListener('pagehide', e => { if (!e.persisted) session?.close(); });
addEventListener('beforeunload', e => { if (session?.hosting && !session.practice && session.phase === 'round' && session.players.filter(p => !p.bot && !p.gone).length > 1) e.preventDefault(); });

function hear(m) {
  const at = shown();
  switch (m.type) {
    case 'lobby': round = null; if (session?.practice && solo) return; if (!session) { held = m; return; } stopPlay(); if (PAGES.has(at)) { held = m; return; } if (at !== 'lobby') closeAll(); drawLobby(m); return;
    case 'round': held = null; closeAll(); if (m.n === 1 || !round) newMatch(); round = m; preload(['v_' + m.game]); startRound(m, { id: session.me, players: m.players, send: x => session?.send(x), practice: session.practice }); return;
    case 'scores': if (!round || round.n !== m.n) round = { ...m, seed: 0 }; stopPlay(); music('menu', 0.6); drawScores(m, round); return;
    case 'end': stopPlay(); drawEnd(m); return;
    case 'wait': stopPlay(); wait(m); return;
    case 'joined': case 'left': { const p = (m.players ?? session.players).find(p => p.id === m.id), was = m.type === 'left'; if (p && p.id !== session.me && at !== 'lobby') toast(was ? `${p.name} saiu` : `${p.name} entrou`, was ? '' : 'Joga a partir da próxima rodada.', face(p, was), 2200); hearPlay(m); return; }
    case 'emote': { const emoji = EMOTES[m.e]; if (!emoji) return; sfx('tap', { vol: 0.7 }); if (at === 'lobby') sayLobby(m.id, emoji); else if (at === 'board') floatEmoji(m.id, emoji); else hearPlay({ ...m, emoji }); return; }
    default: hearPlay(m);
  }
}
// Cheguei no meio de uma partida
function wait(m) {
  show('board'); paint('#7a4dff', '#c9b6ff'); $('boardTitle').textContent = m.over ? 'A partida acabou' : 'Partida em andamento'; $('boardNote').textContent = m.over ? 'Esperando voltarem para a sala.' : `Você entra na próxima rodada (agora é a ${m.n} de ${m.total}).`;
  $('podium').hidden = $('gains').hidden = true; $('boardBtns').hidden = false; $('again').hidden = $('share').hidden = true; $('emotesBoard').hidden = false; $('rows').className = ''; $('rows').style.height = '';
  $('rows').replaceChildren(...m.players.map(p => h('li' + (p.id === session.me ? '.me' : ''), { style: { '--cor': COLORS[p.color] } }, h('b'), face(p), h('span.who', h('span', p.id === session.me ? 'Você' : p.name)), h('span.plus'), h('span.total', p.total))));
}
function floatEmoji(id, e) { const p = session?.players.find(p => p.id === id); const b = h('q.float', { style: { left: 12 + Math.random() * 76 + '%' } }, e, h('small', p?.id === session.me ? 'Você' : p?.name ?? '')); document.body.append(b); setTimeout(() => b.remove(), 2200); }

// ---------- entrar, criar, treinar ----------
const busy = text => { for (const id of ['create', 'practice', 'invited']) $(id).disabled = !!text; $('joinForm').lastElementChild.disabled = !!text; $('error').textContent = ''; $('error').classList.toggle('busy', !!text); if (text) $('error').textContent = text; };
function named() { if (myName().trim()) return true; $('error').textContent = 'Escreva seu nome para os amigos te reconhecerem.'; $('name').focus(); sfx('no'); return false; }
const fail = why => { busy(''); $('error').textContent = window.claude && why === 'server' ? 'Esta é a prévia: aqui só dá para treinar com robôs. As salas funcionam no site.' : ERRORS[why] ?? ERRORS.server; sfx('no'); };
async function create() { if (!named()) return; sfx('tap'); busy('Abrindo a sala...'); try { begin(await Session.create(look, on)); session.host.skill = { 0: 0, 2: 2 }[store.get('ip-robos')] ?? 1; busy(''); if (held) { drawLobby(held); held = null; } } catch (e) { end(); fail(e); } }
async function enter(code) {
  if (!named()) return; if (code.length !== 4) { $('error').textContent = 'O código tem 4 letras.'; $('code').focus(); return sfx('no'); } sfx('tap'); busy('Procurando a sala...');
  try { begin(await Session.enter(code, look, on)); busy(''); if (held) { const m = held; held = null; hear(m); } history.replaceState(history.state, '', location.pathname + location.search); invited(); } catch (e) { end(); fail(e); }
}
function practice(only) {
  sfx('tap'); end(); solo = only ?? null; begin(Session.practice(look, on, 3)); held = null;
  session.host.skill = { 0: 0, 2: 2 }[store.get('ip-robos')] ?? 1; if (solo) session.host.startOnly(solo); else session.host.lobby();
}
function invited() { const c = cleanCode(location.hash), ok = c.length === 4 && !/desafio/i.test(location.hash); $('invited').hidden = !ok; $('invited').textContent = `Entrar na sala ${c}`; $('create').classList.toggle('yellow', !ok); $('create').classList.toggle('white', ok); if (ok) $('code').value = c; }

// ---------- sair e pausar ----------
async function leave(quiet) {
  const people = session?.players.filter(p => !p.bot && !p.gone && p.id !== session.me).length ?? 0, mid = session && !session.practice && session.phase === 'round';
  if (mid && quiet !== true && !await ask({ title: 'Sair da partida?', text: session.hosting && people ? 'A sala passa para outra pessoa e a partida continua.' : 'Seus pontos desta partida se perdem.', yes: 'Sair', no: 'Ficar' })) return;
  sfx('back'); end(); home();
}
function pause() {
  const p = $('pause'); if (p.open || !session) return; const real = !!session.practice; if (real) { session.host.paused = true; freeze(true); }
  $('pauseNote').textContent = real ? 'O treino está parado.' : 'O jogo continua rolando para os outros!'; p.showModal();
}
$('pause').addEventListener('close', () => { if (session?.host) session.host.paused = false; freeze(false); });
$('resume').onclick = () => $('pause').close(); $('pauseBtn').onclick = pause;
$('emoteBtn').onclick = () => { $('emotesPlay').hidden = !$('emotesPlay').hidden; };
addEventListener('keydown', e => { if (e.key === 'Escape' && shown() === 'play' && !document.querySelector('dialog[open]')) { e.preventDefault(); pause(); } });
for (const b of document.querySelectorAll('.leave')) b.onclick = () => { if (b.closest('dialog')) b.closest('dialog').close(); leave(); };
$('again').onclick = () => { sfx('tap'); if (solo) return session.host.startOnly(solo); if (session.practice) return session.host.start(); session.host.toLobby(); };
// "Voltar" nas telas de vestir: se estou numa sala, volto para ela
function back() { if (!session) return home(); if (held) { const m = held; held = null; drawLobby(m); } else backToLobby(); }

// ---------- começo ----------
setupSettings({ onChange: s => { volumes(); stage?.quality(s.quality); reserve(); }, onTry: k => { if (k === 'sound') sfx('moeda'); if (k === 'voice') voice('boa'); } });
setupPlay({ show, paint, pushed: () => { me.pushes++; const q = count1(me, 'empurrar'); if (q) toast('Missão do dia completa!', `${q.text}. Pegue em Recompensas.`, h('span.coin.huge')); } }); setupControls();
setupHome({ show, practice, dare: () => practice(dare()), looked: () => { if (session && !session.practice) session.send({ type: 'look', ...look() }); else if (session?.host) session.host.receive('eu', { type: 'look', ...look() }); } });
setupLobby({ show, closet: () => openCloset('avatar') }); setupResults({ show, paint, session: () => session });
for (const b of document.querySelectorAll('.page .back')) b.onclick = () => { sfx('back'); back(); };
$('name').value = myName(); $('name').oninput = e => { setName(e.target.value); $('error').textContent = ''; };
$('code').oninput = e => { e.target.value = cleanCode(e.target.value); };
$('create').onclick = create; $('joinForm').onsubmit = e => { e.preventDefault(); enter(cleanCode($('code').value)); }; $('practice').onclick = () => practice(); $('invited').onclick = () => enter(cleanCode(location.hash));
addEventListener('hashchange', invited); invited(); if (/^#desafio$/i.test(location.hash)) $('dare').classList.add('wow');
if (!stage) { document.body.classList.add('no3d'); $('error').textContent = 'Este aparelho não conseguiu abrir o 3D. Atualize o navegador ou tente em outro aparelho.'; $('create').disabled = $('practice').disabled = true; }
document.fonts.ready.then(() => { goHome(); $('boot').classList.add('bye'); document.body.classList.remove('booting'); setTimeout(() => $('boot').remove(), 500); if (me.fresh) { me.fresh = false; save(); toast('Bem-vindo à turma!', 'Você ganhou 300 moedas para gastar na loja.', h('span.coin.huge')); } else if (waiting(me)) toast('Tem recompensa esperando!', 'Toque em Recompensas para pegar.', h('span.tick', icon('gift'))); });
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hostname === 'localhost') Object.assign(window, { rodada: current, sessao: () => session, perfil: me, palco: stage }); // só para os testes
