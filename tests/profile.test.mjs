import test from 'node:test'; import assert from 'node:assert/strict';
import { loadProfile, owns, buy, levelOf, gainXp, takeDaily, canDaily, nextStreak, DAILY, quests, QUESTS, dare, dareBest, playedDare, DARE_COINS, count1, takeQuest, waiting, playedRound, playedMatch, today } from '../js/profile.js';
import { ITEMS, offers, priceOf, find } from '../js/catalog.js'; import { loadStats } from '../js/missions.js'; import { SKINS, TRAILS_MAX, DANCES_MAX, KARTS_MAX } from '../js/rules.js';
test('loja: tudo que existe tem preço, e cada coisa uma vez só', () => {
  const ids = k => ITEMS[k].map(i => i.id).sort((a, b) => a - b), to = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  assert.deepEqual(ids('skin'), to(32, SKINS)); assert.deepEqual(ids('trail'), to(1, TRAILS_MAX)); assert.deepEqual(ids('dance'), to(1, DANCES_MAX)); assert.deepEqual(ids('kart'), to(1, KARTS_MAX));
  for (const d of ['2027-01-01', '2027-01-02', '2027-07-15']) { const o = offers(d); assert.equal(o.length, 3); assert.deepEqual(o, offers(d)); for (const i of o) { assert.ok(i.price < i.was); assert.equal(priceOf(i.kind, i.id, d), i.price); } } assert.equal(priceOf('skin', 5, '2027-01-01'), null);
});
test('perfil: começa com moedas, aceita o progresso antigo e ignora lixo', () => {
  const p = loadProfile(null); assert.equal(p.coins, 300); assert.ok(p.fresh); const stats = loadStats(JSON.stringify({ partidas: 1, vitorias: 3 })), q = loadProfile(null, { avatar: 7, skin: 11, stats }); assert.equal(q.coins, 300 + 2 * 80); assert.deepEqual([q.look.avatar, q.look.skin], [7, 11]);
  for (const t of ['{', '[]', '{"coins":"9","own":{"skin":[32,32,999,1]},"look":{"avatar":99,"skin":46},"quests":{"list":[{"id":"x"},null]},"records":{"pula":"a","toString":5}}']) { const r = loadProfile(t); assert.equal(r.look.avatar, 0); assert.equal(r.look.skin, 0); assert.ok(r.coins >= 0); } assert.deepEqual(loadProfile('{"own":{"skin":[32,32,999,1]}}').own.skin, [32]);
  const again = loadProfile(JSON.stringify(q), { stats }); assert.deepEqual([again.coins, again.look], [q.coins, q.look]);
});
test('comprar: precisa de saldo, não cobra duas vezes, e a oferta vale', () => {
  const day = '2027-03-03', o = offers(day)[0], p = loadProfile(null); p.coins = o.price - 1; assert.equal(buy(p, null, o.kind, o.id, day), 'falta'); p.coins = o.price; assert.equal(buy(p, null, o.kind, o.id, day), 'ok'); assert.equal(p.coins, 0); assert.ok(owns(p, null, o.kind, o.id)); p.coins = 9999; assert.equal(buy(p, null, o.kind, o.id, day), 'tem'); assert.equal(buy(p, null, 'skin', 3, day), 'tem'); assert.equal(p.coins, 9999);
});
test('prêmio do dia: sequência de 7, quebra se pular um dia, não dá duas vezes nem voltando o relógio', () => {
  const p = loadProfile(null), d = n => today(new Date(2027, 1, 24 + n, 12)); let sum = p.coins; for (let i = 0; i < 9; i++) { assert.equal(nextStreak(p, d(i)), i % 7 + 1); const c = takeDaily(p, d(i)); assert.equal(c, DAILY[i % 7]); sum += c; assert.equal(takeDaily(p, d(i)), 0); } assert.equal(p.coins, sum); assert.equal(canDaily(p, d(3)), false); assert.equal(nextStreak(p, d(11)), 1);
});
test('missões do dia: três por dia, contam e pagam uma vez', () => {
  const p = loadProfile(null), a = quests(p, '2027-01-01'); assert.equal(a.length, 3); assert.equal(new Set(a.map(q => q.id)).size, 3); const q = a[0]; assert.equal(takeQuest(p, q.id, '2027-01-01'), 0); assert.deepEqual(count1(p, q.id, 9999, '2027-01-01'), QUESTS[q.id]); assert.equal(count1(p, q.id, 1, '2027-01-01'), null); const c = p.coins; assert.equal(takeQuest(p, q.id, '2027-01-01'), q.coins); assert.equal(takeQuest(p, q.id, '2027-01-01'), 0); assert.equal(p.coins, c + q.coins); assert.equal(quests(p, '2027-01-02').every(q => q.have === 0), true); assert.equal(waiting(p, '2027-01-02'), 1);
});
test('nível sobe e dá moedas; recorde só conta quando melhora', () => {
  assert.equal(levelOf(0).level, 1); assert.equal(levelOf(120).level, 2); const p = loadProfile(null), c = p.coins, up = gainXp(p, 400); assert.deepEqual([up.from, up.to], [1, 3]); assert.equal(p.coins, c + 70 + 80);
  assert.equal(playedRound(p, { game: 'esmaga', score: 20, failed: false, spot: 1, gained: 100 }).record, false); assert.equal(playedRound(p, { game: 'esmaga', score: 18, failed: false, spot: 2, gained: 70 }).record, false); assert.equal(playedRound(p, { game: 'esmaga', score: 25, failed: false, spot: 1, gained: 100 }).record, true); assert.equal(playedRound(p, { game: 'esmaga', score: 99, failed: true, spot: 2, gained: 35 }).record, false); assert.equal(p.records.esmaga, 25); assert.equal(p.seen.esmaga, 4);
  playedRound(p, { game: 'corrida', track: 1, score: 940, failed: false, spot: 1, gained: 100 }); assert.equal(p.records.pista1, 940); assert.equal(loadProfile(JSON.stringify(p)).records.pista1, 940);
  const r = playedMatch(p, { place: 1, total: 500, rounds: 5, humans: 3, practice: false }), t = playedMatch(p, { place: 1, total: 500, rounds: 5, humans: 1, practice: true }); assert.ok(r.coins > t.coins && r.xp > t.xp); assert.equal(p.matches, 2);
});

test('desafio do dia: igual para todos, muda todo dia, não repete em 20 dias e paga uma vez', () => {
  const d = n => today(new Date(2027, 0, 1 + n, 12)), list = Array.from({ length: 400 }, (_, i) => dare(d(i))); assert.deepEqual(dare(d(3)), dare(d(3))); assert.equal(new Set(list.map(x => x.seed)).size, 400); assert.equal(new Set(list.slice(0, 60).map(x => x.game)).size, 20);
  const p = loadProfile(null), c = p.coins, day = d(0); assert.equal(dareBest(p, day), null); assert.deepEqual(playedDare(p, { score: 3, failed: true }, false, day), { coins: 0, better: false }); assert.deepEqual(playedDare(p, { score: 9, failed: false }, false, day), { coins: DARE_COINS, better: true }); assert.deepEqual(playedDare(p, { score: 7, failed: false }, false, day), { coins: 0, better: false }); assert.equal(playedDare(p, { score: 12, failed: false }, false, day).coins, 0); assert.equal(p.coins, c + DARE_COINS); assert.equal(dareBest(p, day), 12); assert.equal(dareBest(p, d(1)), null); const q = loadProfile(JSON.stringify(p)); assert.equal(dareBest(q, day), 12); assert.equal(q.dare.tries, 4);
});
