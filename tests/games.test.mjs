import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, W } from '../js/games.js'; import { MODS, DURATION, SURVIVAL } from '../js/rules.js';
const idle = { dx: 0, dy: 0, x: null, y: null, presses: 0 }, dt = 1 / 60;
const run = (g, input = () => idle) => { let n = 0; while (!g.done && n++ < 2000) g.update(dt, { ...idle, ...input(g) }); return g.result(); };
const round = (game, o = {}) => ({ game, seed: 7, speed: 1, mods: [], ...o });
import { track, TRACKS, HALF, WALL } from '../js/track.js'; import { COUNTRIES } from '../js/flags.js'; import { existsSync } from 'node:fs';
import { simulate } from '../js/bots.js'; import { rng } from '../js/rules.js';
test('robôs: passam às vezes, falham às vezes, e a gravação cabe no tempo', () => {
  const top = { speed: 1.06 ** 9, mods: MODS }, bad = [];
  for (const game of ['desvia', 'pega', 'pula', 'equilibra', 'esmaga', 'naoaperta', 'conta', 'acha', 'mira', 'bandeiras', 'corcerta', 'batatinha', 'memoria', 'contas', 'bolas', 'entrega', 'labirinto', 'voa', 'torre', 'giragira', 'balao', 'pescaria', 'lenhador', 'cortrocada', 'letra', 'copos', 'danca', 'crono']) {
    const wins = l => { let k = 0, sum = 0; for (let seed = 0; seed < 60; seed++) { const r = simulate(round(game, { seed, ...l }), rng(seed + 999)); k += !r.result.failed; sum += r.result.score; assert.ok(r.at <= DURATION[game] + .1, game); assert.ok(r.frames.length < DURATION[game] * 10.8 + 5 && r.frames.every(f => f.d.every(Number.isFinite))); } return SURVIVAL.has(game) ? Math.round(sum / 60 / DURATION[game] * 100) : Math.round(k / 60 * 100); }; // na sobrevivência, quanto do tempo eles aguentam em média
    const easy = wins({}), hard = wins(top); console.log(game, easy, hard); if (SURVIVAL.has(game) ? easy < 35 || hard < 15 : easy < 45 || hard < 8) bad.push(game);
  }
  assert.deepEqual(bad, []);
});
test('Desvia!: parado quase sempre perde', () => { let k = 0; for (let seed = 0; seed < 100; seed++) k += run(createGame(round('desvia', { seed }))).failed; console.log('parado', k); assert.ok(k > 80); });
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
const rate = (n, f) => { let k = 0; for (let s = 0; s < n; s++) k += !f(s).failed; return k / n * 100; };
const levels = [{ speed: 1 }, { speed: 1.06 ** 9, mods: MODS }];
test('Pula!: parado perde, pulando na hora dá para vencer em qualquer nível', () => {
  const jump = g => { const b = g.blocks.find(b => g.t >= b.t && g.bx(b) > g.x); return { presses: b && g.bx(b) - g.x < 190 * (g.r > 50 ? 1.3 : 1) && g.y === 0 ? 1 : 0 }; };
  for (const l of levels) { const p = rate(60, seed => run(createGame(round('pula', { seed, ...l })), jump)); console.log('pula', p); assert.ok(p > 80); }
  assert.equal(rate(30, seed => run(createGame(round('pula', { seed })))), 0);
});
test('Equilibra!: parado cai, corrigindo com atraso humano segura', () => {
  assert.equal(rate(30, seed => run(createGame(round('equilibra', { seed })))), 0);
  for (const l of levels) {
    const p = rate(60, seed => { const past = []; return run(createGame(round('equilibra', { seed, ...l })), g => { past.push(g.a + g.v * .45); const e = past.at(-15) ?? 0; return { dx: Math.abs(e) < .05 ? 0 : -Math.sign(e) * (l.mods ? -1 : 1) }; }); });
    console.log('equilibra', p); assert.ok(p > (l.mods ? 30 : 80));
  }
});
test('Conta aí!: contagem certa, opções distintas, toque e teclado', () => {
  for (let seed = 0; seed < 300; seed++) {
    const g = createGame(round('conta', { seed }));
    assert.equal(g.crowd.filter(c => c.kind === g.target).length, g.right); assert.ok(g.options.includes(g.right) && g.options[0] > 0);
    const i = g.options.indexOf(g.right);
    assert.equal(run(g, g => g.asking ? { choice: i } : { choice: 0, presses: 1 }).failed, false);
    const h = createGame(round('conta', { seed }));
    assert.equal(run(h, h => !h.asking ? {} : h.sel === i ? { confirm: 1 } : { navX: i % 2 - h.sel % 2, navY: Math.floor(i / 2) - Math.floor(h.sel / 2) }).failed, false);
  }
  const g = createGame(round('conta')); assert.equal(run(g).failed, true); assert.ok(g.t < DURATION.conta);
});
test('Acha o diferente!: acerto soma, erro trava', () => {
  let k = 0; const r = run(createGame(round('acha')), g => ++k % 60 ? {} : { choice: g.board.odd }); assert.ok(r.score >= 9 && !r.failed);
  assert.equal(run(createGame(round('acha')), g => ({ choice: (g.board.odd + 1) % 16 })).score, 0);
  const g = createGame(round('acha')); g.update(dt, { ...idle, choice: -1 }); assert.equal(g.stun, 0);
});
test('Na mosca!: mira boa pontua, sem atirar falha, sempre cabe no tempo', () => {
  assert.ok(run(createGame(round('mira')), g => ({ presses: Math.abs(g.x - W / 2) < 20 ? 1 : 0 })).score > 260);
  const g = createGame(round('mira')); assert.equal(run(g).failed, true); assert.ok(g.t <= DURATION.mira + .05, String(g.t));
});
test('Bandeiras!: imagens existem, resposta sempre entre 4 opções diferentes', () => {
  for (const [c] of COUNTRIES) assert.ok(existsSync(new URL('../vendor/flags/' + c + '.svg', import.meta.url)), c);
  assert.equal(new Set(COUNTRIES.map(c => c[1])).size, COUNTRIES.length);
  for (let seed = 0; seed < 60; seed++) { const g = createGame(round('bandeiras', { seed })); const r = run(g, g => { assert.equal(new Set(g.options).size, 4); assert.ok(g.options.includes(g.right)); return { choice: g.options.indexOf(g.right) }; }); assert.ok(r.score > 20 && !r.failed); }
  assert.equal(run(createGame(round('bandeiras')), g => ({ choice: (g.options.indexOf(g.right) + 1) % 4 })).score, 0);
});
test('pistas: não se cruzam e todas as curvas dão para fazer', () => {
  TRACKS.forEach((_, k) => { const T = track(k); let near = 1e9, tight = 1e9;
    for (let i = 0; i < T.n; i++) { for (let j = i + 25; j < T.n; j++) if (i + T.n - j > 25) near = Math.min(near, Math.hypot(T.list[i].x - T.list[j].x, T.list[i].z - T.list[j].z)); const a = T.list[i], b = T.list[(i + 4) % T.n], q = Math.acos(Math.min(1, a.fx * b.fx + a.fz * b.fz)); tight = Math.min(tight, 4 / Math.max(q, 1e-6)); }
    console.log(TRACKS[k].name, { m: T.n, perto: Math.round(near * 10) / 10, raio: Math.round(tight * 10) / 10 }); assert.ok(near > 2 * (HALF + WALL) + 1); assert.ok(tight > 8.5); });
});
test('corrida: parado não termina, casca faz rodar', () => { // o resto está em race.test.mjs
  const g = createGame({ game: 'corrida', track: 0, seed: 1, speed: 1, mods: [] }); g.limit = 40; let n = 0; while (!g.done && n++ < 9999) g.update(dt, idle); assert.equal(g.result().failed, true);
  const h = createGame({ game: 'corrida', track: 0, seed: 1, speed: 1, mods: [], color: 2 }); while (h.t < 3) h.update(dt, idle); h.act({ from: 5, mine: false, k: 7, d: [1, h.p.x, h.p.z + 3] }); assert.equal(h.traps.length, 1); for (let i = 0; i < 120; i++) h.update(dt, idle); assert.deepEqual(h.out, [[2, 7]]); assert.equal(h.traps.length, 0);
});
test('Faz a conta!: resposta certa e 4 opções diferentes', () => {
  for (const speed of [1, 1.7]) for (let seed = 0; seed < 60; seed++) run(createGame(round('contas', { seed, speed })), g => { const [a, o, b] = g.q.text.split(' '); assert.equal(g.right, { '+': +a + +b, '−': a - b, '×': a * b }[o]); assert.equal(new Set(g.options).size, 4); assert.ok(g.options.includes(g.right) && g.options.every(v => v >= 0)); return { choice: g.options.indexOf(g.right) }; });
});
test('Cor certa!: sempre há placa certa, parado quase sempre cai, dá para fugir a pé', () => {
  let k = 0; for (let seed = 0; seed < 60; seed++) { const g = createGame(round('corcerta', { seed, speed: 1.7 })); assert.ok(g.waves.length >= 4); for (const w of g.waves) assert.ok(w.tiles.length === 20 && w.tiles.filter(c => c === w.target).length >= 1); assert.equal(g.waves[0].tiles.filter(c => c === g.waves[0].target).length, 4); k += run(createGame(round('corcerta', { seed }))).failed; }
  assert.ok(k > 50);
});
test('Batatinha: correr sempre é visto, parado não chega, obedecer chega', () => {
  let ok = 0; for (let seed = 0; seed < 40; seed++) { const a = createGame(round('batatinha', { seed })); run(a, () => ({ hold: true })); assert.ok(a.caught > 0); assert.equal(run(createGame(round('batatinha', { seed }))).failed, true); const b = createGame(round('batatinha', { seed })); run(b, g => ({ hold: !g.watch && !g.warn })); assert.equal(b.caught, -9); ok += b.finish != null; }
  console.log('batatinha chega', ok); assert.ok(ok > 28);
});
test('Memória!: repetir certo cresce, errar não conta', () => {
  let k = 0; const g = createGame(round('memoria')); run(g, g => !g.showing && ++k % 20 === 0 ? { choice: g.seq[g.at] } : {}); assert.ok(g.found >= 3); assert.equal(g.seq.length, g.found + 2);
  assert.equal(run(createGame(round('memoria')), g => !g.showing ? { choice: (g.seq[g.at] + 1) % 4 } : {}).score, 0);
});
test('jogos novos: parado não vence, e acabam no tempo', () => {
  for (const game of ['bolas', 'entrega', 'labirinto', 'voa', 'torre', 'giragira', 'balao', 'pescaria', 'lenhador', 'cortrocada', 'letra', 'copos', 'danca', 'crono']) {
    let k = 0; for (let seed = 0; seed < 40; seed++) { const g = createGame(round(game, { seed })); let n = 0; while (!g.done && n++ < 2600) g.update(dt, idle); assert.ok(g.done && g.t <= DURATION[game] + .1, game + g.t); k += g.result().failed; }
    assert.ok(k >= (game === 'bolas' ? 24 : 40), game + ' ' + k);
  }
});
test('perguntas novas: 4 opções diferentes com a certa', () => {
  for (const game of ['cortrocada', 'letra']) for (let seed = 0; seed < 50; seed++) run(createGame(round(game, { seed, speed: 1.5 })), g => { assert.equal(new Set(g.options).size, 4, game); assert.ok(g.options.includes(g.right)); if (game === 'letra') assert.equal(g.q.text.replace('_', g.right), g.q.word); return { choice: g.options.indexOf(g.right) }; });
});
test('Labirinto!: sempre tem saída', () => { for (let seed = 0; seed < 300; seed++) { const g = createGame(round('labirinto', { seed })); assert.notEqual(g.route(), undefined); } });
test('todos os personagens aparecem em Conta aí! e Acha o diferente!', () => {
  const a = new Set(), b = new Set(); for (let seed = 0; seed < 400; seed++) { a.add(createGame(round('conta', { seed })).target); const { base, other } = createGame(round('acha', { seed })).board; b.add(base); assert.notEqual(base, other); }
  assert.equal(a.size, 12); assert.equal(b.size, 12);
});

