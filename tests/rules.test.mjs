import test from 'node:test'; import assert from 'node:assert/strict';
import { buildMatch, scoreRound, finalRank, makeCode, cleanName, cleanCode, GAMES } from '../js/rules.js';
test('partidas: sem repetição seguida, mesma semente dá o mesmo jogo', () => {
  for (let s = 0; s < 500; s++) {
    const m = buildMatch(s, 10);
    assert.equal(m.length, 10);
    m.forEach((r, i) => i && assert.notEqual(r.game, m[i - 1].game));
    assert.deepEqual(m, buildMatch(s, 10));
    assert.equal(new Set(m.map(r => r.game)).size, 10);
  }
});
test('dificuldade: +6% por rodada, sem eventos aleatórios', () => {
  const m = buildMatch(1, 10);
  assert.equal(m[0].speed, 1); assert.ok(Math.abs(m[1].speed - 1.06) < 1e-9);
  for (let s = 0; s < 200; s++) assert.ok(buildMatch(s, 10).every(r => r.mods.length === 0));
});
test('pontos: 100/70/50/30, falha 0, empates iguais', () => {
  const r = scoreRound([['a', 9], ['b', 9], ['c', 5], ['d', 4], ['e', 99, true]].map(([id, score, failed = false]) => ({ id, score, failed })));
  assert.deepEqual(['a', 'b', 'c', 'd', 'e'].map(k => r.get(k).gained), [100, 100, 50, 30, 0]);
});
test('final: pontos, depois vitórias, depois divide', () => {
  const p = finalRank([{ id: 'a', total: 100, wins: 0 }, { id: 'b', total: 100, wins: 1 }, { id: 'c', total: 100, wins: 1 }]);
  assert.deepEqual(p.map(x => x.place), [1, 1, 3]); assert.equal(p[2].id, 'a');
});
test('código e nome', () => {
  assert.match(makeCode(), /^[B-DF-HJ-NP-TV-XZ]{4}$/);
  assert.equal(cleanCode(' bc-df9 '), 'BCDF');
  assert.equal(cleanName('   '), 'Sem nome'); assert.equal([...cleanName('🎉'.repeat(20))].length, 12);
});
