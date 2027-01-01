// Telas fora da partida: início, personagem, loja, recompensas e galeria de minigames.
import { $, h, icon, coins, toast, ask } from './dom.js';
import { me, stats, save, face, look } from './me.js';
import { HEROES } from './heroes.js';
import { MISSIONS, progress, isDone } from './missions.js';
import { ITEMS, KINDS, NONE, find, offers } from './catalog.js';
import { dare, dareBest, DARE_COINS, owns, buy, levelOf, quests, takeQuest, takeDaily, canDaily, nextStreak, DAILY, waiting, today } from './profile.js';
import { GROUPS, BUDDIES, groupOf } from './rules.js';
import { INFO, GUIDE } from './arenas.js';
import { TRACKS } from './track.js';
import { scene, stage, noScene } from './view3d.js';
import { homeScene, showScene } from './scenes.js';
import { Demo } from './demo.js';
import { sfx, voice, cry } from './audio.js';
import { touch } from './play.js';
import { keysBlock, recordText, clock } from './texts.js';

let ui = {}, home3d = null;
// ui: { show(tela), practice(jogo?) }
export function setupHome(hooks) {
  ui = hooks;
  $('prevHero').onclick = () => turn(-1); $('nextHero').onclick = () => turn(1);
  $('levelBtn').onclick = () => openCloset('avatar'); $('coinBtn').onclick = () => openShop();
  for (const b of document.querySelectorAll('.page .back')) b.onclick = () => { sfx('back'); goHome(); };
  $('detailClose').onclick = () => $('detail').close(); $('detail').addEventListener('close', () => { noScene(); if (!$('gallery').hidden) drawGallery(); });
  // arrastar para o lado troca de personagem
  let from = null; $('hero').addEventListener('pointerdown', e => { from = e.clientX; }); addEventListener('pointerup', e => { if (from != null && !$('home').hidden) { const d = e.clientX - from; if (Math.abs(d) > 40) turn(d > 0 ? -1 : 1); else if (Math.abs(d) < 8 && e.target.closest?.('#hero')) cry(me.look.avatar); } from = null; });
}
export function drawTop() {
  const l = levelOf(me.xp); $('levelNo').textContent = l.level; $('levelBar').style.width = l.have / l.need * 100 + '%'; $('levelPic').replaceChildren(face(me.look)); $('levelBtn').setAttribute('aria-label', `Nível ${l.level}: abrir personagem`);
  const b = $('coinNo'), a = +b.dataset.n || 0; b.dataset.n = me.coins; if (!a || a === me.coins) { b.textContent = me.coins.toLocaleString('pt-BR'); return; }
  const t0 = performance.now(), step = t => { const k = Math.min(1, (t - t0) / 600); b.textContent = Math.round(a + (me.coins - a) * k).toLocaleString('pt-BR'); if (k < 1 && +b.dataset.n === me.coins) requestAnimationFrame(step); }; requestAnimationFrame(step); $('coinBtn').classList.remove('bump'); void $('coinBtn').offsetWidth; $('coinBtn').classList.add('bump');
}
const badge = n => n ? h('em.badge', n) : null;
export function goHome() {
  ui.show('home'); const n = waiting(me);
  $('tiles').replaceChildren(...[
    ['crown', 'Personagem', 'pink', () => openCloset('avatar'), 0], ['bag', 'Loja', 'orange', openShop, 0], ['gift', 'Recompensas', 'purple', openRewards, n], ['pad', 'Minigames', 'teal', openGallery, 0],
  ].map(([i, text, color, go, b]) => h('button.tile.' + color, { onclick: () => { sfx('tap'); go(); } }, icon(i), h('span', text), badge(b))));
  const d = dare(), best = dareBest(me); $('dare').replaceChildren(h('b', 'Desafio do dia'), h('small', best == null ? [INFO[d.game].name, ' ', coins(DARE_COINS)] : [INFO[d.game].name, ' ', recordText(d.game, best)])); $('dare').onclick = ui.dare;
  home3d = scene($('hero'), st => homeScene(st, me.look)); who(); drawTop();
}
function who() { const k = HEROES[me.look.avatar]; $('who').replaceChildren(h('b', k.name), k.trait); }
function turn(d) { me.look.avatar = (me.look.avatar + d + BUDDIES) % BUDDIES; save(); home3d?.set(me.look); who(); drawTop(); cry(me.look.avatar); ui.looked?.(); }

