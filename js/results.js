// Placar entre as rodadas e pódio do fim, com o que você ganhou.
import { $, h, icon, coins, toast, store } from './dom.js';
import { COLORS, HEROES } from './heroes.js';
import { SURVIVAL } from './rules.js';
import { me, stats, save, face } from './me.js';
import { afterRound, afterMatch } from './missions.js';
import { playedRound, playedMatch, playedDare, dareBest, levelOf } from './profile.js';
import { scene, noScene, stage } from './view3d.js';
import { podiumScene } from './scenes.js';
import { sfx, voice, music, cry } from './audio.js';
import { detail, titleOf, recordText } from './texts.js';
import { INFO } from './arenas.js';
import { rain } from './home.js';

let ui = {}, sum = null, today = null; // ui: { show(tela), paint(cor, claro), session() }
export function setupResults(hooks) { ui = hooks; $('share').onclick = share; }
export const newMatch = () => { sum = { coins: 0, records: [] }; today = null; };
const H = 62; // altura de cada linha, para a troca de lugares
function unlocked(missions, quests) {
  for (const m of missions) { toast('Skin nova!', `${m.skin}. ${m.title}`, face({ avatar: me.look.avatar, skin: m.id })); sfx('unlock'); voice('skin'); }
  for (const q of quests) toast('Missão do dia completa!', [q.text, '. Pegue em Recompensas.'].join(''), h('span.coin.huge'));
}
export function drawScores(m, round) {
  const s = ui.session(), mine = m.rows.find(r => r.id === s.me), name = titleOf(round); ui.show('board'); noScene(); sum ??= { coins: 0, records: [] };
  $('boardTitle').textContent = name; $('boardNote').textContent = m.n < m.total ? `Rodada ${m.n} de ${m.total}${m.double ? ', valeu o dobro!' : ''}` : m.double ? 'Última rodada, valeu o dobro!' : 'Última rodada'; $('podium').hidden = $('gains').hidden = $('boardBtns').hidden = true; $('emotesBoard').hidden = !!s.practice;
  const before = [...m.rows].sort((a, b) => b.before - a.before || m.rows.indexOf(a) - m.rows.indexOf(b)), box = $('rows'); box.className = 'moving'; box.style.height = m.rows.length * H + 'px';
  const line = new Map(m.rows.map(r => [r.id, h('li' + (r.id === s.me ? '.me' : '') + (r.gone ? '.gone' : ''), { style: { '--cor': COLORS[r.color], transform: `translateY(${before.indexOf(r) * H}px)` } }, h('b', `${before.indexOf(r) + 1}º`), face(r, r.failed && !r.gone), h('span.who', h('span', r.id === s.me ? 'Você' : r.name, r.spot === 1 && !r.failed && icon('crown')), h('small', detail(r, m.game))), h('span.plus' + (r.gained ? '' : '.zero'), `+${r.gained}`), h('span.total', r.before))]));
  box.replaceChildren(...m.rows.map(r => line.get(r.id))); sfx('whoosh');
  // os pontos sobem e depois as linhas trocam de lugar
  const t0 = performance.now(), here = () => box.contains(line.get(m.rows[0].id)) && box.className === 'moving';
  setTimeout(() => { if (!here()) return; const up = t => { if (!here()) return; const k = Math.min(1, Math.max(0, (t - t0 - 700) / 800)); for (const r of m.rows) line.get(r.id).lastChild.textContent = Math.round(r.before + r.gained * k); if (k < 1) { if (Math.random() < 0.35) sfx('tick', { rate: 1 + k, vol: 0.5 }); requestAnimationFrame(up); } }; requestAnimationFrame(up); }, 650);
  setTimeout(() => { if (!here()) return; m.rows.forEach((r, i) => { const e = line.get(r.id); e.style.transform = `translateY(${i * H}px)`; e.firstChild.textContent = `${r.place}º`; }); if (m.rows.some((r, i) => before[i] !== r)) sfx('whoosh'); if (mine && m.rows[0].id === s.me && before[0] !== mine) sfx('cheer'); }, 1650);
  if (!mine || mine.score == null || mine.waiting) return;
  const skins = afterRound(stats, m.game, mine, m.track === 1), r = playedRound(me, { game: m.game, track: m.track ?? 0, score: mine.score, failed: mine.failed, spot: mine.spot, survival: SURVIVAL.has(m.game), gained: mine.gained });
  if (r.record) { const t = recordText(m.game, mine.score); sum.records.push(name); setTimeout(() => toast('Recorde seu!', `${name} ${t}`, h('span.tick', icon('crown'))), 900); }
  if (round.daily) { const d = playedDare(me, mine, SURVIVAL.has(m.game), round.daily); today = { game: m.game, score: dareBest(me, round.daily) }; if (d.coins) setTimeout(() => { sfx('buy'); toast(`+${d.coins} moedas`, 'Você fez o desafio de hoje!', h('span.coin.huge')); }, 1400); }
  save(); unlocked(skins, r.done);
}
export function drawEnd(m) {
  const s = ui.session(), rows = m.rows, top = rows.filter(r => r.place === 1), won = top.some(r => r.id === s.me), mine = rows.find(r => r.id === s.me); $('rows').className = ''; $('rows').style.height = ''; ui.show('board'); ui.paint('#7a4dff', '#c9b6ff');
  $('boardTitle').textContent = top.length > 1 ? 'Deu empate!' : won ? 'Você venceu!' : `${top[0].name} venceu!`; $('boardNote').textContent = won && top.length === 1 ? 'A turma toda está de queixo caído.' : ''; $('podium').hidden = false; $('boardBtns').hidden = false; $('emotesBoard').hidden = !!s.practice;
  if (today) $('boardNote').textContent = today.score == null ? 'Desafio do dia: ainda não deu. Tente de novo!' : `Desafio do dia. Seu melhor hoje: ${recordText(today.game, today.score)}`;
  $('share').hidden = false; $('share').textContent = today ? 'Desafiar' : 'Mostrar';
  $('again').hidden = !s.hosting; $('again').textContent = s.practice ? 'Jogar de novo' : 'Voltar para a sala'; if (!s.hosting) $('boardNote').textContent = `${rows.find(r => r.id === s.owner)?.name ?? 'O dono'} pode começar outra partida.`;
  $('rows').replaceChildren(...rows.map(r => h('li' + (r.id === s.me ? '.me' : '') + (r.gone ? '.gone' : ''), { style: { '--cor': COLORS[r.color] } }, h('b', `${r.place}º`), face(r), h('span.who', h('span', r.id === s.me ? 'Você' : r.name), h('small', r.gone ? 'Saiu' : r.wins === 1 ? 'Ganhou 1 rodada' : `Ganhou ${r.wins} rodadas`)), h('span.plus'), h('span.total', r.total))));
  scene($('podium'), st => podiumScene(st, rows, s.me)); music('podium'); sfx(won ? 'win' : 'drum'); setTimeout(() => { voice(top.length > 1 ? 'empate' : won ? 'venceu' : 'campeao'); sfx('cheer'); cry(top[0].avatar); }, 700);
  $('gains').hidden = !mine || mine.waiting || !(m.rounds > 0); if (!mine || mine.waiting || !(m.rounds > 0)) return;
  const humans = rows.filter(r => !r.bot).length, skins = afterMatch(stats, { rounds: m.mode === 'corrida' ? 0 : m.rounds, won, humans }), from = levelOf(me.xp), g = playedMatch(me, { place: mine.place, total: mine.total, rounds: m.rounds, humans, practice: !!s.practice }), to = levelOf(me.xp);
  save(); const bar = h('u', { style: { width: from.have / from.need * 100 + '%' } }); $('gains').replaceChildren(h('b', '+', coins(g.coins + g.up.coins)), h('div', h('small', `Nível ${to.level}`), h('i.bar', bar), h('small', `+${g.xp} de experiência`))); requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = to.have / to.need * 100 + '%'; }));
  setTimeout(() => sfx('moeda'), 900); const at = s; setTimeout(() => { if (ui.session() === at) unlocked(skins, g.done); }, 2300); if (g.up.to > g.up.from) setTimeout(() => { sfx('levelup'); voice('nivel'); toast(`Nível ${g.up.to}!`, `Você ganhou ${g.up.coins} moedas.`, h('span.coin.huge')); rain(); }, 1500); sum = null;
}
// Chama os amigos para o desafio do dia
async function challenge() {
  const b = $('share'), url = location.href.split('#')[0] + '#desafio', text = `Desafio do dia do Infinite Pure: ${INFO[today.game].name} ${today.score == null ? 'Não consegui! Você consegue?' : `Eu fiz ${recordText(today.game, today.score)}. Consegue mais?`}`; sfx('tap');
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: 'Infinite Pure', text, url }); await navigator.clipboard.writeText(`${text}\n${url}`); b.textContent = 'Copiado!'; } catch (e) { if (e.name === 'AbortError') return; b.textContent = 'Não deu'; } setTimeout(() => { b.textContent = 'Desafiar'; }, 2200);
}
// Imagem do pódio para mandar no grupo
async function share() {
  if (today) return challenge();
  const b = $('share'), rows = [...$('rows').children].slice(0, 4).map(li => [li.children[0].textContent, li.querySelector('.who span').textContent, li.lastChild.textContent]); sfx('tap');
  try {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1080; c.height = 1080; const g = x.createRadialGradient(540, 420, 0, 540, 420, 900); g.addColorStop(0, '#c9b6ff'); g.addColorStop(1, '#6a3df0'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
    stage.render(0.001, false); const v = stage.canvas, k = Math.min(1080 / v.width, 600 / v.height); x.drawImage(v, 540 - v.width * k / 2, 170, v.width * k, v.height * k);
    const text = (t, px, y, size, fill, align = 'center') => { x.font = `${size}px "Lilita One"`; x.textAlign = align; x.lineJoin = 'round'; x.lineWidth = size * 0.2; x.strokeStyle = '#1c1230'; x.strokeText(t, px, y); x.fillStyle = fill; x.fillText(t, px, y); };
    text('Infinite Pure', 540, 130, 104, '#ffffff'); rows.forEach(([p, n, t], i) => { const y = 850 + i * 62; text(`${p} ${n === 'Você' ? (store.get('ip-nome') || 'Eu') : n}`, 180, y, 48, i ? '#ffffff' : '#ffd21f', 'left'); text(t, 900, y, 48, i ? '#ffffff' : '#ffd21f', 'right'); });
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9)), file = new File([blob], 'infinite-pure.jpg', { type: 'image/jpeg' }), url = location.href.split('#')[0];
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: `Olha o pódio do Infinite Pure! ${url}` }); return; }
    const a = h('a', { href: URL.createObjectURL(blob), download: 'infinite-pure.jpg' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); b.textContent = 'Imagem salva!';
  } catch (e) { if (e.name === 'AbortError') return; b.textContent = 'Não deu'; } setTimeout(() => { b.textContent = 'Mostrar'; }, 2200);
}
