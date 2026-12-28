import test from 'node:test'; import assert from 'node:assert/strict';
import { MISSIONS, loadStats, afterRound, afterMatch, hasSkin, progress } from '../js/missions.js';
import { SKINS } from '../js/rules.js';
const ids = l => l.map(m => m.id);
test('cada missão libera uma skin', () => assert.deepEqual(ids(MISSIONS).sort((a, b) => a - b), Array.from({ length: SKINS }, (_, i) => i + 1)));
test('dados salvos estragados viram zero', () => {
  for (const t of [null, '', 'x', 'null', '[]', '{"moedas":"9","partidas":-4}']) { const s = loadStats(t); assert.equal(s.moedas, 0); assert.equal(s.partidas, 0); }
  assert.equal(loadStats('{"moedas":12}').moedas, 12);
});
test('acumula, avisa uma vez só e falha não conta', () => {
  const s = loadStats();
  afterRound(s, 'pega', { score: 30, failed: false }); assert.deepEqual(ids(afterRound(s, 'pega', { score: 25, failed: false })), [4]);
  assert.deepEqual(afterRound(s, 'pega', { score: 9, failed: false }), []); assert.equal(progress(s, MISSIONS[3]), 50);
  assert.deepEqual(afterRound(s, 'naoaperta', { score: 0, failed: true }), []);
  assert.deepEqual(afterRound(s, 'naoaperta', { score: -351, failed: false }), []); assert.deepEqual(ids(afterRound(s, 'naoaperta', { score: -350, failed: false })), [6]);
  afterRound(s, 'esmaga', { score: 39, failed: false }); assert.equal(hasSkin(s, 5), false);
});
test('dá para completar tudo e a Lenda vem por último', () => {
  const s = loadStats(); let got = [];
  got.push(...afterMatch(s, { rounds: 10, won: true, humans: 3 })); assert.deepEqual(ids(got), [1, 2, 10]);
  for (let i = 0; i < 5; i++) for (const [g, score] of [['desvia', 12], ['batata', 1], ['pega', 20], ['naoaperta', -300], ['esmaga', 50], ['acha', 8], ['mira', 240], ['pula', 12], ['equilibra', 12], ['conta', -900]]) got.push(...afterRound(s, g, { score, failed: false, spot: 1 }, ['gelo']));
  assert.equal(hasSkin(s, 12), false);
  for (let i = 0; i < 15; i++) got.push(...afterRound(s, 'pula', { score: 1, failed: true, spot: null }));
  for (let i = 0; i < 9; i++) got.push(...afterMatch(s, { rounds: 1, won: true, humans: 1 }));
  assert.deepEqual(ids(got).slice(-2), [16, 12]); assert.equal(new Set(ids(got)).size, 19); assert.ok(hasSkin(loadStats(JSON.stringify(s)), 12));
});
