import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, W } from '../js/games.js'; import { MODS, DURATION } from '../js/rules.js';
const idle = { dx: 0, dy: 0, x: null, y: null, presses: 0 }, dt = 1 / 60;
const run = (g, input = () => idle) => { let n = 0; while (!g.done && n++ < 2000) g.update(dt, { ...idle, ...input(g) }); return g.result(); };
const round = (game, o = {}) => ({ game, seed: 7, speed: 1, mods: [], ...o });
// Piloto que testa posições e vai para a mais segura.
const pilot = inv => g => {
  let best = g.p.x, val = -1e9;
  for (let x = g.p.r; x <= W - g.p.r; x += 25) {
    let gap = 400;
    for (const d of g.drops) { const y = g.y(d); if (g.t >= d.t - .1 && y < g.p.y + 140 && y > 200) gap = Math.min(gap, Math.abs(d.x - x) - (y > 700 ? 0 : -60)); }
    const v = Math.min(gap, 220) - Math.abs(x - g.p.x) * 0.12;
    if (v > val) { val = v; best = x; }
  }
  return { x: inv ? W - best : best };
};
test('Desvia!: parado quase sempre perde; dá para vencer no nível máximo', () => {
  let idleFail = 0, wins = 0, hard = 0;
  for (let seed = 0; seed < 100; seed++) {
    idleFail += run(createGame(round('desvia', { seed }))).failed;
    wins += !run(createGame(round('desvia', { seed })), pilot(false)).failed;
    hard += !run(createGame(round('desvia', { seed, speed: 1.06 ** 9, mods: MODS })), pilot(true)).failed;
  }
  console.log({ idleFail, wins, hard });
  assert.ok(idleFail > 85); assert.ok(wins > 65); assert.ok(hard > 15);
});
test('Não aperta!: cedo e tarde falham, na hora vale o tempo', () => {
  assert.equal(run(createGame(round('naoaperta')), () => ({ presses: 1 })).failed, true);
  assert.equal(run(createGame(round('naoaperta'))).failed, true);
  const r = run(createGame(round('naoaperta')), g => ({ presses: g.t > g.goAt + .3 ? 1 : 0 }));
  assert.equal(r.failed, false); assert.ok(r.score < -290 && r.score > -340);
  for (let seed = 0; seed < 200; seed++) { const g = createGame(round('naoaperta', { seed })); assert.ok(g.goAt + g.window < DURATION.naoaperta); }
});
test('Pega tudo!: perseguir moedas pontua, perseguir falsas falha', () => {
  const chase = fake => g => { const i = g.items.find(i => g.live(i) && i.fake === fake); return i ? { x: i.x, y: i.y } : {}; };
  assert.ok(run(createGame(round('pega')), chase(false)).score >= 5);
  assert.equal(run(createGame(round('pega')), chase(true)).failed, true);
});
test('Esmaga!: precisa do mínimo', () => {
  assert.equal(run(createGame(round('esmaga'))).failed, true);
  let k = 0; assert.equal(run(createGame(round('esmaga')), () => ({ presses: k++ % 10 === 0 ? 1 : 0 })).failed, false);
});
test('controles invertidos invertem', () => {
  const g = createGame(round('desvia', { mods: ['invertido'] })); for (let i = 0; i < 12; i++) g.update(dt, { ...idle, dx: 1 });
  assert.ok(g.p.x < W / 2);
});
test('Batata-bomba!: só quem está com ela passa', () => {
  const g = createGame({ ...round('batata'), me: 'a' });
  g.bomb({ holder: 'b', need: 2, seq: 1 }); g.update(dt, { ...idle, presses: 5 }); assert.equal(g.passed, null);
  g.bomb({ holder: 'a', need: 2, seq: 2 }); g.update(dt, { ...idle, presses: 1 }); assert.equal(g.passed, null);
  g.update(dt, { ...idle, presses: 1 }); assert.equal(g.passed, 2);
});
