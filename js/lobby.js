// Sala: código, quem está dentro, modo, rodadas, minigames, robôs e reações.
import { $, h, icon, store } from './dom.js';
import { GROUPS, GAMES, MODES, MAX_ROUNDS, MAX_PLAYERS, EMOTES } from './rules.js';
import { COLORS } from './heroes.js';
import { INFO } from './arenas.js';
import { face, me } from './me.js';
import { scene } from './view3d.js';
import { lobbyScene } from './scenes.js';
import { sfx, cry } from './audio.js';
import { SKILLS } from './bots.js';

let s = null, last = null, view = null, ui = {}, known = new Set();
// ui: { show(tela), closet() }
export function setupLobby(hooks) {
  ui = hooks; for (const id of ['emotesLobby', 'emotesBoard', 'emotesPlay']) $(id).replaceChildren(...EMOTES.map((e, i) => h('button', { 'aria-label': `Reagir com ${e}`, onclick: () => { s?.send({ type: 'emote', e: i }); if (id === 'emotesPlay') $('emotesPlay').hidden = true; } }, e)));
  $('start').onclick = () => { if (s?.host) { sfx('go'); s.host.start(); } };
  $('imReady').onclick = () => { const mine = last?.players.find(p => p.id === s?.me); sfx('ready'); s?.send({ type: 'pronto', on: !mine?.ready }); };
  $('poolOk').onclick = () => $('pool').close(); $('invite').onclick = invite;
}
export const useSession = session => { s = session; known = new Set(); last = null; view = null; };
const linkTo = code => `${location.href.split('#')[0]}#${code}`;
async function invite() {
  const text = `Bora jogar Infinite Pure! Código da sala: ${s.code}`, url = linkTo(s.code); sfx('tap');
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Infinite Pure', text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); $('invite').textContent = 'Copiado!'; } catch { $('invite').textContent = 'Copie o endereço'; } setTimeout(() => { $('invite').textContent = 'Convidar'; }, 2200);
}
export function drawLobby(m) {
  const first = $('lobby').hidden || !view; last = m; ui.show('lobby');
  if (first) view = scene($('lobbyView'), st => lobbyScene(st));
  view?.set(m.players, s.me); for (const p of m.players) if (!known.has(p.id)) { if (known.size && !first) { sfx('join'); cry(p.avatar, 0.5); } known.add(p.id); } for (const id of known) if (!m.players.some(p => p.id === id)) { known.delete(id); sfx('leave'); }
  const host = s.hosting, mine = m.players.find(p => p.id === s.me), people = m.players.filter(p => !p.bot), ready = people.filter(p => p.ready).length, n = m.players.length;
  $('codeBox').hidden = !s.code; $('emotesLobby').hidden = !!s.practice; $('roomCode').textContent = s.code ?? ''; $('lobbyTitle').textContent = s.practice ? 'Treino' : `${n} de ${MAX_PLAYERS} na sala`;
  $('people').replaceChildren(...m.players.map(p => h('li' + (p.ready && !p.bot ? '.ready' : ''), { style: { '--cor': COLORS[p.color] } }, h('span.pic', face(p), p.level > 0 && !p.bot && h('i', p.level)), h('b', p.id === s.me ? 'Você' : p.name), h('small', p.bot ? 'Robô' : p.id === m.owner ? 'Dono' : p.ready ? 'Pronto' : 'Esperando'),
    host && p.id !== s.me && h('button.kick', { 'aria-label': `Tirar ${p.name}`, onclick: () => s.kick(p.id) }, icon('x')))),
    ...(host && n < MAX_PLAYERS ? [h('li.add', h('button', { onclick: () => { sfx('tap'); s.host.setBots(m.bots + 1); } }, h('span.pic', icon('robot')), h('b', '+ Robô')))] : []));
  // regras: só o dono muda
  const modes = h('div.modes', { role: 'group', 'aria-label': 'Modo' }, Object.entries(MODES).map(([k, v]) => h('button', { 'aria-pressed': String(k === m.mode), disabled: !host, onclick: () => { sfx('tap'); s.host.setMode(k); } }, icon({ minigames: 'pad', corrida: 'flag', misto: 'star' }[k]), h('b', v.name))));
  const count = h('div.count', h('span', m.mode === 'corrida' ? 'Corridas' : 'Rodadas'), h('button.round', { 'aria-label': 'Menos rodadas', disabled: !host || m.rounds <= 1, onclick: () => { sfx('tap'); s.host.setRounds(m.rounds - 1); } }, '−'), h('b', { 'aria-live': 'polite' }, m.rounds), h('button.round', { 'aria-label': 'Mais rodadas', disabled: !host || m.rounds >= MAX_ROUNDS, onclick: () => { sfx('tap'); s.host.setRounds(m.rounds + 1); } }, '+'));
  const pool = m.mode !== 'corrida' && (host ? h('button.mini', { onclick: openPool }, m.pool === GAMES.length ? `Todos os ${m.pool} minigames` : `${m.pool} minigames escolhidos`) : h('small', m.pool === GAMES.length ? 'Todos os minigames' : `${m.pool} minigames escolhidos`));
  const level = m.bots > 0 && host && h('div.skill', h('span', 'Robôs'), SKILLS.map((t, i) => h('button', { 'aria-pressed': String(i === m.skill), onclick: () => { sfx('tap'); store.set('ip-robos', i); s.host.setSkill(i); } }, t)));
  $('rules').replaceChildren(modes, ...(level ? [level] : []), h('div.line', count, pool, h('button.mini', { onclick: () => { sfx('tap'); ui.closet(); } }, 'Trocar visual')));
  $('start').hidden = !host; $('imReady').hidden = host; $('imReady').textContent = mine?.ready ? 'Pronto! (cancelar)' : 'Estou pronto!'; $('imReady').classList.toggle('on', !!mine?.ready);
  const wait = people.length - ready; $('start').disabled = n < 2; $('start').textContent = n < 2 ? 'Falta gente' : 'Começar';
  $('lobbyNote').textContent = host ? n < 2 ? 'Mande o convite para os amigos ou coloque um robô.' : s.practice ? '' : wait ? `${wait === 1 ? 'Falta 1 pessoa ficar pronta' : `Faltam ${wait} pessoas ficarem prontas`}. Dá para começar mesmo assim.` : people.length > 1 ? 'Todo mundo pronto!' : '' : `${m.players.find(p => p.id === m.owner)?.name ?? 'O dono'} começa a partida.`;
}
export const sayLobby = (id, e) => view?.say(id, e);
export const redrawLobby = () => { if (last && !$('lobby').hidden) { view = null; drawLobby(last); } };
export const backToLobby = () => { if (last) { view = null; drawLobby(last); } };

// ---------- escolher minigames ----------
function openPool() { drawPool(); $('pool').showModal(); $('pool').scrollTop = 0; }
function drawPool() {
  const on = new Set(s.host.pool), set = list => { sfx('tap'); s.host.setPool(list); drawPool(); }, fav = GAMES.filter(g => (me.seen[g] ?? 0) > 0);
  $('poolPresets').replaceChildren(...[['Todos', GAMES], ...Object.values(GROUPS).map(g => [`Só ${g.name.toLowerCase()}`, g.games])].map(([t, l]) => h('button', { 'aria-pressed': String(on.size === l.length && l.every(g => on.has(g))), onclick: () => set(l) }, t)));
  $('poolBody').replaceChildren(...Object.values(GROUPS).flatMap(g => [h('h3', g.name), h('div.picks', g.games.map(k => h('button', { 'aria-pressed': String(on.has(k)), style: { '--bg': INFO[k].bg }, onclick: () => set(on.has(k) && on.size > 1 ? [...on].filter(x => x !== k) : [...on, k]) }, INFO[k].name)))]));
  $('poolOk').textContent = `Pronto (${on.size})`;
}
