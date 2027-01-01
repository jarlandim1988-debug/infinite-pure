import test from 'node:test'; import assert from 'node:assert/strict';
import { Host } from '../js/host.js'; import { attempt, autopilot } from '../js/bots.js'; import { createGame, rivals } from '../js/games.js'; import { buildMatch, rng, GAMES, SURVIVAL, LIVE, TIMES, introOf, EMOTES } from '../js/rules.js';
const make = (t, n = 3, { rounds = 10, pool, seed = 1 } = {}) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const log = [], mail = [], h = new Host(m => log.push(m), { rand: rng(seed), owner: 'p0', sendTo: (id, m) => mail.push([id, m]) });
  for (let i = 0; i < n; i++) h.add({ id: 'p' + i, name: 'P' + i, avatar: 0 });
  h.setRounds(rounds); if (pool) h.setPool(pool);
  const tick = s => { for (let i = 0; i < s * 20; i++) t.mock.timers.tick(50); };
  const until = (ok, max = 400) => { let s = 0; while (!ok()) { tick(0.1); if ((s += 0.1) > max) assert.fail('demorou demais'); } };
  const play = () => { for (const p of h.humans) h.receive(p.id, { type: 'ready', n: h.round.n }); until(() => h.phase === 'round'); tick(introOf(h.round.game) + 0.1); };
  return { h, log, mail, tick, until, play, last: k => log.findLast(m => m.type === k), all: k => log.filter(m => m.type === k), by: id => log.findLast(m => m.type === 'scores').rows.find(r => r.id === id) };
};
test('sala: limites, cores únicas, nomes limpos e aparência inválida vira a padrão', t => {
  const { h } = make(t, 8);
  assert.equal(new Set(h.rows().map(p => p.color)).size, 8); assert.equal(h.add({ id: 'x', name: 'x' }), 'full');
  h.setRounds(99); assert.equal(h.rounds, 10); h.setRounds(0); assert.equal(h.rounds, 1);
  h.setMode('corrida'); assert.equal(h.rounds, 3); h.setMode('constructor'); assert.equal(h.mode, 'corrida'); h.setMode('misto'); assert.equal(h.mode, 'misto');
  h.setPool(['pula', 'nada']); assert.deepEqual(h.pool, ['pula']); h.setPool([]); assert.equal(h.pool.length, GAMES.length);
  h.remove('p7'); h.add({ id: 'z', name: '  ', avatar: 99, skin: -3, trail: 'x', dance: 4, kart: 1.5, level: 'oi' }); const z = h.rows().at(-1); assert.deepEqual([z.name, z.avatar, z.skin, z.trail, z.dance, z.kart, z.level], ['Sem nome', 0, 0, 0, 4, 0, 1]);
});
test('robôs: o anfitrião escolhe quantos, e dão lugar para gente', t => {
  const { h } = make(t, 2); h.setBots(99); assert.equal(h.players.size, 8); assert.equal(new Set(h.rows().map(p => p.avatar)).size >= 6, true);
  assert.equal(h.add({ id: 'novo', name: 'Novo' }), null); assert.equal(h.players.size, 8); assert.equal(h.rows().filter(p => p.bot).length, 5);
  h.setBots(1); assert.equal(h.players.size, 4); h.setBots(0); assert.equal(h.players.size, 3);
});
test('pronto na sala, troca de roupa e reações', t => {
  const { h, last, all, tick } = make(t, 3); assert.deepEqual(h.rows().map(p => p.ready), [true, false, false]);
  h.receive('p1', { type: 'pronto', on: true }); assert.equal(last('lobby').players[1].ready, true); h.receive('p0', { type: 'pronto', on: false }); assert.equal(h.rows()[0].ready, true);
  h.receive('p1', { type: 'look', avatar: 3, skin: 40, dance: 2 }); assert.deepEqual([h.rows()[1].avatar, h.rows()[1].skin, h.rows()[1].dance, h.rows()[1].kart], [3, 40, 2, 0]);
  h.receive('p1', { type: 'emote', e: 2 }); h.receive('p1', { type: 'emote', e: 2 }); h.receive('p2', { type: 'emote', e: EMOTES.length }); assert.equal(all('emote').length, 1); tick(1); h.receive('p1', { type: 'emote', e: 0 }); assert.equal(all('emote').length, 2);
});
test('sozinho não começa', t => { const { h } = make(t, 1); h.start(); assert.equal(h.phase, 'lobby'); });
test('partida completa termina mesmo sem nenhuma resposta, e quem não joga fica com 0', t => {
  const { h, last, all, until } = make(t, 3); h.start(); until(() => h.phase === 'end', 900);
  assert.equal(all('scores').length, 10); assert.equal(last('end').rows.length, 3); assert.ok(all('scores').filter(m => m.game !== 'batata' && m.game !== 'pegabomba').every(m => m.rows.every(r => r.gained === 0)));
});
test('todos os minigames terminam com robôs, inclusive ao vivo, e alguém pontua', t => {
  const { h, all, until } = make(t, 1, { rounds: 10 }); h.setBots(3);
  for (let k = 0; k < GAMES.length; k += 10) { h.setPool(GAMES.slice(k, k + 10)); h.setRounds(Math.min(10, GAMES.length - k)); h.start(); until(() => h.phase === 'end', 900); h.toLobby(); }
  const s = all('scores'); assert.equal(new Set(s.map(m => m.game)).size, GAMES.length);
  for (const m of s) assert.ok(m.rows.some(r => r.bot && r.gained > 0), m.game + ' ' + JSON.stringify(m.rows.map(r => [r.id, r.score, r.failed, r.gained])));
});
test('resultados: ignora inválido, repetido e rodada errada', t => {
  const { h, tick, play, by } = make(t, 3, { pool: ['esmaga'] }); h.start(); play(); const n = h.round.n;
  h.receive('p0', { type: 'result', n: n + 1, score: 1, failed: false }); h.receive('p0', { type: 'result', n, score: 'NaN', failed: false }); h.receive('p0', null); assert.equal(h.results.size, 0);
  h.receive('p0', { type: 'result', n, score: 15, failed: false }); h.receive('p0', { type: 'result', n, score: 99, failed: false }); h.receive('p1', { type: 'result', n, score: 19, failed: false }); h.receive('p2', { type: 'result', n, score: 4, failed: true }); tick(1.5);
  assert.deepEqual(['p0', 'p1', 'p2'].map(i => by(i).gained), [70, 100, 25]);
});
test('sobrevivência: vale quem durou mais, e sobrar um encerra na hora', t => {
  const { h, tick, play, by, last } = make(t, 4, { pool: ['pula'] }); h.start(); play(); const n = h.round.n, out = (id, score) => h.receive(id, { type: 'result', n, score, failed: true });
  out('p2', 3); tick(1); out('p0', 5); assert.equal(h.phase, 'round'); tick(1); out('p3', 7); assert.equal(last('status').id, 'p1'); assert.equal(last('status').last, true); tick(2.5); assert.equal(h.phase, 'scores');
  assert.deepEqual(['p1', 'p3', 'p0', 'p2'].map(i => by(i).gained), [100, 70, 50, 35]); assert.equal(by('p1').failed, false); assert.equal(by('p1').wins, 1);
});
test('última rodada vale o dobro', t => {
  const { h, tick, play, by, last, until } = make(t, 2, { pool: ['esmaga'], rounds: 3 }); h.start();
  for (let k = 1; k <= 3; k++) { until(() => h.phase === 'tutorial' && h.round.n === k); play(); h.receive('p0', { type: 'result', n: k, score: 20, failed: false }); h.receive('p1', { type: 'result', n: k, score: 10, failed: true }); tick(1.5); }
  assert.equal(last('scores').double, true); assert.equal(by('p0').gained, 200); assert.equal(by('p0').total, 400);
});
test('batata: quem cai passa adiante; só o dono passa; o dono da explosão fica com 0', t => {
  const { h, last, until, play, by } = make(t, 3, { pool: ['batata'] }); h.start(); play(); until(() => h.bomb);
  const a = h.bomb.holder; h.receive(['p0', 'p1', 'p2'].find(x => x !== a), { type: 'pass', seq: h.bomb.seq }); assert.equal(h.bomb.holder, a);
  h.remove(a); assert.notEqual(h.bomb.holder, a); const b = h.bomb.holder; h.receive(b, { type: 'pass', seq: h.bomb.seq }); assert.notEqual(h.bomb.holder, b);
  until(() => h.phase === 'scores'); assert.equal(by(last('boom').holder).gained, 0);
});
test('Pega-bomba!: passa só encostando em quem está vivo, quem explode sai, o último vence', t => {
  const { h, last, all, until, play, tick, by } = make(t, 3, { pool: ['pegabomba'] }); h.start(); play(); until(() => h.bomb); tick(0.5);
  const a = h.bomb.holder, others = ['p0', 'p1', 'p2'].filter(x => x !== a), color = id => h.players.get(id).color;
  h.receive(others[0], { type: 'pass', seq: h.bomb.seq, to: color(others[1]) }); assert.equal(h.bomb.holder, a); h.receive(a, { type: 'pass', seq: h.bomb.seq, to: color(a) }); assert.equal(h.bomb.holder, a);
  h.receive(a, { type: 'pass', seq: h.bomb.seq, to: color(others[0]) }); assert.equal(h.bomb.holder, others[0]);
  until(() => all('boom').length === 1); const out = last('boom').holder; assert.ok(h.results.get(out).failed); until(() => h.bomb); assert.notEqual(h.bomb.holder, out); h.remove(h.bomb.holder);
  until(() => h.phase === 'scores'); assert.equal(h.rows().filter(p => by(p.id).spot === 1).length, 1);
});
test('jogar de novo tira quem saiu e zera pontos', t => {
  const { h, until } = make(t, 3, { rounds: 1 }); h.start(); h.remove('p2'); until(() => h.phase === 'end'); h.toLobby();
  assert.deepEqual(h.rows().map(p => [p.id, p.total]), [['p0', 0], ['p1', 0]]);
});
test('posição, ações e empurrões: repassa o certo e ignora lixo', t => {
  const { h, all, last, play, tick } = make(t, 3, { pool: ['empurra'] }); h.start(); play(); const n = h.round.n;
  for (const m of [{ n, d: [1, 'x'] }, { n, d: [1, 2, 3, 4, 5, 6, 7] }, { n: n + 1, d: [1] }, { n }, { n, d: [] }]) h.receive('p0', { type: 'pos', ...m });
  assert.equal(all('pos').length, 0); h.receive('p0', { type: 'pos', n, d: [1, 2, 0, 0, 0] }); assert.equal(all('pos').length, 1);
  h.receive('p0', { type: 'act', n, d: [1, 5] }); assert.deepEqual([last('act').from, last('act').k], [0, 1]); h.receive('p0', { type: 'act', n, d: [1, Infinity] }); assert.equal(all('act').length, 1);
  h.receive('p0', { type: 'hit', n, to: 1, d: [900, 0] }); h.receive('p0', { type: 'hit', n, to: 1, d: [900, 0] }); h.receive('p0', { type: 'hit', n, to: 0, d: [900, 0] }); h.receive('p0', { type: 'hit', n, to: 2, d: [90000, 0] }); h.receive('p0', { type: 'hit', n, to: 7, d: [1, 0] }); assert.equal(all('hit').length, 1); tick(0.3); h.receive('p0', { type: 'hit', n, to: 1, d: [900, 0] }); assert.equal(all('hit').length, 2);
});
test('robôs ao vivo: andam, empurram gente parada e reagem a empurrão', t => {
  const { h, all, play, tick } = make(t, 1, { pool: ['empurra'] }); h.setBots(3); h.start(); play(); const n = h.round.n; h.receive('p0', { type: 'pos', n, d: [500, 380, 0, 0, 0] });
  for (let k = 0; k < 14 && !all('hit').some(m => m.to === 0); k++) tick(1); assert.ok(all('pos').filter(m => m.id.startsWith('bot')).length > 30); assert.ok(all('hit').some(m => m.to === 0), 'ninguém empurrou');
  const b = [...h.live.values()].find(b => !b.g.done && !b.g.drop), x = b.g.p.kx; h.receive('p0', { type: 'hit', n, to: b.p.color, d: [1200, 0] }); assert.equal(b.g.p.kx, 1200, x);
});
test('tutorial: todos prontos começa; metade pronta apressa; senão o tempo acaba', t => {
  const { h, last, tick, until } = make(t, 4); h.start(); assert.equal(h.phase, 'tutorial'); const n = h.round.n;
  h.receive('p0', { type: 'ready', n }); h.receive('p0', { type: 'ready', n }); h.receive('p1', { type: 'ready', n: n + 1 }); tick(2); assert.deepEqual(last('ready').ids, ['p0']); assert.equal(h.phase, 'tutorial');
  h.receive('p1', { type: 'ready', n }); assert.ok(last('ready').left <= TIMES.rush); tick(TIMES.rush - 1); assert.equal(h.phase, 'tutorial'); tick(1.2); assert.equal(h.phase, 'round');
  until(() => h.phase === 'tutorial'); const m = h.round.n; for (const p of ['p0', 'p1', 'p2']) h.receive(p, { type: 'ready', n: m }); h.remove('p3'); tick(0.7); assert.equal(h.phase, 'round');
});
test('corrida: aviso quando o primeiro chega, quem não termina pontua pelo caminho', t => {
  const { h, all, last, tick, play, by } = make(t, 3); h.setMode('corrida'); h.start(); play(); tick(5);
  h.receive('p1', { type: 'pos', n: 1, d: [0, 0, 0, 1800, 0] }); h.receive('p0', { type: 'result', n: 1, score: 940, failed: false }); assert.equal(all('hurry').length, 1); assert.equal(last('hurry').secs, 20); tick(22);
  assert.deepEqual(['p0', 'p1', 'p2'].map(i => by(i).gained), [100, 70, 0]);
});
test('quem chega no meio espera a próxima rodada; quem cai pode voltar com os pontos', t => {
  const { h, last, mail, tick, play, until, by } = make(t, 2, { pool: ['esmaga'], rounds: 4 }); h.start(); play();
  assert.equal(h.add({ id: 'tarde', name: 'Tarde' }), null); assert.equal(mail.at(-1)[1].type, 'wait'); assert.equal(h.active.length, 2); h.receive('tarde', { type: 'result', n: 1, score: 50, failed: false }); assert.equal(h.results.size, 0);
  h.receive('p1', { type: 'result', n: 1, score: 30, failed: false }); h.receive('p0', { type: 'result', n: 1, score: 20, failed: false }); tick(1.5); assert.equal(by('p1').total, 100); assert.equal(by('tarde').gained, 0);
  until(() => h.phase === 'tutorial'); assert.equal(h.active.length, 3); h.remove('p1'); assert.equal(h.active.length, 2); assert.equal(h.back('p1'), true); assert.equal(h.back('ninguem'), false); assert.equal(last('joined').players.find(p => p.id === 'p1').gone, false);
  play(); h.receive('p0', { type: 'result', n: 2, score: 1, failed: false }); h.receive('tarde', { type: 'result', n: 2, score: 2, failed: false }); tick(1.5); until(() => h.phase === 'tutorial'); assert.equal(h.active.length, 3); assert.equal(h.players.get('p1').total, 100);
});
test('troca de dono: outro aparelho assume da rodada em que parou', t => {
  const { h, last, until } = make(t, 3, { rounds: 5 }); h.start(); until(() => h.phase === 'scores'); const rows = last('scores').rows;
  const log = [], k = new Host(m => log.push(m), { rand: rng(5) }); k.takeOver({ players: rows, mode: 'minigames', rounds: 5, n: 2, me: 'p1' }); assert.deepEqual(k.active.map(p => p.id), ['p1']);
  assert.equal(k.back('p2'), true); k.next(); assert.equal(log.findLast(m => m.type === 'round').n, 2); assert.deepEqual(k.active.map(p => p.id).sort(), ['p1', 'p2']); until(() => k.phase === 'end', 900); assert.equal(log.filter(m => m.type === 'scores').length, 4);
});
test('treinar um minigame só', t => { const { h, all, until } = make(t, 1); h.setBots(3); h.startOnly({ game: 'torre' }); assert.equal(h.round.game, 'torre'); until(() => h.phase === 'end'); assert.equal(all('scores').length, 1); });

