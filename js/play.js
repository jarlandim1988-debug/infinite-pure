// Uma rodada na tela: roleta, tutorial, contagem, jogo, botões do celular e textos por cima da arena.
import { $, h } from './dom.js';
import { createGame, rivals } from './games.js';
import { DURATION, TIMES, PUSHY, SURVIVAL, LIVE, introOf } from './rules.js';
import { COLORS } from './heroes.js';
import { INFO, GUIDE, TOUCH, ROULETTE, MORE, openArena } from './arenas.js';
import { ITEMS as RACE_ITEMS } from './kart.js';
import { TRACKS } from './track.js';
import { Demo } from './demo.js';
import { stage, play as onFrame } from './view3d.js';
import { heroesIn, bubble } from './stage.js';
import { settings, buzz } from './settings.js';
import { sfx, voice, music, fx, hush, cry } from './audio.js';
import { me as mine, face } from './me.js';
import { titleOf, keysBlock } from './texts.js';

let play = null, away = 0, pausedAt = null, ui = {};
export const current = () => play;
const clock = () => (pausedAt ?? performance.now()) - away;
// ui: { show(tela), paint(cor, claro) }
export function setupPlay(hooks) { ui = hooks; }
export function freeze(on) { if (on) pausedAt ??= performance.now(); else if (pausedAt != null) { away += performance.now() - pausedAt; pausedAt = null; if (play) play.last = clock(); } }

const keys = new Set(), pointer = { x: null, y: null }, btn = { x: 0, y: 0, hold: false };
let presses = 0, confirm = 0, navX = 0, navY = 0, tap = null, choice = null, held = false, useItem = false;
const clearInput = () => { presses = confirm = navX = navY = 0; tap = choice = null; useItem = false; };

// ---------- começo e fim ----------
export function startRound(round, { id, players, send, practice }) {
  stopPlay(); freeze(false);
  const on = players.filter(p => !p.gone && !p.waiting), slot = on.findIndex(p => p.id === id), who = on[slot] ?? { id, name: '', avatar: mine.look.avatar, skin: mine.look.skin, color: 0 };
  play = { round, id, send, practice, color: who.color, players, game: createGame({ ...round, me: id, slot: Math.max(0, slot), slots: on.length, color: who.color }), status: {}, peers: {}, seen: {}, t0: clock(), goAt: 0, ready: [], phase: 'roleta', acc: 0, sent: false, sentAt: 0, said: '' };
  play.ctx = { round, me: who, players: on.length ? on : [who], peers: play.peers, hud, choices, item, map: $('map'), sfx: fx };
  pointer.x = pointer.y = null; clearInput();
  $('roundNo').textContent = `${round.n}/${round.total}`; $('gameName').textContent = '';
  $('time').firstChild.style.transform = 'scaleX(1)'; $('time').style.visibility = ['batata', 'corrida', 'pegabomba', 'pista'].includes(round.game) ? 'hidden' : '';
  $('map').hidden = round.game !== 'corrida';
  $('stage').classList.add('spin'); ui.show('play'); reel(); drawStrip(); onFrame(frame); music(null);
}
export function stopPlay() {
  play = null; hush(); onFrame(null); overlay(''); hud(''); choices(null); item(null); touchPad(null); $('stage').classList.remove('spin'); $('emotesPlay').hidden = true; $('strip').replaceChildren();
}
function overlay(cls, ...nodes) { const o = $('overlay'); o.className = cls; o.replaceChildren(...nodes); }
function flash(text, cls = '') { const b = h('b.flash' + (cls && '.' + cls), text); $('stage').append(b); setTimeout(() => b.remove(), 900); }