// ---------- personagem ----------
const TABS = { avatar: 'Turma', ...KINDS }; let tab = 'avatar', trying = null;
export function openCloset(t = 'avatar') { tab = t; trying = null; ui.show('closet'); drawCloset(); }
function preview(el, kind, id) { const l = { ...me.look, kind }; if (kind !== 'avatar') l[kind] = id; else { l.avatar = id; l.kind = 'skin'; } scene($(el), st => showScene(st, l)); }
function drawCloset() {
  drawTop(); $('closetTabs').replaceChildren(...Object.entries(TABS).map(([k, t]) => h('button', { role: 'tab', 'aria-selected': String(k === tab), onclick: () => { tab = k; trying = null; sfx('tap'); drawCloset(); } }, t)));
  const on = me.look[tab], shown = trying ?? on; preview('closetView', tab, shown);
  const card = (id, name, sub, state, pic, bar) => h('li', h('button.' + state, { 'aria-pressed': String(id === shown), onclick: () => choose(id, state) }, pic, h('b', name), sub && h('span', sub), bar, id === on && h('em', 'Em uso')));
  let list, note = '';
  if (tab === 'avatar') { list = HEROES.map((k, i) => card(i, k.name, null, 'own', face({ avatar: i, skin: me.look.skin }))); note = HEROES[shown].trait; }
  else {
    const mine = id => owns(me, stats, tab, id), pic = id => tab === 'skin' ? face({ avatar: me.look.avatar, skin: id }) : h('i.art.' + tab, { style: { '--n': id } }, ART[tab](id));
    list = [card(0, NONE[tab], null, 'own', pic(0))];
    if (tab === 'skin') for (const m of [...MISSIONS].sort((a, b) => isDone(stats, b) - isDone(stats, a))) { const v = progress(stats, m), ok = v >= m.goal; list.push(card(m.id, m.skin, ok ? null : `${v}/${m.goal}`, ok ? 'own' : 'locked', pic(m.id), !ok && h('i.bar', h('u', { style: { width: v / m.goal * 100 + '%' } })))); }
    for (const i of ITEMS[tab]) { const ok = mine(i.id); list[ok ? 'splice' : 'push'](...(ok ? [1, 0] : []), card(i.id, i.name, ok ? null : coins(i.price), ok ? 'own' : 'sale', pic(i.id))); }
    const m = tab === 'skin' && MISSIONS.find(m => m.id === shown), item = find(tab, shown);
    note = trying == null || mine(shown) ? shown === 0 ? NONE[tab] : m ? `${m.skin}: ${m.title}` : item?.name ?? '' : m ? `Bloqueada. ${m.desc} (${progress(stats, m)}/${m.goal})` : '';
  }
  $('closetNote').replaceChildren(...(note ? [note] : [h('button.big.yellow', { onclick: () => purchase(tab, shown, () => { trying = null; drawCloset(); }) }, `Comprar ${find(tab, shown)?.name ?? ''} por `, coins(offers(today()).find(o => o.kind === tab && o.id === shown)?.price ?? find(tab, shown)?.price ?? 0))]));
  $('closetList').replaceChildren(...list);
}
function choose(id, state) {
  if (state === 'own') { me.look[tab] = id; trying = null; save(); sfx('ready', { vol: 0.6 }); if (tab === 'avatar') cry(id); ui.looked?.(); } else { trying = id; sfx('tap'); }
  const y = $('closetList').scrollTop; drawCloset(); $('closetList').scrollTop = y;
}
const ART = { trail: id => ['–', '★', '♥', '🔥', '○', '♪', '🌈', '✦', '⚡'][id], dance: id => ['–', '👟', '🤖', '🐛', '🌙', '🚁', '🥁', '🤸', '🧘', '🎤', '🎸'][id], kart: id => ['🏎️', '🛁', '🛒', '🏁', '🛸', '🛋️', '🎃', '🚀'][id] };

