import test from 'node:test'; import assert from 'node:assert/strict';
import { Host } from '../js/host.js';
const make = (t, n = 3, rounds = 10) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const log = [], h = new Host(m => log.push(m));
  for (let i = 0; i < n; i++) h.add({ id: 'p' + i, name: 'P' + i, avatar: 0 });
  h.setRounds(rounds);
  return { h, log, last: k => log.findLast(m => m.type === k), tick: s => { for (let i = 0; i < s * 10; i++) t.mock.timers.tick(100); } };
};
test('sala: limites, bonecos únicos e nomes limpos', t => {
  const { h } = make(t, 8);
  assert.equal(new Set(h.rows().map(p => p.color)).size, 8);
  assert.equal(h.add({ id: 'x', name: 'x', avatar: 1 }), 'full');
  h.setRounds(99); assert.equal(h.rounds, 10); h.setRounds(0); assert.equal(h.rounds, 1);
  h.start(); h.remove('p1'); assert.equal(h.add({ id: 'y' }), 'busy');
});
test('sozinho não começa', t => { const { h } = make(t, 1); h.start(); assert.equal(h.phase, 'lobby'); });
test('partida completa termina mesmo sem nenhuma resposta', t => {
  const { h, log, last, tick } = make(t, 3, 10);
  h.start(); tick(400);
  assert.equal(h.phase, 'end'); assert.equal(log.filter(m => m.type === 'scores').length, 10);
  assert.equal(last('end').rows.length, 3);
});
test('resultados: ignora inválido, repetido e rodada errada', t => {
  const { h, last, tick } = make(t, 2);
  h.start(); while (h.round.game === 'batata' || h.phase !== 'round') tick(1);
  const n = h.round.n, before = h.rows().map(p => p.total);
  h.receive('p0', { type: 'result', n: n + 1, score: 1, failed: false });
  h.receive('p0', { type: 'result', n, score: 'NaN', failed: false }); h.receive('p0', null);
  assert.equal(h.results.size, 0);
  h.receive('p0', { type: 'result', n, score: 5, failed: false }); h.receive('p0', { type: 'result', n, score: 99, failed: false });
  h.receive('p1', { type: 'result', n, score: 9, failed: false }); tick(1);
  const by = id => last('scores').rows.find(r => r.id === id);
  assert.equal(by('p1').gained, 100); assert.equal(by('p0').gained, 70); assert.equal(by('p1').total, before[1] + 100);
});
test('bomba: quem cai passa adiante; só o dono passa; o dono da explosão perde', t => {
  const { h, last, tick } = make(t, 3);
  h.start(); while (h.round.game !== 'batata') tick(1);
  while (!h.bomb) tick(.1);
  const a = h.bomb.holder; h.receive(['p0', 'p1', 'p2'].find(x => x !== a), { type: 'pass', seq: h.bomb.seq }); assert.equal(h.bomb.holder, a);
  h.remove(a); assert.notEqual(h.bomb.holder, a);
  const b = h.bomb.holder; h.receive(b, { type: 'pass', seq: h.bomb.seq }); assert.notEqual(h.bomb.holder, b);
  tick(16); const boom = last('boom').holder; assert.equal(last('scores').rows.find(r => r.id === boom).gained, 0);
});
test('bomba com um só jogador usa o robô', t => {
  const { h, last, tick } = make(t, 2); h.start(); h.remove('p1');
  while (!last('boom')) tick(1); tick(3); assert.ok(last('scores'));
});
test('jogar de novo tira quem saiu e zera pontos', t => {
  const { h, tick } = make(t, 3, 1); h.start(); h.remove('p2'); tick(40); h.toLobby();
  assert.deepEqual(h.rows().map(p => [p.id, p.total]), [['p0', 0], ['p1', 0]]);
});
test('skin inválida vira nenhuma', t => {
  const { h } = make(t, 0); [3, 99, -1, 'x', undefined].forEach((skin, i) => h.add({ id: 's' + i, name: 'a', avatar: 0, skin }));
  assert.deepEqual(h.rows().map(p => p.skin), [3, 0, 0, 0, 0]);
});
test('posição: repassa a certa e ignora lixo', t => {
  const { h, log, tick } = make(t, 2); h.start(); tick(1); const n = h.round.n, pos = () => log.filter(m => m.type === 'pos').length;
  for (const m of [{ n, d: [1, 'x'] }, { n, d: [1, 2, 3, 4, 5] }, { n: n + 1, d: [1] }, { n }]) h.receive('p0', { type: 'pos', ...m });
  assert.equal(pos(), 0); h.receive('p0', { type: 'pos', n, d: [1, 2] }); assert.equal(pos(), 1);
});
test('robôs do treino mostram movimento e terminam', t => {
  const { h, log, tick } = make(t, 1, 10); h.add({ id: 'b', name: 'b', avatar: 9, bot: true }); assert.equal(h.rows()[1].avatar, 0);
  h.start(); tick(300); assert.equal(h.phase, 'end'); assert.ok(log.filter(m => m.type === 'pos' && m.id === 'b').length > 200);
});
