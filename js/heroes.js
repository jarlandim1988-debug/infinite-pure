// Os cinco personagens em 3D, feitos por código. Frente = +z, pés em y = 0, cerca de 2,5 de altura.
import * as T from '../vendor/three.js';

export const HEROES = [
  { name: 'Banana Ninja', trait: 'Rápido e brincalhão', plural: 'BANANAS', fem: true, color: '#ffd21f' },
  { name: 'Cacto Furioso', trait: 'Forte e explosivo', plural: 'CACTOS', color: '#5fc22e' },
  { name: 'Inventô', trait: 'Robô tecnológico', plural: 'ROBÔS', color: '#ff9a2e' },
  { name: 'Gato do Caos', trait: 'Ágil e imprevisível', plural: 'GATOS', color: '#ff7a1a' },
  { name: 'Pinguim Chefe', trait: 'Estratégico e engraçado', plural: 'PINGUINS', color: '#2f6bff' },
  { name: 'Capivara Zen', trait: 'Tranquila, nada abala', plural: 'CAPIVARAS', fem: true, color: '#b57a45' },
  { name: 'Dino Bravo', trait: 'Barulhento e corajoso', plural: 'DINOS', color: '#8a5cf0' },
  { name: 'Tubarão Radical', trait: 'Surfista e destemido', plural: 'TUBARÕES', color: '#3f97e0' },
  { name: 'Morango Rock', trait: 'Doce por fora, rock por dentro', plural: 'MORANGOS', color: '#f0304a' },
  { name: 'Galinha Pirada', trait: 'Ninguém entende, todo mundo ama', plural: 'GALINHAS', fem: true, color: '#ffffff' },
  { name: 'Panda Gamer', trait: 'Só mais uma partidinha', plural: 'PANDAS', color: '#3a3346' },
  { name: 'Sapo Rapper', trait: 'Cheio de rima e estilo', plural: 'SAPOS', color: '#9be02a' },
];
export const COLORS = ['#ffd21f', '#ff3d5a', '#38b6ff', '#2fe04f', '#c77dff', '#ff8a1f', '#ff8fd0', '#ffffff'];

const { Vector3: V, Color } = T;
const up = new V(0, 1, 0);

// Junta várias formas coloridas em uma malha só, para o celular aguentar.
export class Part {
  constructor(tint) { this.solid = []; this.glow = []; this.tint = tint; }
  add(geo, color, p = [0, 0, 0], { r = [0, 0, 0], s = 1, glow = false } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new T.Matrix4().compose(new V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), typeof s === 'number' ? new V(s, s, s) : new V(...s));
    g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const c = new Color(color); if (this.tint) this.tint(c);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    (glow ? this.glow : this.solid).push(g);
    return this;
  }
  ball(color, p, s, o) { return this.add(BALL, color, p, { ...o, s }); }
  limb(color, a, b, r, r2 = r) {
    const A = new V(...a), B = new V(...b), d = B.clone().sub(A), q = new T.Quaternion().setFromUnitVectors(up, d.clone().normalize()), e = new T.Euler().setFromQuaternion(q);
    this.add(new T.CylinderGeometry(r2, r, d.length(), 14), color, A.clone().add(B).multiplyScalar(0.5).toArray(), { r: [e.x, e.y, e.z] });
    return this.ball(color, a, r).ball(color, b, r2);
  }
  build() { return { solid: this.solid.length ? T.mergeGeometries(this.solid) : null, glow: this.glow.length ? T.mergeGeometries(this.glow) : null }; }
}
const BALL = new T.SphereGeometry(1, 20, 14);
const box = (w, h, d, r = 0.05) => new T.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const cyl = (a, b, h, n = 20, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open);
const cone = (r, h, n = 12) => new T.ConeGeometry(r, h, n);
const ring = (R, r, a = 28) => new T.TorusGeometry(R, r, 8, a);
export const G = { box, cyl, cone, ring, BALL };