// ---------- roleta ----------
const LAND = 19;
function reel() {
  const { round } = play, race = round.game === 'corrida', pool = race ? TRACKS.map((t, i) => ({ name: t.name, bg: INFO.corrida.bg, sky: INFO.corrida.sky })) : ROULETTE.map(k => INFO[k]), card = g => h('div', { style: { '--bg': g.bg } }, g.name);
  const list = Array.from({ length: LAND + 3 }, (_, i) => i === LAND ? { ...INFO[round.game], name: titleOf(round) } : pool[(i * 7 + round.n * 5 + (round.seed % 11)) % pool.length]);
  play.reel = list; play.belt = h('div.belt', list.map(card)); overlay('reel', h('div.window', play.belt), h('span', round.double ? 'Rodada final: vale o dobro!' : race ? 'E a pista é...' : 'E o minigame é...'));
  if (round.double) voice('final');
}
function spin(t) {
  const k = Math.min(1, t / (TIMES.roulette * 0.86)), at = LAND * (1 - (1 - k) ** 3), i = Math.round(at);
  play.belt.style.transform = `translateY(calc(${-at} * var(--card)))`;
  if (i !== play.step) { play.step = i; sfx('tick', { rate: 0.9 + k * 0.5 }); ui.paint(play.reel[i].bg, play.reel[i].sky); if (i === LAND) play.belt.children[i].className = 'hit'; }
}