test('só sobraram robôs: o resto se resolve na hora, com lugares de verdade e sem bagunçar o relógio', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] }); const log = []; const h = new Host(m => log.push(m), { rand: rng(4) }); h.add({ id: 'eu', name: 'Ana' }); h.setBots(3);
  for (const game of ['pegabomba', 'empurra', 'chaocai', 'desvia']) {
    log.length = 0; h.startOnly({ game, track: 0 }); t.mock.timers.tick(1800); h.receive('eu', { type: 'ready', n: 1 }); t.mock.timers.tick(4000);
    if (game === 'pegabomba') { for (let i = 0; i < 200 && !log.some(m => m.type === 'boom' && m.holder === 'eu'); i++) { const b = log.findLast(m => m.type === 'bomb'); if (b && b.holder !== 'eu' && h.bomb) h.passTag(h.players.get('eu')); t.mock.timers.tick(150); } } else h.receive('eu', { type: 'result', n: 1, score: 1, failed: true });
    const before = log.length; t.mock.timers.tick(2700); const s = log.find(m => m.type === 'scores'); assert.ok(s, game + ' terminou logo'); assert.equal(s.rows.filter(r => r.spot === 1).length, 1, game + ' tem um vencedor só: ' + s.rows.map(r => r.spot + ':' + r.score?.toFixed(1)).join(' ')); assert.equal(s.rows.find(r => r.id === 'eu').spot, 4);
    assert.ok(log.slice(before).filter(m => m.type === 'pos').length < 400, 'a parte rápida não é transmitida'); t.mock.timers.tick(4100); assert.ok(log.some(m => m.type === 'end'), 'o placar durou o tempo normal');
  }
});

