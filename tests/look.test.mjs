// Visual sem tela: pés no chão, movimentos sem tranco, pálpebras, danças e rastros.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as T from '../vendor/three.js'; import { Hero, HEROES, DANCES, SHOP_SKINS } from '../js/heroes.js'; import { TRAILS } from '../js/trails.js'; import { SKINS, DANCES_MAX, TRAILS_MAX } from '../js/rules.js';
const MODES = ['idle', 'run', 'jump', 'win', 'dance', 'ko', 'pound', 'hold', 'throw', 'drive', 'shove', 'hurt'];
// ponto mais baixo das pernas, olhando cada vértice
const v = new T.Vector3();
const low = (h, parts) => { h.root.updateMatrixWorld(true); let y = 9; for (const p of parts) p.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) y = Math.min(y, v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).y); }); return y; };
const joints = h => [h.armL, h.armR, h.legL, h.legR, h.body, h.head, h.spin].flatMap(o => [o.rotation.x, o.rotation.y, o.rotation.z, o.position.x, o.position.y, o.position.z]);
let dice = 7; Math.random = () => (dice = dice * 16807 % 2147483647) / 2147483647; // sorteio fixo: o teste dá sempre o mesmo resultado
test('listas batem com as regras', () => { assert.equal(DANCES.length, DANCES_MAX + 1); assert.equal(TRAILS.length, TRAILS_MAX + 1); assert.equal(SHOP_SKINS.length, 16); assert.equal(SHOP_SKINS.at(-1).id, SKINS); });
test('todas as skins montam em todos os personagens', () => {
  for (let k = 0; k < HEROES.length; k++) for (let s = 0; s <= SKINS; s++) { const h = new Hero(k, s, { dance: s % 11 }); for (const m of MODES) h.pose(.03, m, { k: .1 }); assert.ok(joints(h).every(Number.isFinite), `${k} ${s}`); assert.ok(h.high > 2 && h.high < 4, `altura ${k} ${s} ${h.high}`); h.burn(); }
});
test('os pés nunca entram no chão', () => {
  for (const k of [0, 1, 2, 4, 6, 7, 9, 11]) for (let d = 0; d <= DANCES_MAX; d++) { const h = new Hero(k, 0, { dance: d }); for (let t = 0; t < 7; t += .04) { h.pose(.04, 'win'); const y = low(h, [h.legL, h.legR]); assert.ok(y > -.1, `${HEROES[k].name}, ${DANCES[d].name}, ${t.toFixed(2)} s: ${y.toFixed(2)}`); } }
  for (let n = 0; n < 40; n++) { const h = new Hero(n % 12, 0); for (let t = 0; t < 2; t += .016) { h.pose(.016, 'run'); const y = low(h, [h.legL, h.legR]); assert.ok(y > -.1, `${HEROES[n % 12].name} correndo: ${y.toFixed(3)}`); } }
});
test('trocar de movimento não dá tranco nem gira à toa', () => {
  for (const k of [0, 2, 3, 7]) for (let d = 0; d <= DANCES_MAX; d++) for (const after of ['idle', 'run', 'ko']) {
    const h = new Hero(k, 0, { dance: d }), dt = 1 / 60; for (let i = 0; i < 30; i++) h.pose(dt, 'idle'); for (let i = 0; i < 97 + d * 31; i++) h.pose(dt, 'win');
    let last = h.spin.position.clone(), spins = 0, [ax, ay] = [h.armL.rotation.x, h.spin.rotation.y]; for (let i = 0; i < 40; i++) { h.pose(dt, after); assert.ok(h.spin.position.distanceTo(last) < .3, `${k} ${DANCES[d].name} -> ${after}: salto de ${h.spin.position.distanceTo(last).toFixed(2)}`); last = h.spin.position.clone(); const e = h.spin.rotation.y - ay; spins += Math.abs(Math.atan2(Math.sin(e), Math.cos(e))); [ax, ay] = [h.armL.rotation.x, h.spin.rotation.y]; } assert.ok(spins < 3.3, `${k} ${DANCES[d].name}: girou ${spins}`);
  }
});
test('investida e pancada aparecem em um instante', () => {
  for (const k of [0, 2, 4]) { const h = new Hero(k, 0); for (let i = 0; i < 20; i++) h.pose(1 / 60, 'run'); for (let i = 0; i < 4; i++) h.pose(1 / 60, 'shove'); assert.ok(h.body.rotation.x > .5 && h.armL.rotation.x < -1.5 && h.armR.rotation.x < -1.5, 'inclinou'); for (let i = 0; i < 4; i++) h.pose(1 / 60, 'hurt'); assert.ok(h.body.rotation.x < -.4, 'arqueou'); for (let i = 0; i < 15; i++) h.pose(1 / 60, 'idle'); assert.ok(Math.abs(h.body.rotation.x) < .06 && h.spin.position.y < .06, 'voltou'); }
});
test('pisca de vez em quando e fica com X ao cair', () => {
  const h = new Hero(3, 0), dt = 1 / 60; let shut = 0, blinks = 0; for (let i = 0, was = 0; i < 60 * 60; i++) { h.pose(dt, 'run'); if (h.anim.seen === 1) { shut++; if (!was) blinks++; } was = h.anim.seen; } assert.ok(blinks >= 8 && blinks <= 40, blinks + ' piscadas'); assert.ok(shut * dt / blinks > .09 && shut * dt / blinks < .16);
  h.pose(dt, 'ko'); assert.equal(h.anim.seen, 2); assert.equal(h.head.children.filter(c => c.visible).length, 2); h.pose(dt, 'idle'); assert.notEqual(h.anim.seen, 2);
  const cool = new Hero(0, 0); cool.pose(dt, 'ko'); assert.equal(cool.anim.seen, 0, 'óculos escuros não mudam');
});
test('parado, as manias não tiram os pés do lugar', () => { const h = new Hero(8, 0); for (let i = 0; i < 60 * 40; i++) { h.pose(1 / 60, 'idle'); assert.ok(Math.hypot(h.spin.position.x, h.spin.position.z) < 1e-6); assert.ok(h.spin.position.y < .4 && Math.abs(h.legL.position.z) < .01); } });