const SOLID = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 });
const GLOW = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const GOLD = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.85 });
const ICE = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.15 });
const BURNT = new T.MeshStandardMaterial({ color: '#2a2430', roughness: 0.95 });
const GLASS = new T.MeshStandardMaterial({ color: '#cfeeff', transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
export const MATS = { SOLID, GLOW };

export function meshOf(built, mat = SOLID) {
  const g = new T.Group();
  if (built.solid) { const m = new T.Mesh(built.solid, mat); m.castShadow = m.receiveShadow = true; m.userData.solid = true; g.add(m); }
  if (built.glow) g.add(new T.Mesh(built.glow, GLOW));
  return g;
}

// ---------- skins ----------
const lum = c => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
const TINTS = {
  12: c => { const l = lum(c); c.set('#8a5200').lerp(new Color('#ffd84a'), Math.min(1, l * 1.7 + 0.1)); },
  17: c => { const l = lum(c); c.set('#1d2b1f').lerp(new Color(c.r > c.g * 2.5 ? '#c25a7a' : '#a9cf86'), Math.min(1, l * 1.5 + 0.12)); },
  18: c => { const l = lum(c); c.set('#0c4fa8').lerp(new Color('#dff8ff'), Math.min(1, l * 1.4 + 0.18)); },
  19: c => { const l = lum(c), warm = c.r > c.b; c.set('#1a0838').lerp(new Color(warm ? '#ff2bd0' : '#1ff4ff'), Math.min(1, l * 1.8 + 0.05)); },
  29: c => { const l = lum(c), hot = c.r > c.b * 1.6; c.set('#1f0f16').lerp(new Color(hot ? '#ff7a10' : '#6b3038'), Math.min(1, l * 1.9 + .04)); },
  30: c => { const l = lum(c); c.set(c.g > c.r ? '#2a8fd0' : '#b3287a').lerp(new Color(c.g > c.r ? '#b8f3ff' : '#ffc4e6'), Math.min(1, l * 1.5 + .1)); },
  31: c => { const l = lum(c); c.set('#0d0818').lerp(new Color('#5a3fa8'), Math.min(1, l * 1.1)); if (l > .82) c.set('#d8c8ff'); },
};
const SLOT = { 1: 'head', 2: 'head', 3: 'head', 4: 'head', 5: 'head', 6: 'eyes', 7: 'head', 8: 'eyes', 9: 'head', 10: 'head', 11: 'head', 13: 'head', 14: 'head', 16: 'head', 20: 'head', 21: 'head', 22: 'head', 23: 'head', 25: 'head', 26: 'head', 27: 'head', 28: 'head' };

// Chapéus desenhados para uma cabeça de raio 1 com o topo em y = 0.
function hat(P, skin, a) {
  const at = (x, y, z) => [a.x + x * a.r, a.y + y * a.r, (a.z ?? 0) + z * a.r];
  const s = a.r, put = (g, c, p, o = {}) => P.add(g, c, at(...p), { ...o, s: typeof o.s === 'object' ? o.s.map(v => v * s) : (o.s ?? 1) * s });
  const dome = new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  if (skin === 1) { put(dome, '#ff3d5a', [0, -.42, 0], { s: [1.08, .85, 1.08] }); put(cyl(.75, .75, .1), '#c81f3c', [0, -.36, .85], { s: [1, 1, 1.05] }); put(BALL, '#ffffff', [0, .43, 0], { s: .1 }); }
  if (skin === 2) { put(cone(.72, 1.7, 24), '#38b6ff', [0, .5, 0]); for (const [y, r] of [[-.05, .62], [.45, .4], [.85, .24]]) put(ring(r, .06), '#ffd21f', [0, y, 0], { r: [Math.PI / 2, 0, 0] }); put(BALL, '#ff3d8b', [0, 1.4, 0], { s: .24 }); }
  if (skin === 3) { put(dome, '#ffb400', [0, -.45, 0], { s: [1.12, 1.05, 1.12] }); put(cyl(1.42, 1.42, .1, 28), '#ffb400', [0, -.42, .08]); put(box(.3, .2, 2), '#ffd86b', [0, .5, 0]); }
  if (skin === 4) { put(cyl(.85, .75, 1.3, 28), '#2b2140', [0, .4, 0]); put(cyl(1.4, 1.4, .1, 28), '#2b2140', [0, -.25, 0]); put(cyl(.79, .78, .26, 28), '#ffd21f', [0, -.05, 0]); }
  if (skin === 5) { put(cyl(1.09, 1.09, .3, 28, true), '#17131f', [0, -.62, 0]); put(box(.75, .32, .1), '#dfe3f0', [0, -.62, 1.08]); put(box(.14, .8, .06), '#17131f', [-.3, -.95, -1.1], { r: [.3, 0, -.4] }); put(box(.14, .9, .06), '#17131f', [.1, -1, -1.1], { r: [.3, 0, .25] }); }
  if (skin === 7) ['#ff3d8b', '#ff7a1a', '#ffd21f', '#2fe04f', '#38b6ff', '#c77dff'].forEach((k, i) => { const q = (i - 2.2) * .42; put(cone(.26, 1.05, 8), k, [0, Math.cos(q) * 1.2 - .95, -Math.sin(q) * 1.15], { r: [-q, 0, 0] }); });
  if (skin === 9) { put(cone(.22, 1.5, 14), '#fff3c4', [0, .5, .35], { r: [.25, 0, 0] }); for (const y of [.15, .45, .75]) put(ring(.2 - y * .1, .035), '#ffb8dd', [0, y, .3 + y * .12], { r: [Math.PI / 2 + .25, 0, 0] }); ['#ff8fc7', '#8fd3ff', '#c77dff', '#ffe14a', '#ff8fc7'].forEach((k, i) => put(BALL, k, [(i - 2) * .4, -.12 - Math.abs(i - 2) * .12, -.25], { s: .34 })); }
  if (skin === 10) { put(new T.TorusGeometry(1.15, .11, 8, 24, Math.PI), '#7a4dff', [0, -.95, 0]); for (const k of [-1, 1]) put(cyl(.42, .42, .3), '#2fe04f', [k * 1.18, -.98, 0], { r: [0, 0, Math.PI / 2] }), put(cyl(.28, .28, .36), '#7a4dff', [k * 1.2, -.98, 0], { r: [0, 0, Math.PI / 2] }); }
  if (skin === 11) { put(cyl(.86, .8, .45, 24, true), '#ffd21f', [0, 0, 0]); put(ring(.82, .08), '#ffb400', [0, -.2, 0], { r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 6; i++) { const q = i / 6 * Math.PI * 2 + Math.PI / 6; put(cone(.26, .6, 4), '#ffd21f', [Math.sin(q) * .8, .42, Math.cos(q) * .8]); put(BALL, ['#ff3d5a', '#38b6ff', '#2fe04f'][i % 3], [Math.sin(q) * .87, 0, Math.cos(q) * .87], { s: .13 }); } }
  if (skin === 12) put(ring(.72, .09, 32), '#fff3a0', [0, .55, 0], { r: [Math.PI / 2, 0, 0], glow: true });
  if (skin === 13) { put(dome, '#a9b2c8', [0, -.5, 0], { s: [1.12, 1.1, 1.12] }); put(cyl(1.15, 1.15, .22, 28), '#c98a3a', [0, -.45, 0]); put(box(.18, .16, 2.2), '#c98a3a', [0, .45, 0]); for (const k of [-1, 1]) { P.limb('#fff3d6', at(k * 1.05, -.1, 0), at(k * 1.6, .1, 0), .2 * s, .17 * s); P.limb('#fff3d6', at(k * 1.6, .1, 0), at(k * 1.75, .75, 0), .17 * s, .04 * s); } }
  if (skin === 14) { put(cyl(.85, .82, .6, 28), '#ffffff', [0, 0, 0]); for (let i = 0; i < 7; i++) { const q = i / 7 * Math.PI * 2; put(BALL, '#ffffff', [Math.sin(q) * .55, .6, Math.cos(q) * .55], { s: .5 }); } put(BALL, '#ffffff', [0, .85, 0], { s: .55 }); }
  if (skin === 20) { put(dome, '#241d30', [0, -.4, 0], { s: [1.05, .95, 1.05] }); for (let i = 0; i < 3; i++) { const q = i * 2.094 + 1.047; put(box(1.9, .62, .14), '#332a42', [Math.sin(q) * .95, -.12, Math.cos(q) * .95], { r: [-.25, q, 0] }); } put(ring(1.08, .07), '#ffd21f', [0, -.4, 0], { r: [Math.PI / 2, 0, 0] }); put(BALL, '#ffffff', [0, .05, 1.16], { s: [.2, .19, .1] }); put(box(.2, .12, .1), '#ffffff', [0, -.15, 1.16]); }
  if (skin === 21) { put(cyl(1.45, 1.45, .1, 28), '#5a2fc2', [0, -.32, 0]); put(cone(.86, 1.5, 24), '#6a3bdb', [0, .42, 0]); put(cone(.36, .8, 16), '#6a3bdb', [.16, 1.3, 0], { r: [0, 0, -.5] }); put(cyl(.86, .88, .2, 28), '#ffd21f', [0, -.18, 0]); for (const [x, y, z] of [[.2, .2, .66], [-.32, .5, .42], [.08, .85, .36]]) put(new T.IcosahedronGeometry(.11, 0), '#ffe95a', [x, y, z], { glow: true }); }
  if (skin === 22) { put(cyl(1.6, 1.6, .1, 32), '#a8652c', [0, -.3, 0], { s: [1.1, 1, .85] }); for (const k of [-1, 1]) put(BALL, '#a8652c', [k * 1.62, -.16, 0], { s: [.18, .2, .75] }); put(cyl(.62, .82, .85, 24), '#b8733a', [0, .12, 0]); put(BALL, '#b8733a', [0, .52, 0], { s: [.62, .18, .62] }); put(cyl(.84, .85, .16, 24), '#4a2a14', [0, -.18, 0]); }
  if (skin === 23) { put(ring(.88, .23), '#ffffff', [0, -.32, 0], { r: [Math.PI / 2, 0, 0] }); put(cone(.88, 1.15, 24), '#e8202c', [0, .25, 0]); put(cone(.42, .95, 16), '#e8202c', [.38, .75, 0], { r: [0, 0, -1.15] }); put(BALL, '#ffffff', [.86, .82, 0], { s: .26 }); }
  if (skin === 24) put(ring(.68, .08, 32), '#fff3a0', [0, .5, 0], { r: [Math.PI / 2, 0, 0], glow: true });
  if (skin === 25) for (const k of [-1, 1]) { P.limb('#e0162b', at(k * .55, -.25, .1), at(k * .82, .25, .1), .2 * s, .15 * s); P.limb('#e0162b', at(k * .82, .25, .1), at(k * .7, .72, .1), .15 * s, .03 * s); }
  if (skin === 26) for (const k of [-1, 1]) { P.limb('#17131f', at(k * .3, -.1, .2), at(k * .62, .75, .35), .05 * s, .05 * s); put(BALL, '#ffd21f', [k * .64, .82, .37], { s: .19 }); }
  if (skin === 27) { put(cyl(.86, .92, .42, 28), '#1d2240', [0, -.28, 0]); put(box(2.1, .1, 2.1, .03), '#262c54', [0, 0, 0], { r: [0, .5, 0] }); put(BALL, '#ffd21f', [0, .08, 0], { s: .1 }); P.limb('#ffd21f', at(0, .08, 0), at(.95, .05, .5), .04 * s, .04 * s); put(cyl(.09, .13, .5), '#ffd21f', [.97, -.22, .52]); }
  if (skin === 28) for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2, x = Math.sin(q) * .95, z = Math.cos(q) * .95, k = ['#ff5a9a', '#ffffff', '#ffb01f', '#c77dff'][i % 4]; for (let j = 0; j < 5; j++) { const w = j * 1.257; put(BALL, k, [x + Math.cos(w) * .19 * Math.cos(q), -.25 + Math.sin(w) * .19, z - Math.cos(w) * .19 * Math.sin(q)], { s: .14 }); } put(BALL, '#ffd21f', [x * 1.1, -.25, z * 1.1], { s: .11 }); put(BALL, '#3fae4a', [Math.sin(q + .39) * .92, -.32, Math.cos(q + .39) * .92], { s: [.2, .09, .2] }); }
  if (skin === 16) put(ring(1.05, .16), '#ff8a1f', [0, -2.15, 0], { r: [Math.PI / 2, 0, 0], s: 1.15 });
}
// Asas nas costas: anjo, diabinho e abelha.
function wings(P, skin, y, z) {
  for (const k of [-1, 1]) {
    if (skin === 24) for (const [x, h, l] of [[.42, .25, .5], [.62, .02, .44], [.7, -.24, .34]]) P.ball('#ffffff', [k * x, y + h, z - .05], [l, .15, .07], { r: [0, 0, k * .5] });
    if (skin === 25) for (const [x, h, r] of [[.42, .18, .42], [.72, .1, .3]]) P.add(cone(r, r * 1.7, 3), '#8f0f1f', [k * x, y + h, z - .04], { r: [0, 0, k * -1.9], s: [1, 1, .16] });
    if (skin === 26) for (const [x, h, l] of [[.42, .22, .42], [.38, -.1, .3]]) P.ball('#e6f8ff', [k * x, y + h, z - .06], [l, .2, .04], { r: [0, k * .3, k * .45] });
  }
}
function eyewear(P, skin, e) {
  if (skin === 6) { for (const k of [-1, 1]) { P.add(box(.34, .25, .07, .06), '#ff3d8b', [e.x + k * e.gap, e.y, e.z + .1]); P.add(box(.27, .18, .05, .05), '#ffd21f', [e.x + k * e.gap, e.y, e.z + .14]); P.add(box(.05, .06, .5), '#ff3d8b', [e.x + k * (e.gap + .19), e.y + .04, e.z - .15]); } P.add(box(.2, .06, .06), '#ff3d8b', [e.x, e.y + .05, e.z + .1]); }
  if (skin === 8) { P.add(cyl(.17, .17, .07), '#17131f', [e.x + e.gap, e.y, e.z + .11], { r: [Math.PI / 2, 0, 0] }); P.add(box(.95, .06, .05), '#17131f', [e.x, e.y + .13, e.z + .05], { r: [0, 0, -.22] }); }
}

// ---------- partes do rosto e do corpo ----------
function eyes(P, e, { r = .13, brow = '#17131f', mad = .4, back = '#ffffff' } = {}) {
  for (const k of [-1, 1]) {
    P.ball(back, [e.x + k * e.gap, e.y, e.z], [r, r * 1.15, r * .5]);
    P.ball('#17131f', [e.x + k * e.gap * .92, e.y - .01, e.z + r * .32], [r * .62, r * .74, r * .3]);
    P.ball('#ffffff', [e.x + k * e.gap * .92 - .03, e.y + .05, e.z + r * .58], r * .17);
    if (brow) P.add(box(r * 2.5, r * .62, .08, .03), brow, [e.x + k * e.gap, e.y + r * 1.3, e.z + r * .35], { r: [0, 0, k * mad] });
  }
}
function mouth(P, x, y, z, w, h, fangs) {
  P.ball('#5c0f1c', [x, y, z], [w, h, .06]);
  P.ball('#ff5a5a', [x, y - h * .5, z + .035], [w * .55, h * .38, .045]);
  if (fangs) for (const k of [-1, 1]) { P.add(cone(.03, .1), '#ffffff', [x + k * w * .55, y + h * .55, z + .05], { r: [Math.PI, 0, 0] }); P.add(cone(.025, .07), '#ffffff', [x + k * w * .4, y - h * .55, z + .06]); }
  else P.add(box(w * 1.35, h * .32, .06, .02), '#ffffff', [x, y + h * .58, z + .03]);
}
function shoe(P, main, sole = '#ffffff', trim = '#ffffff') {
  P.add(cyl(.145, .16, .17), main, [0, -.37, 0]); P.add(ring(.145, .035), trim, [0, -.3, 0], { r: [Math.PI / 2, 0, 0] });
  P.ball(main, [0, -.48, .08], [.19, .14, .29]); P.ball(trim, [0, -.5, .25], [.165, .1, .13]);
  P.add(box(.38, .1, .62, .05), sole, [0, -.57, .08]);
  P.add(box(.2, .035, .05, .01), trim, [0, -.38, .2], { r: [.7, 0, 0] }); P.add(box(.2, .035, .05, .01), trim, [0, -.33, .15], { r: [.7, 0, 0] });
}
function fist(P, color, x, y, z, cuff, r = .17) {
  P.ball(color, [x, y, z], [r, r * .95, r]); P.ball(color, [x - Math.sign(x) * r * .5, y + r * .55, z + r * .6], r * .42);
  for (let i = 0; i < 3; i++) P.ball(color, [x + (i - 1) * r * .55, y - r * .25, z + r * .72], r * .38);
  if (cuff) P.add(ring(r * .7, r * .3), cuff, [x * .86, y + r * .95, z * .8], { r: [Math.PI / 2, 0, 0] });
}

const BUILD = [
  function banana(P, skin) {
    const bend = y => .24 * ((y - 1.55) / .9) ** 2 - .06;
    const pts = [[0, .5], [.12, .5], [.2, .6], [.33, .85], [.43, 1.2], [.45, 1.5], [.41, 1.85], [.31, 2.15], [.19, 2.35], [.13, 2.5], [.125, 2.62], [0, 2.62]].map(([x, y]) => new T.Vector2(x, y));
    const g = new T.LatheGeometry(new T.CatmullRomCurve3(pts.map(p => new V(p.x, p.y, 0))).getPoints(40).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 26);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), q = Math.atan2(z, x), k = 1 + .035 * Math.cos(q * 5); pos.setXYZ(i, x * k + bend(pos.getY(i)), pos.getY(i), z * k); }
    g.computeVertexNormals();
    P.body.add(g, '#ffcf1a'); P.body.add(cyl(.145, .135, .2, 8), '#6b3a1c', [bend(2.62), 2.66, 0], { r: [0, 0, -.35] }); P.body.ball('#6b3a1c', [bend(.5), .5, 0], [.14, .09, .14]);
    const e = { x: bend(1.85), y: 1.85, z: .4, gap: .17 };
    if (SLOT[skin] === 'eyes') eyes(P.body, e, { brow: null });
    else { for (const k of [-1, 1]) { P.body.add(box(.33, .25, .08, .07), '#17131f', [e.x + k * .19, e.y, .44]); P.body.add(box(.1, .04, .02, .01), '#6a6478', [e.x + k * .19 - .06, e.y + .06, .485], { r: [0, 0, .5] }); P.body.add(box(.05, .07, .5), '#17131f', [e.x + k * .39, e.y + .05, .2]); } P.body.add(box(.16, .06, .06), '#17131f', [e.x, e.y + .06, .44]); }
    mouth(P.body, bend(1.52), 1.52, .43, .2, .14);
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb('#ffcf1a', [0, 0, 0], [k * .2, -.22, 0], .08); A.limb('#ffcf1a', [k * .2, -.22, 0], [k * .22, -.42, .1], .075); fist(A, '#ffffff', k * .23, -.56, .13, '#ffffff', .19); }
    for (const L of [P.legL, P.legR]) { L.limb('#ffcf1a', [0, .05, 0], [0, -.35, 0], .085); shoe(L, '#e8202c'); }
    return { arm: [.4, 1.3], leg: .17, hat: { x: bend(2.2), y: 2.36, r: .33 }, eye: e };
  },
  function cactus(P, skin) {
    const g = new T.CapsuleGeometry(.47, .95, 10, 40), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), k = 1 + .055 * Math.cos(Math.atan2(z, x) * 10); pos.setXYZ(i, x * k, pos.getY(i) + 1.42, z * k); }
    g.computeVertexNormals(); P.body.add(g, '#55b522');
    const spike = (q, y, r = .47) => { const n = new V(Math.sin(q), .15, Math.cos(q)).normalize(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, n)); P.body.add(cone(.05, .2, 8), '#ffe88a', [Math.sin(q) * r, y, Math.cos(q) * r], { r: [e.x, e.y, e.z] }); };
    for (const [q, y] of [[1.4, 1.75], [1.9, 1.35], [-1.4, 1.7], [-1.9, 1.3], [2.6, 1.8], [3.3, 1.25], [-2.6, 1.6], [.75, 1.1], [-.7, 1.15], [1.5, 1.1], [-1.55, 1.05]]) spike(q, y);
    if (SLOT[skin] !== 'head') {
      P.body.add(cone(.06, .26, 8), '#ffe88a', [0, 2.46, 0]); for (const k of [-1, 1]) P.body.add(cone(.05, .2, 8), '#ffe88a', [k * .28, 2.3, 0], { r: [0, 0, -k * .7] });
      P.body.add(cyl(.485, .51, .2, 28, true), '#e8202c', [0, 2.0, 0]); P.body.add(ring(.5, .03), '#c4141f', [0, 1.9, 0], { r: [Math.PI / 2, 0, 0] });
      P.body.ball('#e8202c', [-.15, 2, -.52], .1); P.body.add(box(.16, .5, .06), '#e8202c', [-.35, 1.8, -.58], { r: [.1, 0, -.7] }); P.body.add(box(.14, .4, .06), '#e8202c', [-.12, 1.75, -.6], { r: [.1, 0, -.15] });
    }
    const e = { x: 0, y: 1.72, z: .46, gap: .18 };
    eyes(P.body, e, { r: .12, mad: .45 }); mouth(P.body, 0, 1.4, .48, .19, .15);
    P.body.add(cyl(.5, .5, .15, 28), '#6b3a1c', [0, .95, 0]); P.body.add(box(.26, .2, .08), '#ffd27a', [0, .95, .5]); P.body.add(box(.14, .09, .08), '#6b3a1c', [0, .95, .52]);
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb('#55b522', [0, 0, 0], [k * .24, -.2, 0], .13); A.limb('#6b3a1c', [k * .24, -.2, 0], [k * .24, -.36, .1], .15); fist(A, '#66c92f', k * .24, -.52, .16, null, .2); A.add(cone(.04, .16, 8), '#ffe88a', [k * .3, 0, 0], { r: [0, 0, -k * 1] }); }
    for (const L of [P.legL, P.legR]) { L.limb('#4aa31c', [0, .05, 0], [0, -.35, 0], .15); shoe(L, '#5a341c', '#ead9b0', '#7a4a28'); }
    return { arm: [.45, 1.38], leg: .23, hat: { x: 0, y: 2.36, r: .46 }, eye: e };
  },
  function robot(P, skin) {
    const w = '#f1f1f4', d = '#2a2a33', o = '#ff9320';
    P.body.add(box(.82, .52, .5, .14), w, [0, 1.12, 0]); P.body.add(box(.26, .24, .08), o, [0, 1.22, .24]); for (const k of [-1, 1]) P.body.add(box(.08, .36, .06), o, [k * .3, 1.12, .24]);
    P.body.add(cyl(.24, .2, .2), d, [0, .82, 0]); P.body.add(box(.5, .2, .36, .08), d, [0, .7, 0]); P.body.add(cyl(.12, .12, .2), d, [0, 1.42, 0]);
    P.head.add(box(1.12, .8, .74, .2), w, [0, .42, 0]); P.head.add(box(.94, .58, .08, .1), '#10121c', [0, .42, .35]); P.head.add(box(.3, .5, .06, .08), o, [0, .42, -.36]);
    for (const k of [-1, 1]) { P.head.add(cyl(.2, .2, .14), d, [k * .58, .42, 0], { r: [0, 0, Math.PI / 2] }); P.head.add(cyl(.17, .17, .18), o, [k * .62, .42, 0], { r: [0, 0, Math.PI / 2] }); for (const j of [-1, 1]) P.head.add(box(.17, .055, .03, .02), '#3df0ff', [k * .22 + j * .055, .44, .4], { r: [0, 0, -j * .95], glow: true }); }
    if (SLOT[skin] !== 'head') { P.head.add(cyl(.05, .09, .16), d, [0, .88, 0]); P.head.ball('#ffd23a', [0, 1.08, 0], .15, { glow: true }); P.head.add(cyl(.08, .08, .08), '#8a6a3a', [0, .96, 0]); }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.ball(w, [0, 0, 0], .16); A.add(ring(.15, .035), o, [k * .04, 0, 0], { r: [0, Math.PI / 2, 0] }); A.limb(d, [k * .05, -.05, 0], [k * .22, -.22, 0], .07); A.limb(w, [k * .22, -.24, 0], [k * .23, -.4, .08], .12, .13); fist(A, d, k * .23, -.56, .12, o, .16); }
    for (const L of [P.legL, P.legR]) { L.limb(d, [0, .05, 0], [0, -.2, 0], .09); L.add(box(.24, .22, .26, .07), w, [0, -.12, .01]); shoe(L, w, d, o); }
    return { arm: [.47, 1.28], leg: .2, neck: 1.46, hat: { x: 0, y: .82, r: .46 }, eye: { x: 0, y: .46, z: .4, gap: .22 } };
  },
  function cat(P, skin) {
    const f = '#ff7d1f', d = '#2b2630', r = '#d61f26';
    P.body.limb(d, [0, .85, 0], [0, 1.12, 0], .34, .31); P.body.add(ring(.27, .1), '#3a3340', [0, 1.36, -.03], { r: [Math.PI / 2 - .2, 0, 0] }); P.body.add(box(.035, .5, .04, .01), '#d8d8e0', [0, 1.03, .33]); for (const k of [-1, 1]) { P.body.add(box(.035, .26, .03, .01), r, [k * .12, 1.2, .32]); P.body.add(box(.16, .14, .05), '#3a3340', [k * .18, .88, .3]); }
    P.body.add(ring(.32, .06), r, [0, .74, 0], { r: [Math.PI / 2, 0, 0] });
    const tail = new T.CatmullRomCurve3([[0, .75, -.28], [.25, .68, -.55], [.62, .72, -.6], [.82, .95, -.55], [.76, 1.15, -.5]].map(p => new V(...p)));
    P.body.add(new T.TubeGeometry(tail, 18, .085, 10), f); P.body.ball('#ffb066', [.76, 1.16, -.5], .1);
    P.head.ball(f, [0, .4, 0], [.6, .5, .5]);
    for (const k of [-1, 1]) {
      P.head.add(cone(.23, .46, 4), f, [k * .36, .9, 0], { r: [0, Math.PI / 4, -k * .3], s: [1, 1, .7] }); P.head.add(cone(.13, .3, 4), '#a3202c', [k * .35, .87, .09], { r: [.1, Math.PI / 4, -k * .3], s: [1, 1, .5] });
      for (const [y, l] of [[.42, .2], [.27, .24], [.14, .2]]) P.head.add(cone(.1, l, 6), f, [k * .62, y, 0], { r: [0, 0, -k * (1.75 - y * .3)] });
      P.head.ball('#fff1e0', [k * .11, .22, .42], [.15, .12, .13]);
      for (const y of [.2, .26]) P.head.add(cyl(.008, .008, .38, 5), '#ffffff', [k * .42, y, .42], { r: [0, k * .3, Math.PI / 2 + k * (y - .23) * 4] });
    }
    P.head.ball('#ff5a6a', [0, .3, .54], [.055, .04, .04]);
    const e = { x: 0, y: .47, z: .44, gap: .22 };
    eyes(P.head, e, { r: .14, mad: .42, brow: '#a8420a' }); mouth(P.head, 0, .1, .49, .17, .11, true);
    if (!SLOT[skin]) { for (const k of [-1, 1]) { P.head.add(box(.36, .2, .08, .06), '#17131f', [k * .21, .78, .33], { r: [-.65, 0, 0] }); P.head.add(box(.05, .06, .6), '#17131f', [k * .45, .7, .05], { r: [-.2, 0, 0] }); } P.head.add(box(.14, .05, .05), '#17131f', [0, .8, .35]); }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb(d, [0, 0, 0], [k * .2, -.22, 0], .12); A.limb(d, [k * .2, -.22, 0], [k * .22, -.36, .08], .12); fist(A, '#e8202c', k * .22, -.52, .12, r, .175); }
    for (const L of [P.legL, P.legR]) { L.limb('#3a2a30', [0, .05, 0], [0, -.32, 0], .14); shoe(L, '#d61f26'); }
    return { arm: [.33, 1.22], leg: .19, neck: 1.42, hat: { x: 0, y: .88, r: .5 }, eye: e };
  },
  function penguin(P, skin) {
    const b = '#24222b';
    P.body.ball(b, [0, 1.05, 0], [.64, .74, .56]); P.body.limb(b, [0, 1.3, 0], [0, 1.85, 0], .5, .44);
    P.body.ball('#fbf7f7', [0, .98, .17], [.51, .62, .46]); for (const k of [-1, 1]) P.body.ball('#fbf7f7', [k * .15, 1.8, .16], [.23, .25, .31]); P.body.ball('#fbf7f7', [0, 1.62, .18], [.3, .22, .32]);
    const e = { x: 0, y: 1.84, z: .44, gap: .16 };
    eyes(P.body, e, { r: .1, mad: .5 }); P.body.add(cone(.17, .3, 16), '#ffa61a', [0, 1.66, .56], { r: [Math.PI / 2 + .1, 0, 0], s: [1.35, 1, .6] });
    if (SLOT[skin] !== 'head') { P.body.add(new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#1f4fe0', [0, 1.98, -.02], { s: [.49, .42, .49] }); P.body.add(cyl(.495, .495, .1, 28), '#173fbd', [0, 1.99, -.02]); P.body.add(cyl(.38, .38, .06, 24), '#1f4fe0', [-.1, 1.99, -.55], { s: [1, 1, 1.1] }); P.body.ball('#1f4fe0', [0, 2.41, -.02], .05); }
    for (let i = 0; i < 26; i++) { const q = i / 26 * Math.PI * 2, front = (1 + Math.cos(q)) / 2; P.body.add(ring(.062, .024, 10), '#ffc21a', [Math.sin(q) * .54, 1.5 - front * .16, Math.cos(q) * (.5 + front * .08)], { r: [i % 2 ? Math.PI / 2 : .2, q + Math.PI / 2, 0] }); }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.ball(b, [k * .1, -.3, .02], [.12, .4, .2], { r: [0, 0, k * .25] }); A.ball(b, [k * .2, -.62, .05], [.09, .15, .14]); }
    for (const L of [P.legL, P.legR]) { L.limb('#ffa61a', [0, -.1, 0], [0, -.45, 0], .1); for (const j of [-1, 0, 1]) L.ball('#ffa61a', [j * .11, -.53, .16 - Math.abs(j) * .04], [.1, .09, .22]); }
    return { arm: [.55, 1.38], leg: .27, hat: { x: 0, y: 2.27, r: .45 }, eye: e };
  },
  function capybara(P, skin) {
    const c = '#b0743e', l = '#d09a62', d = '#4a2c1c';
    P.body.ball(c, [0, 1.02, 0], [.5, .5, .43]); P.body.ball(l, [0, .96, .1], [.36, .4, .38]); P.body.add(ring(.33, .1), '#3fc4c9', [0, 1.38, 0], { r: [Math.PI / 2, 0, 0], s: [1, 1, 1] }); P.body.add(box(.2, .5, .08, .04), '#3fc4c9', [.22, 1.14, .4], { r: [-.2, 0, .06] }); P.body.add(box(.21, .07, .09, .02), '#ffffff', [.21, .98, .43], { r: [-.2, 0, .06] });
    P.head.add(box(.86, .7, .8, .3), c, [0, .42, -.02]); P.head.add(box(.66, .46, .56, .21), l, [0, .3, .4]); P.head.add(box(.34, .16, .08, .06), d, [0, .45, .67]); for (const k of [-1, 1]) { P.head.ball('#1c100c', [k * .08, .45, .72], [.035, .045, .02]); P.head.ball(c, [k * .34, .78, -.12], [.12, .13, .08]); P.head.ball(d, [k * .34, .78, -.07], [.07, .08, .05]); }
    P.head.add(box(.26, .035, .04, .015), d, [0, .2, .68]); P.head.add(box(.035, .1, .04, .015), d, [0, .28, .68]); P.head.add(box(.13, .1, .05, .02), '#ffffff', [0, .14, .66]);
    const e = { x: 0, y: .58, z: .36, gap: .27 }; eyes(P.head, e, { r: .11, brow: null }); for (const k of [-1, 1]) P.head.ball(c, [k * .27, .635, .385], [.13, .075, .085]); // pálpebra pesada
    if (SLOT[skin] !== 'head') { P.head.ball('#ff9a1f', [0, .92, .02], [.2, .18, .2]); P.head.add(cone(.05, .1, 6), '#6b4a20', [0, 1.12, .02]); P.head.ball('#4fc04a', [.1, 1.12, .02], [.13, .03, .07], { r: [0, 0, .3] }); }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb(c, [0, 0, 0], [k * .2, -.36, .04], .13, .11); fist(A, d, k * .22, -.5, .08, null, .14); }
    for (const L of [P.legL, P.legR]) { L.limb(c, [0, .05, 0], [0, -.42, 0], .15); L.add(box(.36, .1, .56, .05), '#3fc4c9', [0, -.57, .08]); L.ball(d, [0, -.48, .1], [.15, .1, .22]); L.add(box(.36, .07, .14, .03), '#ffffff', [0, -.42, .12]); }
    return { arm: [.44, 1.24], leg: .21, neck: 1.42, hat: { x: 0, y: .8, r: .46 }, eye: e };
  },
  function dino(P, skin) {
    const c = '#8250ee', l = '#ffd98a', o = '#ff8a24';
    P.body.ball(c, [0, 1.02, 0], [.52, .56, .48]); P.body.ball(l, [0, .96, .13], [.38, .46, .4]); for (const y of [.74, .92, 1.1]) P.body.add(box(.5 - Math.abs(y - .92) * .8, .03, .04, .01), '#e0ae58', [0, y, .515 - Math.abs(y - .95) * .16]);
    let a = [0, .85, -.35]; [[0, .62, -.72, .24], [.06, .5, -1.05, .17], [.16, .56, -1.32, .09]].reduce((r, [x, y, z, w]) => { P.body.limb(c, a, [x, y, z], r, w); a = [x, y, z]; return w; }, .33); for (const [y, z, r] of [[1.35, -.44, .16], [1.08, -.52, .19], [.88, -.74, .15], [.74, -1.02, .11]]) P.body.add(cone(r, r * 2, 4), o, [0, y, z], { r: [-1.1, 0, 0], s: [.45, 1, 1] });
    P.head.ball(c, [0, .46, -.04], [.52, .46, .48]); P.head.add(box(.78, .36, .66, .17), c, [0, .4, .38]); P.head.add(box(.7, .2, .58, .1), '#6a3bd0', [0, .13, .32]); P.head.add(box(.6, .08, .5, .03), '#c2243c', [0, .22, .36]);
    for (const k of [-1, 1]) { P.head.ball('#3b1c80', [k * .15, .51, .7], [.05, .04, .03]); for (const [x, z] of [[.3, .62], [.33, .42], [.13, .69]]) P.head.add(cone(.05, .13, 6), '#ffffff', [k * x, .2, z], { r: [Math.PI, 0, 0] }); }
    for (const [y, z, r] of [[.93, -.02, .16], [.8, -.32, .17], [.5, -.5, .16]]) if (SLOT[skin] !== 'head' || y < .7) P.head.add(cone(r, r * 2, 4), o, [0, y, z], { r: [y > .9 ? -.1 : y > .6 ? -.7 : -1.4, 0, 0], s: [.45, 1, 1] });
    const e = { x: 0, y: .72, z: .33, gap: .25 }; eyes(P.head, e, { r: .14, mad: .4, brow: '#4a22a8' });
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb(c, [0, 0, 0], [k * .16, -.24, .1], .11); fist(A, c, k * .19, -.36, .16, null, .14); for (let i = 0; i < 3; i++) A.add(cone(.03, .1, 6), '#ffffff', [k * .19 + (i - 1) * .08, -.42, .3], { r: [1.7, 0, 0] }); }
    for (const L of [P.legL, P.legR]) { L.limb(c, [0, .05, 0], [0, -.4, 0], .19, .15); L.ball(c, [0, -.5, .1], [.21, .13, .3]); for (const j of [-1, 0, 1]) L.add(cone(.045, .13, 6), '#ffffff', [j * .11, -.54, .38], { r: [Math.PI / 2, 0, 0] }); }
    return { arm: [.45, 1.26], leg: .25, neck: 1.4, hat: { x: 0, y: .9, r: .48 }, eye: e };
  },
  function shark(P, skin) {
    const c = '#3b8fdc', w = '#f6fbff', g = new T.LatheGeometry(new T.CatmullRomCurve3([[0, .52], [.3, .56], [.47, .85], [.52, 1.25], [.5, 1.7], [.4, 2.1], [.2, 2.42], [0, 2.56]].map(([x, y]) => new V(x, y, 0))).getPoints(36).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 28);
    P.body.add(g, c); P.body.ball(w, [0, 1.18, .12], [.41, .6, .44]);
    P.body.add(cone(.3, .62, 4), '#2c74bb', [0, 1.6, -.6], { r: [-.95, 0, 0], s: [.28, 1, 1] }); for (const k of [-1, 1]) { P.body.add(cone(.2, .56, 4), '#2c74bb', [0, .92 + k * .22, -.72], { r: [k > 0 ? -.6 : -2.4, 0, 0], s: [.3, 1, 1] }); for (let i = 0; i < 3; i++) P.body.add(box(.03, .17, .03, .01), '#2468a8', [k * (.47 - i * .012), 1.42, .22 - i * .09], { r: [0, k * .9, 0] }); }
    P.body.ball('#5c0f1c', [0, 1.52, .43], [.31, .17, .12]); P.body.ball('#ff5a6a', [0, 1.45, .51], [.18, .07, .06]); for (let i = -3; i <= 3; i++) { const x = i * .083, z = .535 - x * x * .55; P.body.add(cone(.045, .12, 4), '#ffffff', [x, 1.635 - x * x * .5, z], { r: [Math.PI, 0, 0] }); if (Math.abs(i) < 3) P.body.add(cone(.04, .1, 4), '#ffffff', [x, 1.41 + x * x * .6, z + .015]); }
    P.body.add(cyl(.51, .44, .42, 28), '#ff7a24', [0, .8, 0]); P.body.add(ring(.505, .035), '#ffffff', [0, 1.01, 0], { r: [Math.PI / 2, 0, 0] }); for (const q of [-.6, .5, 1.6, -1.8, 2.9]) for (let j = 0; j < 5; j++) P.body.ball('#ffe14a', [Math.sin(q + Math.cos(j * 1.257) * .13) * .49, .82 + Math.sin(j * 1.257) * .07, Math.cos(q + Math.cos(j * 1.257) * .13) * .49], .04);
    const e = { x: 0, y: 1.96, z: .37, gap: .19 }; eyes(P.body, e, { r: .12, mad: .45, brow: '#1f5a96' });
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.ball(c, [k * .12, -.26, .02], [.11, .36, .2], { r: [0, 0, k * .4] }); A.add(cone(.17, .36, 4), c, [k * .27, -.58, .02], { r: [0, 0, Math.PI + k * .45], s: [.6, 1, 1] }); }
    for (const L of [P.legL, P.legR]) { L.limb('#ff7a24', [0, .05, 0], [0, -.14, 0], .19); L.limb(c, [0, -.14, 0], [0, -.42, 0], .13); L.ball(c, [0, -.51, .12], [.18, .11, .3]); }
    return { arm: [.5, 1.36], leg: .23, hat: { x: 0, y: 2.34, r: .42 }, eye: e };
  },
  function strawberry(P, skin) {
    const g = new T.LatheGeometry(new T.CatmullRomCurve3([[0, .5], [.17, .55], [.36, .85], [.55, 1.3], [.64, 1.72], [.55, 2.02], [.3, 2.16], [0, 2.18]].map(([x, y]) => new V(x, y, 0))).getPoints(36).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 30); P.body.add(g, '#ee2743');
    const rad = y => y < .85 ? .17 + (y - .55) * .63 : y < 1.3 ? .36 + (y - .85) * .42 : y < 1.72 ? .55 + (y - 1.3) * .21 : .64 - (y - 1.72) * .3;
    for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) { const y = .8 + r * .22, q = i / 9 * 6.283 + (r % 2) * .35; if (Math.cos(q) > .55 && y > 1.25 && y < 1.98) continue; P.body.ball('#ffe27a', [Math.sin(q) * rad(y), y, Math.cos(q) * rad(y)], [.03, .045, .03]); }
    const top = SLOT[skin] === 'head' ? .7 : 1; for (let i = 0; i < 8; i++) { const q = i / 8 * 6.283; P.body.add(cone(.17, .62 * top, 5), i % 2 ? '#3fb54a' : '#2f9a3c', [Math.sin(q) * .3, 2.15 - .02 * i % 2, Math.cos(q) * .3], { r: [Math.cos(q) * 1.75, 0, -Math.sin(q) * 1.75], s: [1, 1, .35] }); } if (SLOT[skin] !== 'head') { P.body.limb('#3f8f35', [0, 2.15, 0], [.1, 2.46, 0], .07, .05); for (const [x, z, k] of [[-.12, .1, -.5], [.05, .16, .1], [.18, 0, .6]]) P.body.add(cone(.09, .42, 5), '#4cc95a', [x, 2.36, z], { r: [0, 0, -k] }); }
    const e = { x: 0, y: 1.72, z: .59, gap: .2 }; eyes(P.body, e, { r: .13, mad: .38 }); mouth(P.body, 0, 1.42, .555, .21, .14); P.body.ball('#ff7a8a', [.03, 1.3, .63], [.09, .13, .05]);
    for (let i = 0; i < 14; i++) { const q = i / 14 * 6.283; P.body.ball('#dfe3ee', [Math.sin(q) * .46, 1.0, Math.cos(q) * .46], .04); } P.body.add(cyl(.455, .425, .15, 28), '#1b1722', [0, 1.0, 0]);
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb('#ee2743', [0, 0, 0], [k * .2, -.24, 0], .08); A.limb('#ee2743', [k * .2, -.24, 0], [k * .22, -.4, .08], .075); A.add(cyl(.12, .12, .14, 16), '#1b1722', [k * .22, -.4, .08]); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283; A.add(cone(.03, .09, 6), '#dfe3ee', [k * .22 + Math.sin(q) * .14, -.4, .08 + Math.cos(q) * .14], { r: [Math.PI / 2 * Math.cos(q), 0, -Math.PI / 2 * Math.sin(q)] }); } fist(A, '#ffffff', k * .23, -.57, .13, null, .17); }
    for (const L of [P.legL, P.legR]) { L.limb('#1b1722', [0, .05, 0], [0, -.35, 0], .1); shoe(L, '#1b1722', '#ee2743', '#8a90a6'); }
    return { arm: [.55, 1.42], leg: .19, hat: { x: 0, y: 2.24, r: .47 }, eye: e };
  },
  function chicken(P, skin) {
    const w = '#fdfbf5', r = '#e8202c';
    P.body.ball(w, [0, 1.05, 0], [.6, .6, .6]); P.body.limb(w, [0, 1.3, .04], [0, 1.88, .08], .44, .36); for (const [x, y, z] of [[0, 1.42, -.62], [-.18, 1.34, -.6], [.18, 1.34, -.6]]) P.body.ball(w, [x, y, z], [.1, .36, .13], { r: [-.7, 0, -x * 1.6] }); for (const k of [-1, 0, 1]) P.body.ball('#efe6d2', [k * .2, 1.0 - Math.abs(k) * .04, .52], [.12, .1, .1]);
    if (SLOT[skin] !== 'head') for (const [z, y, s] of [[.24, 2.24, .13], [.06, 2.32, .16], [-.13, 2.25, .13]]) P.body.ball(r, [0, y, z], [.07, s, s]);
    P.body.add(cone(.14, .3, 4), '#ffa61a', [0, 1.8, .52], { r: [Math.PI / 2 + .12, 0, 0], s: [1.3, 1, .7] }); P.body.add(cone(.1, .2, 4), '#e8860a', [0, 1.7, .46], { r: [Math.PI / 2 + .45, 0, 0], s: [1.2, 1, .5] }); for (const k of [-1, 1]) P.body.ball(r, [k * .06, 1.58, .46], [.06, .12, .05]);
    const e = { x: 0, y: 1.97, z: .36, gap: .16 }; for (const [k, s, dx, dy] of [[-1, .17, .05, -.04], [1, .12, -.03, .04]]) { P.body.ball('#ffffff', [k * .16, 1.98, .37], [s, s, s * .5]); P.body.ball('#17131f', [k * .16 + dx, 1.98 + dy, .37 + s * .4], s * .34); P.body.add(ring(s * .97, .018, 24), '#17131f', [k * .16, 1.98, .375]); } // um olho de cada tamanho
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.ball(w, [k * .1, -.24, 0], [.1, .34, .23], { r: [0, 0, k * .3] }); for (const j of [-1, 0, 1]) A.ball('#f1e9d6', [k * .2, -.5 + Math.abs(j) * .05, j * .12], [.06, .15, .08], { r: [0, 0, k * .3] }); }
    for (const L of [P.legL, P.legR]) { L.limb('#ffa61a', [0, 0, 0], [0, -.5, 0], .055); L.ball('#ffa61a', [0, -.5, 0], .07); for (const q of [-.55, 0, .55]) L.limb('#ffa61a', [0, -.56, 0], [Math.sin(q) * .3, -.57, Math.cos(q) * .3], .05, .035); L.limb('#ffa61a', [0, -.56, 0], [0, -.57, -.17], .05, .03); }
    return { arm: [.52, 1.36], leg: .22, hat: { x: 0, y: 2.24, r: .38, z: .06 }, eye: e };
  },
  function panda(P, skin) {
    const w = '#fbfaf8', d = '#241f2c', n = '#22e6c8', m = '#8b4dff';
    P.body.ball(w, [0, .92, 0], [.42, .38, .37]); P.body.limb(m, [0, .98, 0], [0, 1.2, 0], .41, .34); P.body.add(ring(.41, .035), n, [0, .9, 0], { r: [Math.PI / 2, 0, 0] }); P.body.add(box(.34, .2, .05, .08), d, [0, 1.12, .385]); P.body.add(box(.1, .03, .04, .01), '#ffffff', [-.09, 1.12, .415]); P.body.add(box(.03, .1, .04, .01), '#ffffff', [-.09, 1.12, .415]); P.body.ball('#ff4b7a', [.07, 1.1, .41], .025); P.body.ball(n, [.12, 1.15, .41], .025); P.body.ball(d, [0, .84, -.4], .1);
    P.head.ball(w, [0, .42, 0], [.6, .5, .52]); for (const k of [-1, 1]) { P.head.ball(d, [k * .43, .82, -.04], [.18, .18, .11]); P.head.ball(d, [k * .23, .45, .4], [.17, .2, .11], { r: [0, 0, k * -.5] }); } P.head.ball(w, [0, .25, .43], [.2, .15, .13]); P.head.ball(d, [0, .32, .56], [.075, .05, .04]);
    const e = { x: 0, y: .48, z: .485, gap: .22 }; eyes(P.head, e, { r: .1, brow: null }); mouth(P.head, 0, .18, .5, .1, .06);
    if (SLOT[skin] !== 'head') { P.head.add(new T.TorusGeometry(.63, .06, 8, 28, Math.PI), d, [0, .42, 0]); for (const k of [-1, 1]) { P.head.add(cyl(.2, .2, .16), d, [k * .63, .42, 0], { r: [0, 0, Math.PI / 2] }); P.head.add(ring(.14, .03), n, [k * .72, .42, 0], { r: [0, Math.PI / 2, 0], glow: true }); } P.head.limb(d, [-.62, .3, .1], [-.36, .1, .5], .025); P.head.ball(n, [-.34, .1, .52], .05, { glow: true }); }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb(m, [0, 0, 0], [k * .12, -.12, 0], .14, .13); A.limb(d, [k * .12, -.12, 0], [k * .22, -.38, .06], .12); fist(A, d, k * .22, -.5, .1, n, .16); }
    for (const L of [P.legL, P.legR]) { L.limb(d, [0, .05, 0], [0, -.34, 0], .15); shoe(L, m, '#ffffff', n); }
    return { arm: [.36, 1.22], leg: .2, neck: 1.36, hat: { x: 0, y: .88, r: .48 }, eye: e };
  },
  function frog(P, skin) {
    const c = '#8fdc1f', l = '#f2f7b8', j = '#e8202c', y = '#ffc21a';
    P.body.limb(j, [0, .86, 0], [0, 1.16, 0], .37, .33); P.body.add(box(.05, .5, .04, .01), '#ffffff', [0, 1.04, .37]); for (const k of [-1, 1]) P.body.add(box(.05, .46, .3, .02), '#ffffff', [k * .335, 1.04, 0]); P.body.add(ring(.3, .07), '#b8141f', [0, 1.36, 0], { r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 22; i++) { const q = i / 22 * 6.283, f = (1 + Math.cos(q)) / 2; P.body.add(ring(.055, .021, 10), y, [Math.sin(q) * .36, 1.34 - f * .24, Math.cos(q) * (.33 + f * .08)], { r: [i % 2 ? Math.PI / 2 : .2, q + Math.PI / 2, 0] }); } P.body.add(cyl(.12, .12, .05, 20), y, [0, 1.0, .42], { r: [Math.PI / 2, 0, 0] });
    P.head.ball(c, [0, .34, 0], [.68, .4, .52]); P.head.ball(l, [0, .2, .1], [.56, .26, .45]); for (const k of [-1, 1]) { P.head.ball(c, [k * .34, .68, .08], [.23, .23, .22]); P.head.ball('#5fa80f', [k * .07, .46, .5], [.025, .02, .02]); }
    P.head.ball('#6b1220', [0, .27, .43], [.42, .07, .12]); P.head.add(box(.17, .07, .04, .02), y, [.13, .3, .545], { r: [0, .2, 0] }); // dente de ouro
    const e = { x: 0, y: .7, z: .25, gap: .34 }; eyes(P.head, e, { r: .16, brow: null }); for (const k of [-1, 1]) P.head.ball(c, [k * .34, .79, .25], [.18, .08, .11]);
    if (!SLOT[skin]) { for (const k of [-1, 1]) { P.head.add(box(.36, .22, .06, .05), '#17131f', [k * .34, .66, .36]); P.head.add(box(.4, .05, .07, .02), y, [k * .34, .77, .365]); } P.head.add(box(.32, .05, .06, .02), y, [0, .74, .36]); }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb(j, [0, 0, 0], [k * .2, -.22, 0], .12); A.limb(j, [k * .2, -.22, 0], [k * .22, -.36, .08], .12); A.add(ring(.1, .03), '#ffffff', [k * .22, -.38, .08], { r: [Math.PI / 2, 0, 0] }); fist(A, c, k * .22, -.52, .12, null, .16); }
    for (const L of [P.legL, P.legR]) { L.limb(j, [0, .05, 0], [0, -.32, 0], .15); L.add(box(.04, .36, .2, .01), '#ffffff', [.14, -.14, 0]); shoe(L, '#ffffff', j, y); }
    return { arm: [.35, 1.22], leg: .2, neck: 1.36, hat: { x: 0, y: .84, r: .46, z: -.04 }, eye: e };
  },
];

