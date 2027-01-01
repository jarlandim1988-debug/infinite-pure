// Corrida de kart: itens, derrapagem, largada, batidas e robôs.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame } from '../js/games.js'; import { ITEMS, odds, drawItem, DRIFT, SHIELD, TINY, FLAG } from '../js/kart.js'; import { TRACKS, LAPS } from '../js/track.js';
import { simulate } from '../js/bots.js'; import { rng, buildRace } from '../js/rules.js'; import { league, put } from './liga.js';
const dt = 1 / 60, idle = { dx: 0, dy: 0, item: false, confirm: 0 }, still = () => ({});
const solo = (o = {}) => createGame({ game: 'corrida', track: 0, seed: 1, speed: 1, mods: [], slot: 0, color: 0, ...o });
const go = (g, secs, input = idle) => { const seen = []; for (let t = 0; t < secs - 1e-9; t += dt) { g.update(dt, typeof input === 'function' ? input(g) : input); if (g.event) seen.push(g.event); } return seen; };
// Quatro karts parados no volante, em pontos escolhidos da pista; o de índice i aperta o item uma vez.
const grid = (runs, o = {}) => { const L = league({ n: runs.length, drive: runs.map(() => still), ...o }); L.all.forEach((q, i) => put(q.g, runs[i], i % 2 ? 1.5 : -1.5, 15)); L.step(); return L; };
const use = (L, i, kind) => { const q = L.all[i]; q.g.item = kind; q.pilot = () => ({ item: true }); L.step(); q.pilot = still; L.step(); };