// ---------- cada quadro ----------
function frame(_, dt) {
  if (!play || pausedAt != null) return;
  const { round, game } = play, now = clock(), info = INFO[round.game];
  if (!play.goAt) return (now - play.t0) / 1000 < TIMES.roulette ? spin((now - play.t0) / 1000) : tutorial(dt, now);
  const t = (now - play.goAt) / 1000, intro = introOf(round.game);
  if (play.phase !== 'ordem' && play.phase !== 'jogo') {
    play.phase = 'ordem'; play.demo = null; ui.show('play'); ui.paint(info.bg, info.sky); stage.mount($('stage')); play.arena = openArena(stage, play.ctx); stage.swoop = 1; clearInput();
    $('gameName').textContent = titleOf(round); $('stage').classList.remove('spin'); touchPad(round.game); drawStrip();
    overlay('pop', h('b', titleOf(round)), h('span', GUIDE[round.game].goal), round.double && h('em', 'Vale o dobro!')); voice(round.game); music(round.game === 'corrida' ? 'race' : trackFor(round.game));
  }
  const arena = play.arena;
  if (t < intro) {
    const left = intro - t, k = round.game === 'corrida' || left > 1.8 ? 0 : Math.ceil(left / 0.6);
    if (k && k !== play.k) { play.k = k; overlay('count', h('b', k)); sfx('tick', { rate: 1.1, vol: 1.3 }); voice(String(k)); }
    arena.update(game, dt); stage.render(dt); return;
  }
  if (play.phase !== 'jogo') { play.phase = 'jogo'; overlay(''); clearInput(); play.last = now; if (round.game !== 'corrida') { flash('JÁ!', 'go'); sfx('go'); voice('ja'); } }
  // passos fixos: o jogo anda igual em telas de 60 ou 120 Hz
  play.acc += Math.min(0.25, (now - play.last) / 1000); play.last = now;
  if (LIVE.has(round.game)) game.rivals = rivals(round.game, play.ctx.players.filter(p => p.id !== play.id && !p.gone && play.seen[p.id]).map(p => { const s = play.seen[p.id]; return { color: p.color, d: s.d, age: (now - s.at) / 1000, vx: s.vx, vy: s.vy, out: !!play.status[p.id] }; }));
  const input = steer(arena, game);
  while (play?.acc >= 1 / 120) {
    play.acc -= 1 / 120;
    game.update(1 / 120, { ...input, item: useItem, presses, confirm, navX, navY, choice });
    clearInput();
    if (game.event) happen(game.event);
    for (const d of game.out?.splice(0) ?? []) play.send({ type: 'act', n: round.n, d: d.map(v => Math.round(v * 100) / 100) });
    for (const hit of game.hits?.splice(0) ?? []) { play.send({ type: 'hit', n: round.n, ...hit }); arena.hit?.(hit); play.pushed = (play.pushed ?? 0) + 1; ui.pushed?.(); cryOf(hit.to); }
    if (game.passed != null) { play.send(typeof game.passed === 'object' ? { type: 'pass', ...game.passed } : { type: 'pass', seq: game.passed }); game.passed = null; }
  }
  if (!play) return;
  if (game.done && play.sent && SURVIVAL.has(round.game)) { if (game.watch) game.watch(dt); else if (game.t < DURATION[round.game]) game.t += dt; } // quem caiu continua assistindo
  if ($('time').style.visibility !== 'hidden') $('time').firstChild.style.transform = `scaleX(${Math.max(0, 1 - game.t / DURATION[round.game])})`;
  const slow = play.slow > 0 ? .35 : 1; play.slow = Math.max(0, (play.slow ?? 0) - dt); says(dt); arena.update(game, dt * slow); stage.render(dt * slow);
  // mostra meu personagem na tela dos amigos
  if (now - play.sentAt > (LIVE.has(round.game) ? 66 : 95) && round.game !== 'batata') { const d = game.snap(), key = d.join(); if (key !== play.said) { play.said = key; play.sentAt = now; play.send({ type: 'pos', n: round.n, d }); tally(play.id, d); } }
  if (game.done && !play.sent) finish(game.result());
}
function finish(r, last) {
  hush();
  const { round } = play; play.sent = true;
  const ok = last || !r.failed, out = { equilibra: 'plates', desvia: 'hit', bolas: 'hit', pula: 'crash', voa: 'splash', giragira: 'splash', balao: 'pop' }[round.game]; sfx(ok ? 'good' : out ?? 'bad'); if (!ok) buzz(120);
  const alone = play.ctx.players.filter(p => p.id !== play.id && !p.gone && !play.status[p.id]).length === 0;
  overlay('wait', h('span', last ? 'Você é o último de pé!' : SURVIVAL.has(round.game) && r.failed ? `Você aguentou ${Math.max(0, r.score).toFixed(1).replace('.', ',')} s` + (alone ? '' : '. Torça pelos outros!') : (ok ? 'Boa!' : 'Já era!') + (alone ? '' : ' Esperando os outros...')));
  if (last) { voice('uau'); flash('VENCEU!', 'go'); buzz(150); }
  if (!last) play.send({ type: 'result', n: round.n, ...r }); // por último: pode encerrar a rodada na hora
}
const cryOf = (color, vol = 0.45) => { const p = play.ctx.players.find(p => p.color === color); if (p && Math.random() < 0.6) cry(p.avatar, vol); };
// O mesmo acontecimento soa diferente em cada minigame
const SOUND = { lenhador: { thud: 'chop', falsa: 'hit' }, mira: { moeda: 'splat', falsa: 'whoosh' }, balao: { moeda: 'good', hit: 'pop' }, pescaria: { moeda: 'splash', falsa: 'bad' }, acha: { moeda: 'good', falsa: 'no' }, copos: { moeda: 'good', falsa: 'bad' }, torre: { falsa: 'fall' }, memoria: { falsa: 'bad' }, batatinha: { falsa: 'bad' }, entrega: { tap: 'whoosh', moeda: 'good' }, chaocai: { thud: 'thud' } };
function happen(name) { name = SOUND[play.round.game]?.[name] ?? name; sfx(name); if (['punch', 'ouch', 'crash', 'bomba', 'fall'].includes(name)) buzz(name === 'ouch' ? 60 : 30); }
const trackFor = game => ['conta', 'acha', 'bandeiras', 'memoria', 'contas', 'cortrocada', 'letra', 'copos', 'crono', 'torre', 'balao', 'pescaria', 'naoaperta', 'labirinto'].includes(game) ? 'brain' : ['empurra', 'chaocai', 'pegabomba', 'pista', 'morro', 'coroa', 'batata', 'bolas', 'voa', 'esmaga', 'lenhador', 'danca'].includes(game) ? 'action2' : 'action1';