// ---------- loja ----------
let shopTab = 'skin', looking = null;
export function openShop() { looking = null; ui.show('shop'); drawShop(); }
function drawShop() {
  drawTop(); const day = today(), deals = offers(day), sel = looking ?? { kind: deals[0].kind, id: deals[0].id }, mine = i => owns(me, stats, i.kind, i.id); preview('shopView', sel.kind, sel.id);
  const pic = i => i.kind === 'skin' ? face({ avatar: me.look.avatar, skin: i.id }) : h('i.art.' + i.kind, ART[i.kind](i.id));
  const card = (i, was) => h('li', h('button.' + (mine(i) ? 'own' : me.coins >= i.price ? 'sale' : 'poor'), { 'aria-pressed': String(sel.kind === i.kind && sel.id === i.id), onclick: () => { looking = { kind: i.kind, id: i.id }; sfx('tap'); const y = $('shopBody').scrollTop; drawShop(); $('shopBody').scrollTop = y; } }, pic(i), h('b', i.name), mine(i) ? h('span', 'É sua') : h('span', was && h('s', i.was), coins(i.price)), was && !mine(i) && h('em', '-30%')));
  const deal = deals.find(d => d.kind === sel.kind && d.id === sel.id), item = { ...find(sel.kind, sel.id), kind: sel.kind, ...(deal ?? {}) }, got = mine(item), using = me.look[sel.kind] === sel.id, left = new Date(); left.setHours(24, 0, 0, 0); const mins = Math.ceil((left - Date.now()) / 60000);
  $('shopBody').replaceChildren(
    h('div.buy', h('div', h('b', item.name), h('small', KINDS[sel.kind].slice(0, -1))), got ? h('button.big.green', { disabled: using, onclick: () => { me.look[sel.kind] = sel.id; save(); sfx('ready'); ui.looked?.(); drawShop(); } }, using ? 'Em uso' : 'Usar') : h('button.big.yellow', { onclick: () => purchase(sel.kind, sel.id, drawShop) }, 'Comprar ', coins(item.price))),
    h('h3', 'Ofertas de hoje', h('small', ` acabam em ${Math.floor(mins / 60)} h ${mins % 60} min`)), h('ul.cards', deals.map(i => card(i, true))),
    h('div.tabs', { role: 'tablist' }, Object.entries(KINDS).map(([k, t]) => h('button', { role: 'tab', 'aria-selected': String(k === shopTab), onclick: () => { shopTab = k; sfx('tap'); drawShop(); } }, t))),
    h('ul.cards', ITEMS[shopTab].map(i => card({ ...i, kind: shopTab, ...(deals.find(d => d.kind === shopTab && d.id === i.id) ?? {}) }))),
    h('p.fine', 'Tudo se compra com moedas do jogo. Não existe compra com dinheiro de verdade.'));
}
async function purchase(kind, id, after) {
  const deal = offers(today()).find(o => o.kind === kind && o.id === id), price = deal?.price ?? find(kind, id).price, name = find(kind, id).name, pic = kind === 'skin' ? face({ avatar: me.look.avatar, skin: id }) : h('i.art.' + kind, ART[kind](id));
  if (me.coins < price) { sfx('no'); const go = await ask({ title: 'Faltam moedas', text: ['Você precisa de mais ', coins(price - me.coins), '. Jogue partidas e complete as missões do dia para ganhar.'], yes: 'Ver missões', no: 'Voltar', pic }); if (go) openRewards(); return; }
  if (!await ask({ title: `Comprar ${name}?`, text: ['Custa ', coins(price), '. Você fica com ', coins(me.coins - price), '.'], yes: 'Comprar', no: 'Voltar', pic })) return;
  if (buy(me, stats, kind, id) !== 'ok') return sfx('no');
  me.look[kind] = id; save(); sfx('buy'); setTimeout(() => sfx('unlock'), 350); if (kind === 'skin') voice('skin'); ui.looked?.(); toast(`${name} é sua!`, 'Já está em uso.', kind === 'skin' ? face(me.look) : h('i.art.' + kind, ART[kind](id))); after?.(); rain();
}
export function rain() { for (let i = 0; i < 3; i++) setTimeout(() => stage?.burst((Math.random() - .5) * 2, 2.6, .6, ['#ffd21f', '#ff3d8b', '#38b6ff', '#2fe04f', '#ffffff'], 26, 5), i * 160); }

