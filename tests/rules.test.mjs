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
test('pontos: um valor para cada lugar, quem falha fica com a metade, empate igual e final em dobro', () => {
  const list = l => l.map(([id, score, failed = false, idle]) => ({ id, score, failed, idle })), got = (l, o) => { const r = scoreRound(list(l), o); return Object.fromEntries(l.map(([id]) => [id, r.get(id).gained])); };
  assert.deepEqual(got([['a', 9], ['b', 9], ['c', 5], ['d', 4]]), { a: 100, b: 100, c: 50, d: 35 });
  assert.deepEqual(got([['a', 9], ['b', 9], ['c', 5], ['d', 4]], { double: true }), { a: 200, b: 200, c: 100, d: 70 });
  const r = got([['a', 9], ['b', 5], ['e', 3, true], ['f', 0, true], ['g', 0, true, true]]); assert.equal(r.a, 100); assert.ok(r.e > 0 && r.e < 50, 'falhou, mas tentou'); assert.equal(r.f, 0); assert.equal(r.g, 0);
  assert.deepEqual(got([['a', 20], ['b', 12, true], ['c', 30, true]], { survival: true }), { c: 100, a: 70, b: 50 }); // na sobrevivência vale quem aguentou mais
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