// ---------- mensagens do anfitrião durante a rodada ----------
export function hearPlay(m) {
  if (!play) return; const { game, round } = play, same = m.n === round.n;
  switch (m.type) {
    case 'ready': if (same) { play.ready = m.ids; if (m.left != null) play.until = clock() + m.left * 1000; drawReady(); } return;
    case 'go': if (same) play.goAt = clock(); return;
    case 'pos': {
      if (!same || m.id === play.id) return; const now = clock(), o = play.seen[m.id], dt = o ? (now - o.at) / 1000 : 0, ok = dt > 0.03 && dt < 0.4;
      play.seen[m.id] = { d: m.d, at: now, vx: ok ? (m.d[0] - o.d[0]) / dt : 0, vy: ok ? (m.d[1] - o.d[1]) / dt : 0 }; play.peers[m.id] = m.d; return tally(m.id, m.d);
    }
    case 'act': if (same) game.act?.({ from: m.from, mine: m.id === play.id, k: m.k, d: m.d }); return;
    case 'hit': if (!same) return; if (m.to === play.color) { game.hit?.(m); sfx('ouch'); buzz(60); cryOf(m.to, 0.7); play.arena?.hit?.(m); } else if (m.from !== play.color) play.arena?.hit?.(m); return;
    case 'bomb': if (same) { game.bomb?.(m); sfx(m.holder === play.id ? 'bomba' : 'tick'); if (m.holder === play.id) buzz(80); } return;
    case 'boom': if (same) { game.explode?.(round.game === 'batata' ? m.holder : m.color); sfx('boom'); buzz(200); if (m.holder === play.id && round.game === 'pegabomba') { play.sent = true; overlay('wait', h('span', 'Explodiu! Torça pelos outros.')); } } return;
    case 'hurry': if (same && 'limit' in game) { game.limit = Math.min(game.limit, game.t + m.secs); if (!game.done) { flash(`${m.secs} s!`); sfx('ready'); } } return;
    case 'status':
      play.status[m.id] = m.failed ? 'Fora' : 'Pronto'; if (m.last) spotlight(m.id);
      if (m.last && m.id === play.id && !play.sent) { game.done = true; game.dead = false; finish({ failed: false, score: game.t }, true); } else if (m.failed && m.id !== play.id && SURVIVAL.has(round.game)) sfx('aww', { vol: 0.5 });
      return drawStrip();
    case 'left': case 'joined': play.players = m.players ?? play.players.map(p => p.id === m.id ? { ...p, gone: true } : p); for (const p of play.ctx.players) if (play.players.find(q => q.id === p.id)?.gone) p.gone = true; drawStrip(); if (play.phase === 'tutorial') drawReady(); return;
    case 'emote': { say(m.id, m.emoji); const e = [...$('strip').children].find(x => x.dataset.id === m.id); if (e) { e.querySelector('q')?.remove(); const b = h('q', m.emoji); e.append(b); setTimeout(() => b.remove(), 1800); } return; }
  }
}

// O último de pé: câmera lenta e perto dele
function spotlight(id) { const h = stage && heroesIn(stage.set).find(h => h.p.id === id); if (!h || play.phase !== 'jogo' || stage.chase) return; play.slow = 1; stage.focus = h.root.position.clone(); stage.focus.y += .9; stage.cheer = 1; sfx('cheer'); }
// Reação em cima da cabeça de quem mandou
function say(id, emoji) { const h = stage && play.phase === 'jogo' && heroesIn(stage.set).find(h => h.p.id === id); if (!h) return; const s = bubble(emoji); s.position.y = (h.tag?.position.y ?? 3) + 1.1; s.scale.setScalar(.01); if (h.say) h.root.remove(h.say); h.root.add(s); h.say = s; s.userData.at = stage.t; (play.saying ??= new Set()).add(h); }
function says() { for (const h of play.saying ?? []) { const e = stage.t - h.say.userData.at; h.say.scale.setScalar(Math.min(1, e * 6) * 1.5); if (e > 2) { h.root.remove(h.say); h.say.material.map.dispose(); h.say.material.dispose(); h.say = null; play.saying.delete(h); } } }