test('itens: cinco, com nome e desenho; o botão da largada não entra na lista', () => {
  assert.deepEqual(Object.keys(ITEMS), ['turbo', 'casca', 'foguete', 'escudo', 'raio']);
  for (const k of [...Object.keys(ITEMS), 'largada']) assert.ok(ITEMS[k].name && ITEMS[k].icon, k);
});
test('caixas: o líder ganha quase só casca e escudo; o último, jeito de alcançar', () => {
  const r = rng(9), count = (place, n) => { const c = {}; for (let i = 0; i < 4000; i++) { const k = drawItem(place, n, r); assert.ok(ITEMS[k]); c[k] = (c[k] ?? 0) + 1 / 4000; } return c; };
  for (const n of [2, 4, 8]) { const a = count(1, n), b = count(n, n); assert.ok((a.casca ?? 0) + (a.escudo ?? 0) > .8, JSON.stringify(a)); assert.ok(!a.foguete && !a.raio); assert.ok(b.turbo + b.foguete + b.raio > .8, JSON.stringify(b)); }
  const mid = odds(1, 1); assert.ok(mid.turbo > 0 && mid.casca > 0 && mid.foguete > 0); // sozinho, sorteio do meio
});
test('casca: nasce do eco com o mesmo número para todos, faz rodar e some para todos', () => {
  const L = grid([60, 52, 20]); use(L, 0, 'casca');
  assert.deepEqual(L.acts.map(a => [a.from, a.d[0], a.d.length]), [[0, 1, 3]]); for (const q of L.all) assert.deepEqual(q.g.traps.map(t => t.k), [1]);
  const g = L.all[1].g, t = g.traps[0]; put(g, g.T.near(t.x, t.z) - 3, t.side, 15); let spun = false; for (let i = 0; i < 60; i++) { L.step(); spun ||= g.spin > 0; }
  assert.ok(spun); assert.deepEqual(L.acts.at(-1).d, [2, 1]); for (const q of L.all) assert.equal(q.g.traps.length, 0);
  const h = solo(); put(h, 20, 0, 15); h.item = 'casca'; h.update(dt, { ...idle, item: true }); assert.equal(h.item, null); assert.equal(h.traps.length, 0, 'só nasce quando o ato volta'); assert.equal(h.out[0][0], 1);
});
test('foguete: acerta o próximo à frente e mais ninguém', () => {
  const L = grid([20, 70, 130, 5]); use(L, 0, 'foguete'); assert.deepEqual(L.acts[0].d, [3, 1]);
  const spun = new Set(); for (let i = 0; i < 300; i++) { L.step(); L.all.forEach((q, j) => { if (q.g.spin) spun.add(j); }); }
  assert.deepEqual([...spun], [1]); for (const q of L.all) assert.equal(q.g.rockets.length, 0);
  const far = grid([10, 250]); use(far, 0, 'foguete'); far.run(6); assert.ok(far.all[1].log.slip >= 1, 'alcança quem está longe');
  const g = solo(); put(g, 30, 0, 15); g.item = 'foguete'; g.update(dt, { ...idle, item: true }); assert.ok(g.boost > 0 && !g.out.length, 'sem alvo, empurra o dono');
});
test('escudo: segura uma pancada só, e acaba em seis segundos', () => {
  const g = solo(); put(g, 30, 0, 15); g.item = 'escudo'; g.update(dt, { ...idle, item: true }); assert.ok(g.shield > SHIELD - .1); assert.equal(g.snap()[5] & FLAG.shield, FLAG.shield);
  assert.equal(g.strike(1), false); assert.equal(g.spin, 0); assert.equal(g.shield, 0); go(g, 1); assert.equal(g.strike(1), true); assert.ok(g.spin > 0);
  const h = solo(); put(h, 30, 0, 0); h.item = 'escudo'; h.update(dt, { ...idle, item: true }); go(h, SHIELD - .2); assert.ok(h.shield > 0); go(h, .4); assert.equal(h.shield, 0);
  const L = grid([20, 70]); L.all[1].g.shield = 6; use(L, 0, 'foguete'); let spun = false; for (let i = 0; i < 240; i++) { L.step(); spun ||= L.all[1].g.spin > 0; } assert.equal(spun, false); assert.equal(L.all[1].g.shield, 0); assert.ok(L.all[1].log.shield);
});
test('raio: encolhe só quem está à frente, por dois segundos e meio', () => {
  const L = grid([40, 20, 70, 110]); L.all[3].g.shield = 6; use(L, 0, 'raio'); const tiny = L.all.map(q => q.g.tiny > 0);
  assert.deepEqual(tiny, [false, false, true, false]); assert.equal(L.all[3].g.shield, 0, 'gastou o escudo'); const c = L.all[2].g; assert.equal(c.snap()[4], 3); assert.ok(c.snap()[5] & FLAG.tiny);
  const a = solo(), b = solo(); for (const g of [a, b]) put(g, 2, 0, 18); b.tiny = TINY; go(a, 1); go(b, 1); assert.ok(b.p.v < a.p.v * .75); go(b, 1.6); assert.equal(b.tiny, 0);
});
test('derrapagem: segurar a curva carrega faísca azul, depois laranja, e soltar dá turbo', () => {
  const at = 172, side = Math.sign(solo().T.bend[at + 20]), play = secs => { const g = solo(); put(g, at, -side * 2, 18); go(g, secs, { ...idle, dx: side }); const spark = g.spark, ev = []; for (let i = 0; i < 2; i++) { g.update(dt, idle); ev.push(g.event); } return { spark, boost: g.boost, ev, g }; };
  const a = play(.7), b = play(DRIFT.blue + .15), c = play(DRIFT.orange + .1);
  assert.deepEqual([a.spark, b.spark, c.spark], [0, 1, 2]); assert.equal(a.boost, 0);
  assert.ok(Math.abs(b.boost - DRIFT.small) < .06, String(b.boost)); assert.ok(Math.abs(c.boost - DRIFT.big) < .06, String(c.boost)); assert.ok(b.ev.includes('boost'));
  const g = solo(); put(g, at, -side * 2, 18); go(g, 1.1, { ...idle, dx: side }); assert.equal(g.snap()[5] / FLAG.drift & 3, 2); g.strike(1); go(g, .1, idle); assert.equal(g.boost, 0, 'pancada perde a carga');
});
test('derrapagem: toques curtos no volante não disparam turbo sem querer', () => {
  for (let track = 0; track < TRACKS.length; track++) { const g = solo({ track }); put(g, 2, 0, 18); let n = 0; const ev = go(g, 4, () => ({ ...idle, dx: [1, 0, -1, 0][Math.floor(n++ / 14) % 4] })); assert.ok(!ev.includes('boost')); assert.equal(g.spark, 0); }
  const g = solo(); put(g, 2, 0, 3); go(g, .8, { ...idle, dx: 1, dy: 1 }); assert.equal(g.hold, 0, 'devagar não derrapa');
});
test('largada: na hora certa dá turbo, com pressa engasga, muito antes não muda nada', () => {
  const start = (from, to = from + .05) => { const g = solo(); let ev = []; while (g.t < 3.4) { g.update(dt, { ...idle, item: g.t >= from && g.t < to }); if (g.event) ev.push(g.event); } return { g, ev }; };
  const plain = start(99), good = start(2.8), early = start(2.1), held = start(2, 3.2), sleepy = start(.8);
  assert.ok(good.g.boost > 0 && good.ev.includes('boost')); assert.ok(good.g.p.v > plain.g.p.v * 1.8); assert.equal(good.g.launch, 'boa');
  for (const q of [early, held]) { assert.equal(q.g.boost, 0); assert.ok(q.g.cough > 0); assert.ok(q.g.p.v < plain.g.p.v); assert.equal(q.g.launch, 'cedo'); } go(early.g, .4); assert.equal(early.g.cough, 0);
  assert.equal(sleepy.g.boost + sleepy.g.cough, 0); assert.ok(Math.abs(sleepy.g.p.v - plain.g.p.v) < 1e-9);
  const c = solo(); while (c.t < 3.2) c.update(dt, { ...idle, confirm: c.t > 2.75 && c.t < 2.77 ? 1 : 0 }); assert.ok(c.boost > 0, 'a barra de espaço também vale');
});
test('batida: dois karts encostados se afastam um pouco, cada um mexendo só no seu', () => {
  const L = grid([20, 20]); L.all.forEach((q, i) => put(q.g, 20, i ? .5 : -.5, 15)); const gap = () => Math.abs(L.all[0].g.side - L.all[1].g.side), before = gap(); L.run(.8); assert.ok(gap() > before + .5, `${before} ${gap()}`); assert.ok(gap() < 4);
  const g = solo(); put(g, 10, 0, 15); const x = g.p.x; g.rivals = [{ color: 3, x: g.p.x + 1, z: g.p.z, h: 0, prog: .03, state: 0 }]; go(g, .3); assert.equal(g.rivals[0].x, x + 1);
  const h = solo(); put(h, 10, 0, 15); go(h, .3); assert.ok(g.p.x < h.p.x - .15, 'empurrado para longe do outro'); assert.ok(Math.abs(h.side) < .2, 'sozinho anda reto');
});
test('rede irregular: o rival aparece andando liso, sem voltar para trás', () => {
  const r = rng(4), a = solo({ slot: 1, color: 1 }), b = solo(), line = []; put(a, 2, 0, 18); put(b, 2, 3, 0); let at = 0, was = null, back = 0, n = 0; const pace = [];
  for (let t = 0; t < 8; t += dt) {
    const c = a.T.list[(a.i + 11) % a.T.n], e = Math.atan2(c.x - a.p.x, c.z - a.p.z) - a.p.h; a.update(dt, { ...idle, dx: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(e), Math.cos(e)) * 3)) });
    if (t >= at) { at = t + .095; const d = a.snap(); line.push([t + .08 + r() * .1, { color: 1, x: d[0] / 100, z: d[1] / 100, h: d[2] / 100, prog: d[3] / 1000, state: d[4] }]); } while (line.length && line[0][0] <= t) b.rivals = [line.shift()[1]];
    b.update(dt, { ...idle, dy: 1 }); const m = b.seen.get(1); if (m && was && t > 1) { const go = (m.x - was[0]) * Math.sin(m.h) + (m.z - was[1]) * Math.cos(m.h); back += go < -.01; pace.push(go / dt); n++; } was = m && [m.x, m.z];
  }
  pace.sort((x, y) => x - y); assert.ok(n > 300); assert.equal(back, 0); assert.ok(pace[Math.floor(n * .02)] > 7 && pace[Math.floor(n * .98)] < 38, `${pace[Math.floor(n * .02)]} ${pace[Math.floor(n * .98)]}`);
});
test('robôs: terminam as cinco pistas entre 40 e 100 segundos, devagar e rápido', () => {
  for (let track = 0; track < TRACKS.length; track++) for (const speed of [1, 1.3]) {
    const times = []; for (let seed = 0; seed < 10; seed++) { const r = simulate({ game: 'corrida', track, seed, speed, mods: [], slot: seed % 8 }, rng(seed)); assert.ok(!r.result.failed && r.result.score > 800, JSON.stringify(r.result)); times.push(Math.round(1000 - r.result.score)); for (const f of r.frames) assert.ok((f.d ?? f.act).every(Number.isFinite)); }
    console.log(TRACKS[track].name, speed, times.join(' ')); assert.ok(Math.min(...times) >= 40 && Math.max(...times) <= 100, times.join(' '));
  }
});
test('parado não termina nenhuma pista, nem com o volante preso', () => {
  for (let track = 0; track < TRACKS.length; track++) for (const dx of [0, 1, -1]) { const g = solo({ track }); let n = 0; while (!g.done && n++ < 9200) g.update(dt, { ...idle, dx }); assert.equal(g.finish, null, `${track} ${dx}`); if (!dx) assert.equal(g.result().failed, true); }
});
test('sala cheia: oito robôs ao vivo usam todos os itens e chegam juntos', () => {
  const kinds = new Set(); let slips = 0, drifts = 0;
  for (let track = 0; track < TRACKS.length; track++) {
    const L = league({ track, seed: 5 + track }); for (let t = 0; t < 120 && !L.all.every(q => q.g.done); t += dt) { L.step(); for (const q of L.all) { const d = q.g.snap(); assert.ok(d.length <= 6 && d.every(Number.isFinite)); } }
    for (const a of L.acts) { assert.ok(a.d.length <= 5 && a.d.every(Number.isFinite)); kinds.add(a.d[0]); } const ends = L.all.map(q => q.g.finish); assert.ok(ends.every(f => f != null), 'todos chegam'); assert.ok(Math.max(...ends) - Math.min(...ends) < 25);
    for (const q of L.all) assert.ok(Math.abs(q.g.place - 1 - ends.filter(f => f < q.g.finish).length) <= 1, 'lugar na chegada'); for (const q of L.all) { slips += q.log.slip ?? 0; drifts += q.log.boost ?? 0; }
  }
  assert.deepEqual([...kinds].sort(), [1, 2, 3, 4]); assert.ok(slips > 20 && slips < 250, 'pancadas ' + slips); assert.ok(drifts > 30, 'turbos de faísca ' + drifts);
});
test('contramão e chegada: avisa quem está ao contrário e o kart segue até parar', () => {
  const g = solo(); put(g, 40, 0, 15); g.p.h += Math.PI; go(g, 1.2); assert.equal(g.wrong, true);
  const h = solo(); put(h, h.T.n * LAPS - 3, 0, 18); go(h, .5); assert.ok(h.done && h.finish > 0); const r = h.result(), x = h.p.x, z = h.p.z; go(h, 4); assert.ok(Math.hypot(h.p.x - x, h.p.z - z) > 5); assert.equal(h.p.v, 0); assert.deepEqual(h.result(), r);
});
test('modo Corrida: passa pelas cinco pistas antes de repetir, sem repetir seguida', () => {
  for (let s = 0; s < 300; s++) { const list = buildRace(s, 10).map(r => r.track); assert.equal(new Set(list.slice(0, 5)).size, 5); list.forEach((k, i) => i && assert.notEqual(k, list[i - 1])); assert.deepEqual(list, buildRace(s, 10).map(r => r.track)); }
});
