import test from 'node:test'; import assert from 'node:assert/strict';
import { MISSIONS, loadStats, afterRound, afterMatch, hasSkin, progress } from '../js/missions.js';
import { SKINS } from '../js/rules.js'; import { SHOP_SKINS } from '../js/heroes.js';
const ids = l => l.map(m => m.id);
test('cada skin vem de uma missão ou da loja, nunca das duas', () => { assert.deepEqual([...ids(MISSIONS), ...ids(SHOP_SKINS)].sort((a, b) => a - b), Array.from({ length: SKINS }, (_, i) => i + 1)); assert.equal(MISSIONS.length, 31); assert.ok(SHOP_SKINS.every(s => s.id > 31 && s.name)); });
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
  for (let i = 0; i < 5; i++) for (const [g, score] of [['desvia', 12], ['batata', 1], ['pega', 20], ['naoaperta', -300], ['esmaga', 50], ['acha', 8], ['mira', 240], ['pula', 12], ['equilibra', 12], ['conta', -900], ['pescaria', 4], ['entrega', 4], ['letra', 9], ['copos', 2], ['giragira', 13], ['voa', 13], ['labirinto', 990], ['corrida', 940], ['balao', 250], ['danca', 18], ['torre', 11], ['crono', -80]]) got.push(...afterRound(s, g, { score, failed: false, spot: 1 }, g === 'corrida'));
  assert.equal(hasSkin(s, 12), false);
  for (let i = 0; i < 15; i++) got.push(...afterRound(s, 'pula', { score: 1, failed: true, spot: null }));
  for (let i = 0; i < 9; i++) got.push(...afterMatch(s, { rounds: 1, won: true, humans: 1 }));
  assert.deepEqual(ids(got).slice(-2), [16, 12]); assert.equal(new Set(ids(got)).size, 31); assert.ok(hasSkin(loadStats(JSON.stringify(s)), 12));
});
test('quem já era Lenda com 19 missões não perde a skin', () => {
  const old = Object.fromEntries(MISSIONS.filter(m => m.id < 20 && m.id !== 12).map(m => [m.key, 99999])); assert.ok(hasSkin(loadStats(JSON.stringify(old)), 12));
  old.moedas = 3; assert.equal(hasSkin(loadStats(JSON.stringify(old)), 12), false); assert.equal(hasSkin(loadStats(), 12), false);
});