// ---------- tutorial ----------
export let touch = matchMedia('(pointer: coarse)').matches;
function tutorial(dt, now) {
  const { round } = play, info = INFO[round.game];
  if (play.phase !== 'tutorial') {
    play.phase = 'tutorial'; overlay(''); ui.show('tutorial'); ui.paint(info.bg, info.sky); stage.mount($('demo'));
    $('tutNo').textContent = `${round.game === 'corrida' ? 'Corrida' : 'Rodada'} ${round.n} de ${round.total}${round.double ? ', vale o dobro!' : ''}`; $('tutName').textContent = titleOf(round); $('tutGoal').textContent = GUIDE[round.game].goal; $('tutTip').textContent = GUIDE[round.game].tip;
    $('tutKeys').replaceChildren(...keysBlock(round.game, touch));
    play.until ??= now + TIMES.tutorial * 1000; play.left = null; play.demo = new Demo(stage, round, { ...play.ctx.me }); drawReady(); music('menu', 0.5);
    if (settings.skip && (mine.seen[round.game] ?? 0) >= 2) play.auto = now + 500;
  }
  if (play.auto && now > play.auto) { play.auto = 0; sendReady(); }
  const left = Math.max(0, Math.ceil((play.until - now) / 1000)); if (left !== play.left) { play.left = left; drawReady(); if (left <= 3 && left > 0) sfx('tick'); }
  play.demo.update(dt);
}
function drawReady() {
  if (play?.phase !== 'tutorial') return;
  const on = play.players.filter(p => !p.gone && !p.waiting && !p.bot), yes = on.filter(p => play.ready.includes(p.id)), done = play.ready.includes(play.id);
  $('ready').disabled = done; $('ready').textContent = done ? 'Esperando os outros...' : 'Pronto!';
  $('readyNote').replaceChildren(...on.map(p => h('span' + (yes.includes(p) ? '.ok' : ''), { style: { '--cor': COLORS[p.color] }, 'aria-label': `${p.name}: ${yes.includes(p) ? 'pronto' : 'esperando'}` }, face(p))), h('b', `${play.left ?? TIMES.tutorial} s`));
}
function sendReady() { if (play?.phase === 'tutorial' && !play.ready.includes(play.id)) { $('ready').disabled = true; sfx('ready'); play.send({ type: 'ready', n: play.round.n }); } }

// ---------- textos por cima da arena ----------
let hudKey = '';
function hud(main, sub = '', color = '#ffffff', pulse = false) {
  if (main && play && play.phase !== 'jogo') return;
  const key = [main, sub, color, pulse].join('|'); if (key === hudKey) return; hudKey = key;
  const e = $('hud'); e.className = pulse ? 'pulse' : ''; e.style.color = color;
  e.replaceChildren(...(main ? [h('b' + (main.length > 9 ? '.long' : ''), main)] : []), ...(sub ? [h('span', sub)] : []));
}
let choiceKey = '';
function choices(g) {
  const on = g && play?.phase === 'jogo', over = on && (g.done || g.stun > 0), key = on ? [g.options, over, g.pick, g.late].join('|') : ''; if (key === choiceKey) return; choiceKey = key;
  $('choices').className = on && typeof g.options[0] === 'string' ? 'names' : '';
  $('choices').replaceChildren(...(on ? g.options.map((n, i) => h('button' + (over && n === g.right ? '.right' : over && i === g.pick ? '.wrong' : ''), { disabled: !!over, onpointerdown: e => { e.preventDefault(); e.stopPropagation(); choice = i; buzz(12); }, onclick: () => { choice = i; } }, n)) : []));
}
let itemKey;
function item(kind) { if (kind === itemKey) return; itemKey = kind; const b = $('item'), i = RACE_ITEMS[kind]; b.hidden = !i; b.className = kind ?? ''; if (i) { b.replaceChildren(h('i', i.icon), i.name); b.setAttribute('aria-label', `Usar ${i.name}`); } }