import { autopilot } from '../js/bots.js'; import { rivals, createGame as make } from '../js/games.js';
// Uma rodada ao vivo com robôs, como no anfitrião: os atos voltam para todos na mesma ordem.
function league(game, n, seed, skill = 1) {
  const P = Array.from({ length: n }, (_, i) => { const r = round(game, { seed, slot: i, slots: n, color: i }); return { g: make(r), d: autopilot(r, rng(seed * 31 + i), skill) }; }), seen = []; let k = 0, hits = 0, acts = 0;
  for (let t = 0; t < DURATION[game] + 1 && P.some(x => !x.g.done); t += dt) P.forEach((x, i) => { if (x.g.done) return; x.g.rivals = rivals(game, P.flatMap((o, j) => j !== i && seen[j] ? [{ color: j, d: seen[j], out: o.g.done }] : [])); x.g.update(dt, x.d(x.g)); for (const d of x.g.out.splice(0)) { k++; acts++; P.forEach((o, j) => o.g.act({ from: i, mine: j === i, k, d })); } for (const h of x.g.hits.splice(0)) { hits++; P[h.to].g.hit({ from: i, d: h.d }); } seen[i] = x.g.snap(); assert.ok(seen[i].every(Number.isFinite), game); });
  return { P, hits, acts, res: P.map(x => x.g.result()) };
}
test('Rei do morro!, Pinta tudo! e Rouba-coroa!: todos pontuam, há disputa, e os aparelhos concordam', () => {
  for (const game of ['morro', 'pinta', 'coroa']) { const wins = [0, 0, 0, 0]; let hits = 0, fails = 0; for (let seed = 0; seed < 12; seed++) { const { P, res, hits: h } = league(game, 4, seed); hits += h; res.forEach(r => { fails += r.failed; assert.ok(Number.isInteger(r.score) && r.score >= 0); }); wins[res.findIndex(r => r.score === Math.max(...res.map(r => r.score)))]++;
    if (game === 'pinta') { for (const x of P) assert.deepEqual(x.g.owner, P[0].g.owner); assert.equal(res.reduce((n, r) => n + r.score, 0), P[0].g.owner.filter(o => o != null).length); } if (game === 'coroa') { for (const x of P) assert.equal(x.g.holder, P[0].g.holder); assert.ok(Math.abs(res.reduce((n, r) => n + r.score, 0) - 220) < 30, 'a coroa fica quase o tempo todo com alguém'); } }
    console.log(game, 'vitórias', wins.join(' '), 'empurrões', (hits / 12).toFixed(1), 'falhas', fails, 'de 48'); assert.ok(Math.max(...wins) < 9, 'ninguém ganha sempre'); assert.ok(hits / 12 > 4); assert.ok(fails < 30); }
});