test('corrida: robôs correm ao vivo, usam itens e recebem os atos das pessoas', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] }); const log = [], h = new Host(m => log.push(m), { rand: rng(3) }); h.add({ id: 'eu', name: 'Eu', avatar: 0 }); h.setBots(3); const bot = [...h.players.values()].find(p => p.bot).id;
  h.startOnly({ game: 'corrida', track: 0 }); t.mock.timers.tick(1800); h.receive('eu', { type: 'ready', n: 1 }); const tick = s => { for (let i = 0; i < s * 20; i++) t.mock.timers.tick(50); }; tick(13); assert.equal(h.phase, 'round');
  const pos = log.filter(m => m.type === 'pos' && m.id === bot), acts = () => log.filter(m => m.type === 'act'); assert.ok(pos.length > 60); assert.ok(pos.at(-1).d[3] > 100, 'andou'); assert.equal(pos.at(-1).d.length, 6);
  h.receive('eu', { type: 'pos', n: 1, d: [0, 0, 0, -12, 0, 0] }); tick(.1); const before = acts().length; h.receive('eu', { type: 'act', n: 1, d: [4] }); h.receive('eu', { type: 'act', n: 1, d: [1, 2, 3, 4, 5, 6] }); h.receive('eu', { type: 'act', n: 1, d: [] }); assert.equal(acts().length, before + 1); tick(.2); assert.ok([...h.live.values()].some(b => b.g.tiny > 0), 'o raio pegou os robôs da frente');
  tick(125); assert.equal(h.phase, 'end'); assert.ok(acts().length > 8); assert.deepEqual(acts().map(a => a.k), acts().map((_, i) => i + 1)); assert.ok(log.findLast(m => m.type === 'scores').rows.some(r => r.score > 500));
});