const cache = new Map();
function plan(kind, skin) {
  const key = kind + ':' + skin;
  if (!cache.has(key)) {
    const P = Object.fromEntries(['body', 'head', 'armL', 'armR', 'legL', 'legR'].map(k => [k, new Part(TINTS[skin])]));
    const info = BUILD[kind](P, skin), top = info.neck ? P.head : P.body;
    if (skin) { hat(top, skin, info.hat); eyewear(top, skin, info.eye); wings(P.body, skin, info.arm[1] - .08, [-.42, -.5, -.3, -.33, -.55, -.42, -.48, -.5, -.55, -.55, -.38, -.38][kind]); }
    cache.set(key, { info, ...Object.fromEntries(Object.entries(P).map(([k, p]) => [k, p.build()])) });
  }
  return cache.get(key);
}
const capeGeo = () => { const g = new T.PlaneGeometry(1.1, 1.35, 8, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i) * (1 + (.6 - y) * .35); p.setXYZ(i, x, y - .67, Math.cos(x * 3) * .1 - (.67 - y) * .22); } g.computeVertexNormals(); return g; };
let cape, dizzy;

export class Hero {
  constructor(kind, skin = 0) {
    this.kind = kind in BUILD ? kind : 0; skin = Number.isInteger(skin) ? skin : 0; this.skin = skin;
    const b = plan(this.kind, skin), i = b.info, mat = skin === 12 ? GOLD : skin === 18 ? ICE : SOLID;
    this.root = new T.Group(); this.spin = new T.Group(); this.body = new T.Group(); this.root.add(this.spin); this.spin.add(this.body);
    this.body.add(meshOf(b.body, mat));
    this.head = new T.Group(); this.head.position.y = i.neck ?? 0; this.head.add(meshOf(b.head, mat)); this.body.add(this.head);
    const joint = (built, x, y) => { const g = new T.Group(); g.position.set(x, y, 0); g.add(meshOf(built, mat)); return g; };
    this.armL = joint(b.armL, -i.arm[0], i.arm[1]); this.armR = joint(b.armR, i.arm[0], i.arm[1]); this.body.add(this.armL, this.armR);
    this.legL = joint(b.legL, -i.leg, .62); this.legR = joint(b.legR, i.leg, .62); this.spin.add(this.legL, this.legR);
    if (skin === 15) { cape ??= [capeGeo(), new T.MeshStandardMaterial({ color: '#e8202c', side: T.DoubleSide, roughness: .7 })]; this.cape = new T.Mesh(...cape); this.cape.castShadow = true; this.cape.position.set(0, i.arm[1] + .14, [-.4, -.46, -.27, -.3, -.5, -.4, -.46, -.46, -.5, -.52, -.36, -.36][this.kind]); this.body.add(this.cape); }
    if (skin === 16) { const h = i.hat, m = new T.Mesh(BALL, GLASS), big = [.62, .72, .86, .82, .68, .86, .95, .74, .86, .66, .86, .9][this.kind]; m.scale.setScalar(big); m.position.set(h.x, h.y - [.4, .5, .4, .42, .42, .4, .42, .45, .55, .42, .42, .36][this.kind], 0); (i.neck ? this.head : this.body).add(m); }
    dizzy ??= new Part().add(new T.IcosahedronGeometry(.1, 0), '#ffe14a', [.55, 0, 0], { glow: true }).add(new T.IcosahedronGeometry(.1, 0), '#ffe14a', [-.3, 0, .46], { glow: true }).add(new T.IcosahedronGeometry(.1, 0), '#ffe14a', [-.3, 0, -.46], { glow: true }).build();
    this.stars = meshOf(dizzy); this.stars.visible = false; this.root.add(this.stars);
    this.phase = Math.random() * 6; this.t = this.phase; this.y = 0;
  }
  burn() { this.root.traverse(m => { if (m.isMesh && m.userData.solid) m.material = BURNT; }); }
  // mode: idle | run | jump | win | ko | pound | hold | throw
  pose(dt, mode = 'idle', { speed = 1, k = 0 } = {}) {
    this.t += dt; const t = this.t, S = Math.sin, a = { lx: 0, rx: 0, la: [0, 0, -.12], ra: [0, 0, .12], bx: 0, bz: 0, by: 0, y: 0, sq: 1, hx: 0, hy: 0, spinX: 0, spinY: 0 };
    if (mode === 'idle') { const f = [5, 3, 2.5, 4, 2, 1.4, 3.4, 2.6, 5, 7, 3, 3.6][this.kind]; a.sq = 1 + S(t * f) * .025; a.bz = S(t * f / 2) * .04; a.la = [S(t * f) * .08, 0, -.15]; a.ra = [-S(t * f) * .08, 0, .15]; a.hy = S(t * .9) * .25; if (this.kind === 1) { a.la = [-1.25, 0, .25]; a.ra = [-1.25 + S(t * 6) * .12, 0, -.25]; } }
    if (mode === 'run') { const w = S(t * 15 * speed); a.lx = w * .95; a.rx = -w * .95; a.la = [-w * 1.1, 0, -.2]; a.ra = [w * 1.1, 0, .2]; a.bx = .16; a.y = Math.abs(S(t * 15 * speed)) * .1; if (this.kind === 4) a.bz = w * .16; }
    if (mode === 'drive') { a.lx = a.rx = -1.45; a.la = [-1.15 - k * .25, 0, .28]; a.ra = [-1.15 + k * .25, 0, -.28]; a.bz = -k * .16; a.y = -.12; a.hy = -k * .4; }
    if (mode === 'jump') { a.lx = -.7; a.rx = .4; a.la = [-.3, 0, -2.2]; a.ra = [-.3, 0, 2.2]; a.sq = 1.06; }
    if (mode === 'hold') { a.la = [-2.75, 0, .15]; a.ra = [-2.75, 0, -.15]; a.bz = S(t * 28) * .05; a.lx = S(t * 22) * .3; a.rx = -a.lx; }
    if (mode === 'pound') { const h = Math.max(0, 1 - k * 8); a.la = [-2.6 + h * 2, 0, .3]; a.ra = [-2.6 + h * 2, 0, -.3]; a.bx = h * .5; a.sq = 1 - h * .1; }
    if (mode === 'throw') { const h = Math.min(1, k * 7); a.ra = [-2.9 + h * 3.1, 0, 0]; a.la = [-.5, 0, -.5]; a.bx = -.2 + h * .45; }
    if (mode === 'ko') { a.bx = 0; a.spinX = -1.45; a.y = .38; a.la = [0, 0, -1.3]; a.ra = [0, 0, 1.3]; a.lx = .25; a.rx = -.2; }
    if (mode === 'win') {
      const j = Math.abs(S(t * 6));
      a.la = [-.2, 0, -2.6 + S(t * 12) * .25]; a.ra = [-.2, 0, 2.6 - S(t * 12) * .25]; a.y = j * .4; a.sq = .93 + j * .12;
      if (this.kind === 0) a.spinY = t * 9; // ninja: giros rápidos
      if (this.kind === 1) { a.y = 0; a.lx = Math.max(0, S(t * 9)) * -.9; a.rx = Math.max(0, -S(t * 9)) * -.9; a.la = [-1.5, 0, .3 + S(t * 9) * .3]; a.ra = [-1.5, 0, -.3 + S(t * 9) * .3]; } // pisadas de fúria
      if (this.kind === 2) { a.y = .1; a.la = [t * 9, 0, -.6]; a.ra = [-t * 9, 0, .6]; a.hy = S(t * 5) * .9; } // hélices
      if (this.kind === 3) { const c = (t * .9) % 1; a.y = S(Math.min(1, c * 1.6) * Math.PI) * 1.3; a.spinX = -Math.min(1, c * 1.6) * Math.PI * 2; } // mortal
      if (this.kind === 4) { a.y = 0; a.sq = 1; a.bz = S(t * 5) * .22; a.la = [0, 0, -.9 - S(t * 5) * .5]; a.ra = [0, 0, .9 - S(t * 5) * .5]; a.lx = S(t * 5) * .4; a.rx = -a.lx; } // ginga
      if (this.kind === 5) { a.y = 0; a.sq = 1 + S(t * 2.4) * .03; a.bz = S(t * 2.4) * .1; a.la = [-.9, 0, .75]; a.ra = [-.9, 0, -.75]; a.hx = -.12; } // medita
      if (this.kind === 6) { a.y = Math.max(0, S(t * 8)) * .16; a.bx = -.18 + S(t * 8) * .16; a.hx = -.3 + S(t * 24) * .06; a.la = [-1.7, 0, -.5]; a.ra = [-1.7, 0, .5]; a.lx = Math.max(0, S(t * 4)) * -.8; a.rx = Math.max(0, -S(t * 4)) * -.8; } // ruge
      if (this.kind === 7) { a.y = .12 + S(t * 4) * .1; a.sq = .94; a.bz = S(t * 3) * .3; a.la = [0, 0, -1.5 + S(t * 3) * .3]; a.ra = [0, 0, 1.5 + S(t * 3) * .3]; a.lx = -.35; a.rx = .35; } // surfa
      if (this.kind === 8) { a.y = Math.abs(S(t * 10)) * .12; a.bx = Math.abs(S(t * 10)) * .22; a.la = [-1.3, 0, -.75]; a.ra = [-.75 + S(t * 26) * .4, 0, -.45]; a.lx = -.3; a.rx = .2; } // guitarra imaginária
      if (this.kind === 9) { a.y = Math.abs(S(t * 9)) * .55; a.la = [0, 0, -1.3 + S(t * 34) * .8]; a.ra = [0, 0, 1.3 - S(t * 34) * .8]; a.lx = S(t * 28) * .7; a.rx = -a.lx; a.bz = S(t * 13) * .15; } // bate asas
      if (this.kind === 10) { const w = Math.sign(S(t * 9)); a.y = 0; a.sq = 1; a.bz = w * .16; a.la = [w * .35, 0, -w * .9]; a.ra = [-w * .35, 0, -w * .9]; } // dancinha
      if (this.kind === 11) { a.y = Math.abs(S(t * 4.5)) * 1.05; a.sq = .8 + Math.abs(S(t * 4.5)) * .32; a.lx = -1.1 * (1 - Math.abs(S(t * 4.5))); a.rx = a.lx; } // pulos de sapo
    }
    const q = 1 - Math.exp(-dt * 18), L = (o, k, v) => { o[k] += (v - o[k]) * q; };
    const free = mode === 'win' && (this.kind === 2 || this.kind === 3 || this.kind === 0);
    L(this.legL.rotation, 'x', a.lx); L(this.legR.rotation, 'x', a.rx);
    ['x', 'y', 'z'].forEach((ax, n) => { if (free && this.kind === 2) { this.armL.rotation[ax] = a.la[n]; this.armR.rotation[ax] = a.ra[n]; } else { L(this.armL.rotation, ax, a.la[n]); L(this.armR.rotation, ax, a.ra[n]); } });
    if (!free || this.kind !== 2) for (const m of [this.armL, this.armR]) if (Math.abs(m.rotation.x) > 7) m.rotation.x %= Math.PI * 2;
    L(this.body.rotation, 'x', a.bx); L(this.body.rotation, 'z', a.bz); L(this.head.rotation, 'x', a.hx); if (BUILDNECK[this.kind]) L(this.head.rotation, 'y', a.hy);
    L(this.body.scale, 'y', a.sq); L(this.body.scale, 'x', 2 - a.sq); this.body.scale.z = this.body.scale.x;
    if (free) { this.spin.rotation.x = a.spinX; this.spin.rotation.y = a.spinY; } else { this.spin.rotation.y = 0; L(this.spin.rotation, 'x', a.spinX); }
    // o mortal gira em volta do meio do corpo, não dos pés
    const c = this.kind === 3 && mode === 'win' ? 1.1 : 0; this.spin.position.y = a.y + c - c * Math.cos(this.spin.rotation.x); this.spin.position.z = -c * S(this.spin.rotation.x);
    if (this.cape) this.cape.rotation.x = .1 + (mode === 'run' ? .75 : mode === 'jump' ? -.4 : .12) + S(t * 7) * .06;
    this.stars.visible = mode === 'ko'; if (mode === 'ko') { this.stars.position.set(0, .95, -1.7); this.stars.rotation.y = t * 5; }
  }
}
const BUILDNECK = [0, 0, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1];