// Pontos ao vivo de cada um, embaixo da arena
function tally(id, d) {
  const i = { pega: 4, morro: 4, pinta: 4, coroa: 4, esmaga: 0, acha: 0, mira: 1, bandeiras: 0, contas: 0, memoria: 0 }[play.round.game] ?? MORE[play.round.game]?.tally; if (i == null) return;
  const e = [...$('strip').children].find(x => x.dataset.id === String(id)); if (e && d[i] != null) e.querySelector('strong').textContent = d[i];
}
function drawStrip() {
  if (!play) return; const old = new Map([...$('strip').children].map(e => [e.dataset.id, e.querySelector('strong').textContent]));
  $('strip').replaceChildren(...(play.phase === 'roleta' ? [] : play.players.filter(p => !p.waiting).map(p => {
    const st = p.gone ? 'Saiu' : play.status[p.id];
    return h('div' + (st && st !== 'Pronto' ? '.out' : ''), { data: { id: p.id }, style: { '--cor': COLORS[p.color] } }, face(p, st === 'Fora'), h('strong', old.get(String(p.id)) ?? ''), h('small', p.id === play.id ? 'Você' : p.name));
  })));
}

// ---------- botões para celular ----------
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touch) { touch = true; if (play?.goAt) touchPad(play.round.game); } }, true);
function touchPad(game) {
  btn.x = btn.y = 0; btn.hold = false;
  const box = $('pad'), kinds = (touch && TOUCH[game]) || []; box.replaceChildren(); box.className = kinds.map(k => k.toLowerCase()).join(' ') + (kinds.length > 1 && kinds[0] === 'anda' ? ' duo' : ''); $('stage').classList.toggle('pads', kinds.length > 0);
  const add = (text, cls, down, up = () => {}, name = text) => {
    const ids = new Set(), b = h('button.' + cls, { 'aria-label': name, onpointerdown: e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch {} ids.add(e.pointerId); b.classList.add('on'); buzz(12); down(e); }, oncontextmenu: e => e.preventDefault() }, text);
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, e => { if (ids.delete(e.pointerId) && !ids.size) { b.classList.remove('on'); up(); } });
    box.append(b); return b;
  };
  for (const k of kinds) {
    if (k === 'anda') {
      const knob = h('i'), stick = add('', 'stick', e => move(e), () => { btn.x = btn.y = 0; knob.style.transform = ''; }, 'Direcional'); stick.append(knob);
      const move = e => { const r = stick.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R, d = Math.hypot(x, y), s = d > 1 ? 1 / d : 1, q = Math.min(1 / Math.max(d, 0.01), settings.sense / 100 * 1.25); btn.x = d < 0.14 ? 0 : x * q; btn.y = d < 0.14 ? 0 : y * q; knob.style.transform = `translate(${x * s * R * 0.6}px,${y * s * R * 0.6}px)`; };
      stick.addEventListener('pointermove', e => { if (stick.classList.contains('on')) move(e); });
    } else if (k === 'lados' || k === 'volante') {
      const on = { l: 0, r: 0 }, set = () => { btn.x = on.r - on.l; };
      add('◀', 'left', () => { on.l = 1; navX = -1; set(); }, () => { on.l = 0; set(); }, 'Esquerda'); add('▶', 'right', () => { on.r = 1; navX = 1; set(); }, () => { on.r = 0; set(); }, 'Direita');
    } else if (k === 'danca') {
      for (const [t, name, x, y] of [['◀', 'Esquerda', -1, 0], ['▼', 'Baixo', 0, 1], ['▲', 'Cima', 0, -1], ['▶', 'Direita', 1, 0]]) add(t, 'step', () => { navX = x; navY = y; }, () => {}, name);
    } else if (k === 'freio') add('FREIO', 'brake', () => { btn.y = 1; }, () => { btn.y = 0; });
    else add(k, 'act', () => { btn.hold = true; if (play?.phase === 'jogo' && k !== 'CORRER') presses++; }, () => { btn.hold = false; });
  }
  reserve();
}
// Com o celular em pé, a arena sobe para não ficar atrás dos botões.
export function reserve() {
  const box = $('stage'), first = $('pad').querySelector('button'), tall = box.clientHeight > box.clientWidth, on = first && tall && !['corrida', 'pista'].includes(play?.round.game);
  const px = on ? Math.round(Math.min(box.clientHeight * 0.42, first.offsetHeight + 26)) : 0; if (stage) stage.under = px; box.style.setProperty('--under', px + 'px');
}
addEventListener('resize', reserve);