test('robôs: os difíceis vencem os fáceis na maioria das vezes', () => {
  const wins = {}; for (const game of ['esmaga', 'mira', 'pula', 'contas']) { let k = 0; for (let seed = 0; seed < 30; seed++) { const round = { game, seed, speed: 1, mods: [] }, a = attempt(round, rng(seed + 1), 2).result, b = attempt(round, rng(seed + 501), 0).result; k += a.failed !== b.failed ? !a.failed : a.score > b.score; } wins[game] = k; } console.log(JSON.stringify(wins)); for (const k of Object.values(wins)) assert.ok(k >= 20);
  for (const game of ['empurra', 'desvia']) { let hard = 0; for (let seed = 0; seed < 14; seed++) { const P = [0, 1, 2, 3].map(slot => { const round = { game, seed, speed: 1, mods: [], slot, slots: 4, color: slot }; return { g: createGame(round), d: autopilot(round, rng(seed * 9 + slot), slot % 2 ? 2 : 0) }; }), seen = {}; for (let t = 0; t < 40 && P.filter(x => !x.g.done).length > 1; t += 1 / 60) for (const x of P) { if (x.g.done) continue; x.g.rivals = rivals(game, P.filter(o => o !== x && seen[o.g.color ?? P.indexOf(o)]).map(o => ({ color: P.indexOf(o), d: seen[P.indexOf(o)], out: o.g.done }))); x.g.update(1 / 60, x.d(x.g)); for (const h of x.g.hits?.splice(0) ?? []) P[h.to].g.hit({ from: P.indexOf(x), d: h.d }); seen[P.indexOf(x)] = x.g.snap(); } const time = k => P.filter((_, i) => i % 2 === k).reduce((n, x) => n + x.g.t, 0); hard += time(1) >= time(0); } console.log(game, 'difíceis duraram mais em', hard, 'de 14'); assert.ok(hard >= 7, game + ' ' + hard); }
});