// ---------- recompensas ----------
export function openRewards() { ui.show('rewards'); noScene(); drawRewards(); }
function drawRewards() {
  drawTop(); const l = levelOf(me.xp), can = canDaily(me), n = can ? nextStreak(me) : me.daily.streak, list = quests(me);
  const got = (c, text) => { save(); sfx('buy'); voice('premio'); toast(`+${c} moedas`, text, h('span.coin.huge')); drawRewards(); };
  $('rewardsBody').replaceChildren(
    h('section.level', h('div', h('b', `Nível ${l.level}`), h('small', `${l.have} de ${l.need} de experiência`)), h('i.bar', h('u', { style: { width: l.have / l.need * 100 + '%' } })), h('small', `No nível ${l.level + 1} você ganha `, coins(50 + (l.level + 1) * 10))),
    h('h3', 'Prêmio do dia'),
    h('ol.days', DAILY.map((c, i) => h('li' + (i + 1 < n || (!can && i + 1 === n) ? '.got' : i + 1 === n ? '.now' : ''), h('small', `Dia ${i + 1}`), i + 1 < n || (!can && i + 1 === n) ? icon('check') : h('span.coin' + (i === 6 ? '.huge' : '')), h('b', c)))),
    can ? h('button.big.green', { onclick: () => { const c = takeDaily(me); if (c) got(c, `Dia ${me.daily.streak} seguido. Volte amanhã!`); } }, `Pegar ${DAILY[n - 1]} moedas`) : h('p', 'Prêmio de hoje já foi. Volte amanhã para continuar a sequência!'),
    h('h3', 'Missões de hoje'),
    h('ul.list', list.map(q => h('li' + (q.paid ? '.paid' : q.done ? '.done' : ''), h('div', h('b', q.text), h('i.bar', h('u', { style: { width: q.have / q.goal * 100 + '%' } })), h('small', `${q.have}/${q.goal}`)), q.paid ? h('span', icon('check'), 'Pego') : h('button.mini' + (q.done ? '.green' : ''), { disabled: !q.done, onclick: () => { const c = takeQuest(me, q.id); if (c) got(c, q.text); } }, coins(q.coins))))),
    h('h3', 'Seus números'), h('div.facts', [[me.matches, 'partidas'], [me.wins, 'vitórias'], [me.pushes, 'empurrões'], [Object.keys(me.records).length, 'recordes']].map(([n, t]) => h('div', h('b', n.toLocaleString('pt-BR')), h('small', t)))),
    h('h3', 'Missões de skins', h('small', ` ${MISSIONS.filter(m => isDone(stats, m)).length} de ${MISSIONS.length}`)),
    h('ul.list', [...MISSIONS].sort((a, b) => order(a) - order(b)).map(m => { const v = progress(stats, m), ok = v >= m.goal; return h('li' + (ok ? '.paid' : ''), face({ avatar: me.look.avatar, skin: m.id }), h('div', h('b', `${m.skin}: ${m.title}`), h('small', m.desc), !ok && h('i.bar', h('u', { style: { width: v / m.goal * 100 + '%' } }))), ok ? h('span', icon('check'), 'Sua') : h('small', `${v}/${m.goal}`)); })));
}
const order = m => isDone(stats, m) ? 2 : 1 - progress(stats, m) / m.goal;

// ---------- minigames ----------
export function openGallery() { ui.show('gallery'); noScene(); drawGallery(); }
function drawGallery() {
  const card = (g, name = INFO[g].name, key = g, track) => h('button', { style: { '--bg': INFO[g].bg, '--sky': INFO[g].sky }, onclick: () => { sfx('tap'); openDetail(g, track); } }, h('b', name), me.records[key] != null && h('small', icon('crown'), recordText(g, me.records[key])), !me.seen[g] && h('em', 'Novo'));
  $('galleryBody').replaceChildren(
    ...Object.entries(GROUPS).flatMap(([, g]) => [h('h3', g.name), h('div.games', g.games.map(k => card(k)))]),
    h('h3', 'Corrida'), h('div.games', TRACKS.map((t, i) => card('corrida', t.name, 'pista' + i, i))));
}
function openDetail(game, track = 0) {
  const g = GUIDE[game], key = game === 'corrida' ? 'pista' + track : game, best = me.records[key];
  $('detailTitle').textContent = game === 'corrida' ? TRACKS[track].name : INFO[game].name; $('detailGoal').textContent = g.goal; $('detailTip').textContent = g.tip; $('detailKeys').replaceChildren(...keysBlock(game, touch).slice(0, 1));
  $('detailBest').replaceChildren(...(best == null ? ['Você ainda não tem recorde aqui.'] : [icon('crown'), 'Seu recorde: ', h('b', recordText(game, best))])); $('detailPlay').onclick = () => { $('detail').close(); ui.practice({ game, track }); };
  $('detailView').style.setProperty('--bg', INFO[game].bg); $('detailView').style.setProperty('--sky', INFO[game].sky); $('detail').showModal(); $('detail').scrollTop = 0;
  scene($('detailView'), st => { const d = new Demo(st, { n: 1, total: 1, game, track, seed: 1, speed: 1, mods: [] }, { ...look(), id: 'eu' }); const f = dt => d.update(dt); f.self = true; return f; });
}