// ---------- controles ----------
function steer(arena, game) {
  const has = (...k) => k.some(x => keys.has(x)), box = $('stage'), { round } = play; let at = null;
  if (pointer.x != null) at = arena.point ? arena.point(pointer.x, pointer.y) : { x: pointer.x / box.clientWidth * 1000, y: 0 };
  if (tap && arena.pick) choice = arena.pick(...tap);
  if (tap && arena.sides) navX = tap[0] < box.clientWidth / 2 ? -1 : 1;
  const wheel = arena.race && held && pointer.x != null ? Math.sign(pointer.x - box.clientWidth / 2) : 0; // na corrida, segurar um lado da tela vira
  return { dx: has('ArrowRight', 'd') - has('ArrowLeft', 'a') || btn.x || wheel, dy: has('ArrowDown', 's') - has('ArrowUp', 'w') || btn.y, hold: btn.hold || has(' ', 'Enter') || (held && ['batatinha', 'balao'].includes(round.game)), x: at?.x ?? null, y: at?.y ?? null };
}
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'a', 'd', 'w', 's', 'Enter'];
const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', e => {
  if (!play || document.querySelector('dialog[open]')) return;
  if (play.phase === 'tutorial') { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); sendReady(); } return; }
  if (['conta', 'bandeiras', 'contas', 'memoria', 'cortrocada', 'letra', 'copos'].includes(play.round.game) && '1234'.includes(e.key)) choice = +e.key - 1;
  if (!GAME_KEYS.includes(keyOf(e)) || (e.target.closest?.('button') && !e.target.closest('#stage'))) return;
  e.preventDefault(); if (e.repeat) return;
  const k = keyOf(e);
  if (k === ' ' || k === 'Enter') { presses++; confirm++; keys.add(k); } else { navX = { ArrowRight: 1, d: 1, ArrowLeft: -1, a: -1 }[k] ?? 0; navY = { ArrowDown: 1, s: 1, ArrowUp: -1, w: -1 }[k] ?? 0; keys.add(k); pointer.x = pointer.y = null; }
});
addEventListener('keyup', e => keys.delete(keyOf(e)));
addEventListener('blur', () => { keys.clear(); held = false; });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { held = false; });
export function setupControls() {
  const box = $('stage'), place = e => { const r = box.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; };
  box.addEventListener('pointerdown', e => { if (e.target.closest('#emotesPlay')) return; e.preventDefault(); held = true; place(e); if (play?.phase === 'jogo') { tap = [pointer.x, pointer.y]; if (e.pointerType !== 'touch' || !PUSHY.has(play.round.game)) presses++; } }); // no toque, empurrar e pular têm botão próprio
  box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) place(e); });
  for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, e => { if (e.pointerType !== 'mouse') pointer.x = pointer.y = null; });
  box.addEventListener('contextmenu', e => e.preventDefault());
  $('item').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); useItem = true; buzz(20); });
  $('ready').onclick = sendReady;
}
