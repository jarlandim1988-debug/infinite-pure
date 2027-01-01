// Cenário das pistas: céu, chão, muros e enfeites, juntados em poucas malhas para o celular aguentar.
import * as T from '../vendor/three.js';
import { Part, MATS, COLORS } from './heroes.js';
import { rng } from './rules.js';
import { HALF, WALL } from './track.js';
import { isCalm } from './stage.js';

const H = Math.PI / 2, TAU = Math.PI * 2, UP = new T.Vector3(0, 1, 0), { SOLID, GLOW } = MATS;
const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = 8, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open), cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n), disc = (r, n = 18) => new T.CircleGeometry(r, n), loop = (R, r, a = 16, arc = TAU) => new T.TorusGeometry(R, r, 6, a, arc), rock = r => new T.IcosahedronGeometry(r, 0);
const BALL = new T.SphereGeometry(1, 9, 7), DOME = new T.SphereGeometry(1, 12, 5, 0, TAU, 0, H), FLAT = { r: [-H, 0, 0] };

// Cores de cada lugar. sky: alto, meio e horizonte; sea: perto e longe; duas cores na pista dão sensação de velocidade.
export const LOOK = {
  praia: { sky: ['#2a93ee', '#9ddfff', '#e9faff'], sea: ['#2ab6e0', '#7fd6ef'], land: ['#ffdf95', '#f0c678'], verge: ['#f7d489', '#f1ca7b'], road: ['#727993', '#6a718b'], edge: ['#ff4b5c', '#ffffff'], wall: ['#ff4b5c', '#ffffff'], top: '#ffffff', line: '#ffffff', skid: '#454a5e', dust: ['#ffe19a', '#ffffff'], gate: ['#ff3d8b', '#ffd21f'] },
  gelo: { sky: ['#4c9ceb', '#aedcfa', '#f1faff'], sea: ['#7cc6ea', '#d3eefb'], land: ['#f5fbff', '#cfe9f7'], verge: ['#e4f4fc', '#d9eef9'], road: ['#9fd3ee', '#94cbe9'], edge: ['#3f8cff', '#ffffff'], wall: ['#dff1fb', '#b9dcf2'], top: '#ffffff', line: '#ffffff', skid: '#ffffff', dust: ['#ffffff', '#cfeeff'], gate: ['#3f8cff', '#ffffff'], light: { sky: 1.05, low: '#9fb8e0', sun: 2.1 } },
  vulcao: { sky: ['#2b1540', '#8d2f45', '#ff9450'], sea: ['#ff7d1f', '#e04a1c'], land: ['#6b5068', '#4b3549'], verge: ['#7f6177', '#775a70'], road: ['#423a4e', '#3b3346'], edge: ['#ffb01f', '#2a2130'], wall: ['#4a3a4e', '#3a2c3e'], top: '#ff8a1f', line: '#ffd9a0', skid: '#1f1826', dust: ['#8a6a80', '#c9a0a8'], gate: ['#ff5a1f', '#ffd21f'], light: { sun: 2.1, tint: '#ffcf9f', high: '#ffd6c0', low: '#a8503a', sky: 1 } },
  doce: { sky: ['#8fb0ff', '#f0b4ec', '#ffe6f4'], sea: ['#ff9ccd', '#ffd3e9'], land: ['#c4f3dc', '#a5e6c8'], verge: ['#ffc4df', '#ffb8d8'], road: ['#87563f', '#7d4e38'], edge: ['#ffffff', '#ff7fb8'], wall: ['#e3a75c', '#f2c987'], top: '#fff1dc', line: '#fff1dc', arrow: '#ff4f9a', skid: '#4f2e20', dust: ['#ffc4df', '#ffffff'], gate: ['#ff7fb8', '#8fe3ff'], light: { low: '#e8a8d8', sky: 1.05 } },
  neon: { sky: ['#060313', '#1a0d42', '#8a2299'], sea: ['#0c0828', '#3a1262'], land: ['#17112f', '#0f0a22'], verge: ['#1d163c', '#191233'], road: ['#2a2450', '#241f47'], edge: ['#ff2bd0', '#1ff4ff'], wall: ['#241a4a', '#1c143c'], top: '#1ff4ff', line: '#ffe95a', skid: '#ff2bd0', dust: ['#8f7bff', '#1ff4ff'], gate: ['#1ff4ff', '#ff2bd0'], glow: true, light: { sun: 1.25, tint: '#c4ccff', high: '#c9b8ff', low: '#4a2f8a', sky: .95, room: .45 } },
};

// Junta peças já no lugar certo do mundo.
class Bake extends Part {
  at(x, y, z, turn = 0, s = 1) { this.m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(UP, turn), new T.Vector3(s, s, s)); return this; }
  ball(color, p, s, o) { return this.add(BALL, color, p, { ...o, s }); } // bolinha simples: o cenário tem centenas
  limb(color, a, b, r, r2 = r) { const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); return this.add(cyl(r2, r, d.length(), 6), color, A.addScaledVector(d, .5).toArray(), { r: [e.x, e.y, e.z] }); }
  add(geo, color, p, o) { super.add(geo, color, p, o); if (this.m) (o?.glow ? this.glow : this.solid).at(-1).applyMatrix4(this.m); return this; }
}
const geo = (v, c, idx, n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(idx); if (n) g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); else g.computeVertexNormals(); return g; };
const tint = new T.Color();
// Faixa deitada que acompanha a lista de pontos, de a até b metros do meio.
function ribbon(list, a, b, y, paint, closed = true) {
  const v = [], n = [], c = [], idx = [], N = list.length, last = closed ? N : N - 1;
  for (let i = 0; i <= last; i++) { const p = list[i % N]; tint.set(paint(i % N)); for (const s of [a, b]) { v.push(p.x - p.fz * s, y, p.z + p.fx * s); n.push(0, 1, 0); c.push(tint.r, tint.g, tint.b); } if (i < last) { const k = i * 2; idx.push(...(b < a ? [k, k + 2, k + 1, k + 1, k + 2, k + 3] : [k, k + 1, k + 2, k + 1, k + 3, k + 2])); } }
  return geo(v, c, idx, n);
}
// Muro: o perfil [distância, altura] é esticado pela pista toda.
function wall(t, s, profile, paint) {
  const v = [], c = [], idx = [], N = t.n; let k = 0;
  for (let i = 0; i < N; i++) for (let j = 1; j < profile.length; j++) { const p = t.list[i], q = t.list[(i + 1) % N]; tint.set(paint(i, j)); for (const o of [p, q]) for (const [m, y] of [profile[j - 1], profile[j]]) { v.push(o.x - o.fz * m * s, y, o.z + o.fx * m * s); c.push(tint.r, tint.g, tint.b); } idx.push(...(s > 0 ? [k, k + 1, k + 2, k + 2, k + 1, k + 3] : [k, k + 2, k + 1, k + 2, k + 3, k + 1])); k += 4; }
  return geo(v, c, idx);
}
// Anéis coloridos no chão: [raio, altura, cor]. coast deixa a margem irregular.
function rings(list, seg = 48, coast = () => 1) {
  const v = [], c = [], n = [], idx = []; list.forEach(([r, y, color], j) => { tint.set(color); for (let i = 0; i <= seg; i++) { const q = i / seg * TAU, R = r * coast(q); v.push(Math.cos(q) * R, y, Math.sin(q) * R); n.push(0, 1, 0); c.push(tint.r, tint.g, tint.b); if (j && i < seg) { const a = (j - 1) * (seg + 1) + i, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } } });
  return geo(v, c, idx, n);
}
const paper = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; return m; };
const FONT = '"Lilita One", "Arial Black", sans-serif';

// ---------- enfeites ----------
const THING = {
  palmeira(b) { for (let i = 0; i < 5; i++) b.add(cyl(.12, .17, .48, 7), i % 2 ? '#b98a55' : '#a97a47', [i * i * .03, .22 + i * .42, 0], { r: [0, 0, -.06 * i] }); for (let i = 0; i < 7; i++) { const q = i / 7 * TAU; b.add(cone(.3, 1.5, 4), i % 2 ? '#2fa746' : '#49c65c', [.5 + Math.cos(q) * .72, 2.12, Math.sin(q) * .72], { r: [0, -q, -H - .38], s: [1, 1, 1] }); } for (const [x, z] of [[.3, .12], [.52, -.18], [.66, .14]]) b.ball('#7a4a26', [x, 1.98, z], .12); },
  guardasol(b, r) { const [a, c] = [['#ff4b5c', '#ffffff'], ['#38b6ff', '#ffffff'], ['#ffd21f', '#ff7a1a'], ['#2fe0b0', '#ffffff']][Math.floor(r * 4)]; b.add(cyl(.045, .045, 2.2, 6), '#ffffff', [0, 1.1, 0]); for (let i = 0; i < 8; i++) b.add(new T.ConeGeometry(1.35, .62, 2, 1, true, i * TAU / 8, TAU / 8), i % 2 ? a : c, [0, 2.1, 0]); b.ball(a, [0, 2.44, 0], .09).add(box(.85, .05, 1.8), a, [1.25, .04, .3], { r: [0, .3, 0] }).add(box(.5, .06, 1.82), c, [1.25, .045, .3], { r: [0, .3, 0] }).ball('#ffffff', [-.9, .26, .5], .26).ball(a, [-.9, .26, .5], [.27, .27, .12]); },
  castelo(b) { b.add(box(1.5, .6, 1.5), '#e8b865', [0, .3, 0]); for (const x of [-.75, .75]) for (const z of [-.75, .75]) b.add(cyl(.28, .32, 1, 8), '#f0c678', [x, .5, z]).add(cone(.36, .42, 8), '#ff5a6a', [x, 1.2, z]); b.add(cyl(.36, .42, 1.3, 8), '#f0c678', [0, .9, 0]).add(cone(.46, .55, 8), '#38b6ff', [0, 1.8, 0]); },
  prancha(b, r) { const k = ['#ff5a8a', '#2fd0e0', '#ffb01f'][Math.floor(r * 3)]; b.ball(k, [0, 1, 0], [.34, 1.15, .07], { r: [.12, 0, .1] }).ball('#ffffff', [0, 1, .03], [.1, 1.05, .07], { r: [.12, 0, .1] }).ball(k, [.7, .85, -.1], [.3, .98, .07], { r: [.1, .2, -.14] }); },
  moita(b) { b.ball('#4cc95e', [0, .4, 0], [.75, .5, .7]).ball('#37b34a', [.6, .3, .2], .42).ball('#ff8fd0', [.2, .82, .35], .12).ball('#ffd21f', [-.35, .75, .3], .12); },
  salvavidas(b) { for (const x of [-.9, .9]) for (const z of [-.8, .8]) b.limb('#ffffff', [x * 1.15, 0, z * 1.15], [x, 1.9, z], .08); b.add(box(2.3, .16, 2.1), '#ffb36b', [0, 1.95, 0]).add(box(1.9, 1.3, 1.5), '#ff5a5a', [0, 2.65, -.1]).add(box(1.3, .6, .06), '#bff0ff', [0, 2.75, .67]).add(cone(1.75, .9, 4), '#ffffff', [0, 3.7, -.1], { r: [0, Math.PI / 4, 0] }).add(box(.6, .06, 2.2), '#ffffff', [0, 1, 1.7], { r: [.95, 0, 0] }); },
  pinheiro(b) { b.add(cyl(.16, .22, .7, 6), '#7a5638', [0, .3, 0]); for (const [y, r] of [[1.05, 1], [1.7, .78], [2.3, .52]]) b.add(cone(r, 1.05, 8), '#2f8f7c', [0, y, 0]).add(cone(r * .74, .6, 8), '#ffffff', [0, y + .29, 0]); },
  neve(b) { b.ball('#ffffff', [0, .55, 0], .62).ball('#ffffff', [0, 1.35, 0], .46).ball('#ffffff', [0, 1.98, 0], .34).add(cone(.07, .42, 6), '#ff8a1f', [0, 1.98, .46], { r: [H, 0, 0] }).add(cyl(.3, .3, .07, 10), '#2a2430', [0, 2.25, 0]).add(cyl(.2, .2, .38, 10), '#2a2430', [0, 2.45, 0]).add(loop(.36, .09, 12), '#ff3d5a', [0, 1.7, 0], { r: [H, 0, 0] }).add(box(.16, .5, .08), '#ff3d5a', [.2, 1.45, .38]); for (const k of [-1, 1]) b.ball('#17131f', [k * .12, 2.06, .31], .045).limb('#7a5638', [k * .4, 1.45, 0], [k * 1, 1.8, .1], .035); for (const y of [1.2, 1.42]) b.ball('#17131f', [0, y, .45], .05); },
  iglu(b) { b.add(DOME, '#e3f5fd', [0, 0, 0], { s: [2, 1.75, 2] }).add(cyl(.82, .82, 1.1, 12), '#d3ecf8', [0, .3, 1.95], { r: [H, 0, 0] }).add(cyl(.58, .58, .06, 12), '#2f4a6e', [0, .3, 2.5], { r: [H, 0, 0] }); for (const [y, r] of [[.5, 1.94], [1.05, 1.63]]) b.add(loop(r, .035, 22), '#a9d3ea', [0, y, 0], { r: [H, 0, 0] }); for (let i = 0; i < 9; i++) { const q = i / 9 * TAU + .5; b.add(box(.05, .5, .05), '#a9d3ea', [Math.sin(q) * 1.99, .25, Math.cos(q) * 1.99]); } },
  cristal(b) { for (const [x, z, h, a, k] of [[0, 0, 2.3, .05, '#8fe6ff'], [.5, .2, 1.5, .35, '#c4f3ff'], [-.45, .15, 1.7, -.3, '#aaecff'], [.1, -.4, 1.2, .1, '#ffffff']]) b.add(cone(.34, h, 5), k, [x, h / 2 - .1, z], { r: [0, 0, -a] }); },
  rocha(b) { b.add(rock(.9), '#4a3a4e', [0, .45, 0]).add(rock(.6), '#5c4860', [.75, .3, .3]).add(rock(.45), '#3d2f41', [-.7, .2, -.2]).add(rock(.2), '#ff8a1f', [-.25, 1.05, .5], { glow: true }); },
  espinho(b) { for (const [x, z, h, a] of [[0, 0, 3, .08], [.7, .3, 1.9, .3], [-.6, -.1, 2.2, -.22]]) b.add(cone(.42, h, 5), '#33263a', [x, h / 2 - .15, z], { r: [.05, h, -a] }); b.add(loop(.75, .07, 12), '#ff7a1a', [0, .03, 0], { r: [H, 0, 0], glow: true }); },
  toco(b) { b.limb('#241a28', [0, 0, 0], [.1, 1.5, 0], .17, .11).limb('#241a28', [.1, 1.5, 0], [.7, 2.3, .1], .09, .03).limb('#241a28', [.05, 1.2, 0], [-.6, 1.9, -.2], .08, .03).limb('#241a28', [.1, 1.5, 0], [0, 2.4, -.3], .08, .02).ball('#ff8a1f', [.7, 2.32, .1], .06, { glow: true }); },
  pirulito(b, r) { const [a, c] = [['#ff5aa5', '#ffffff'], ['#8f6bff', '#ffe95a'], ['#38c8ff', '#ffffff'], ['#ff7a4a', '#ffe95a']][Math.floor(r * 4)]; b.add(cyl(.08, .08, 2.4, 7), '#ffffff', [0, 1.2, 0]).add(cyl(1, 1, .28, 20), a, [0, 2.9, 0], { r: [H, 0, 0] }); for (const k of [-1, 1]) for (const [R, w] of [[.74, .09], [.36, .09]]) b.add(loop(R, w, 18), c, [0, 2.9, k * .13]); b.ball('#ffffff', [0, 2.9, 0], [.14, .14, .2]).add(box(.5, .22, .1), c, [0, 1.85, .05], { r: [0, 0, .35] }).add(box(.5, .22, .1), c, [0, 1.85, .05], { r: [0, 0, -.35] }); },
  cupcake(b, r) { const k = ['#ff9ccd', '#a8e8ff', '#fff3b0', '#c9a8ff'][Math.floor(r * 4)]; b.add(cyl(1, .72, .95, 12), '#8fd6ff', [0, .47, 0]); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; b.add(box(.2, .96, .08), '#ffffff', [Math.sin(q) * .84, .47, Math.cos(q) * .84], { r: [.28, q, 0] }); } b.ball(k, [0, 1.08, 0], [1.12, .42, 1.12]).ball(k, [0, 1.5, 0], [.82, .36, .82]).ball(k, [0, 1.86, 0], [.48, .32, .48]).ball('#ff2f45', [0, 2.22, 0], .22); for (let i = 0; i < 7; i++) { const q = i * 2.4; b.add(box(.07, .07, .22), COLORS[i % 7], [Math.sin(q) * (.75 - i * .04), 1.4 + i * .05, Math.cos(q) * (.75 - i * .04)], { r: [q, q, 0] }); } },
  bengala(b, r) { const k = r < .5 ? '#ff3d5a' : '#2fc46a'; for (let i = 0; i < 7; i++) b.add(cyl(.17, .17, .36, 9), i % 2 ? k : '#ffffff', [0, .18 + i * .36, 0]); for (let i = 0; i < 5; i++) b.add(loop(.5, .17, 3, Math.PI / 5), i % 2 ? '#ffffff' : k, [.5, 2.52, 0], { r: [0, 0, i * Math.PI / 5] }); b.ball(k, [1, 2.5, 0], .17); },
  jujuba(b, r) { const k = ['#ff5a8a', '#5ad06a', '#ffb01f', '#9a7bff'][Math.floor(r * 4)]; b.add(DOME, k, [0, 0, 0], { s: [.85, 1.15, .85] }).add(DOME, ['#ffb01f', '#ff5a8a', '#9a7bff', '#5ad06a'][Math.floor(r * 4)], [1.1, 0, .5], { s: [.55, .75, .55] }); for (let i = 0; i < 8; i++) { const q = i * 2.4, y = .25 + i * .1, R = .85 * Math.sqrt(1 - (y / 1.15) ** 2); b.add(rock(.06), '#ffffff', [Math.sin(q) * R, y, Math.cos(q) * R]); } },
  rosquinha(b) { b.add(new T.TorusGeometry(.95, .45, 8, 18), '#d9964a', [0, 1.15, 0]).add(new T.TorusGeometry(.95, .44, 8, 18), '#ff7fb8', [0, 1.15, .1]); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; b.add(box(.08, .2, .08), COLORS[i % 7], [Math.cos(q) * (.95 + (i % 3 - 1) * .18), 1.15 + Math.sin(q) * (.95 + (i % 3 - 1) * .18), .53], { r: [0, 0, q * 3] }); } },
};

// ---------- mundo ----------
export function world(st, t, info) {
  const theme = info.theme, L = LOOK[theme], r = rng(77 + t.n), root = new T.Group(), ticks = [], tiles = new Map(), busy = [], M = t.list.reduce((s, p) => [s[0] + p.x / t.n, s[1] + p.z / t.n], [0, 0]), [mx, mz] = M, calm = isCalm();
  const coast = q => 1 + .05 * Math.sin(q * 3 + .7) + .025 * Math.sin(q * 7), put = (g, mat, kind = 'geo') => { const m = new T.Mesh(g, mat); m.userData[kind] = true; root.add(m); return m; };
  const basic = o => new T.MeshBasicMaterial({ toneMapped: false, ...o }), own = (g, mat) => put(g, mat, 'own');
  st.light(L.light);
  // céu e mar andam junto com a câmera
  const dome = new T.SphereGeometry(228, 20, 18), dc = [], y = dome.attributes.position, [s0, s1, s2] = L.sky.map(c => new T.Color(c));
  for (let i = 0; i < y.count; i++) { const k = y.getY(i) / 228; if (k < .34) tint.copy(s2).lerp(s1, Math.max(0, k / .34)); else tint.copy(s1).lerp(s0, Math.min(1, (k - .34) / .5)); dc.push(tint.r, tint.g, tint.b); }
  dome.setAttribute('color', new T.Float32BufferAttribute(dc, 3)); const sky = own(dome, basic({ vertexColors: true, side: 1, depthWrite: false })); sky.renderOrder = 1; sky.frustumCulled = false;
  const sea = own(rings([[0, 0, L.sea[0]], [70, 0, L.sea[0]], [226, 0, L.sea[1]]]), basic({ vertexColors: true })); sea.frustumCulled = false;
  const ground = new T.MeshStandardMaterial({ vertexColors: true, roughness: theme === 'gelo' ? .55 : .9, side: T.DoubleSide });
  const land = own(rings([[0, -.07, L.land[0]], [84, -.07, L.land[0]], [91, -.07, L.land[1]], [96, -.9, L.land[1]]], 64, coast), ground); land.position.set(mx, 0, mz); land.receiveShadow = true;
  // pista, zebra, linha do meio e muros
  const two = (c, n) => i => c[Math.floor(i / n) % 2], parts = [ribbon(t.list, -HALF - WALL - .3, HALF + WALL + .3, -.02, two(L.verge, 3)), ribbon(t.list, -HALF, HALF, .01, two(L.road, 4)), ribbon(t.list, -.1, .1, .025, i => i % 6 < 3 ? L.line : L.road[0])], bright = [];
  for (const s of [-1, 1]) {
    (L.glow ? bright : parts).push(ribbon(t.list, s * HALF, s * (HALF - (L.glow ? .28 : .5)), .03, two(L.edge, 3)));
    const k = HALF + WALL + .45, h = theme === 'gelo' ? .85 : .72; parts.push(wall(t, s, [[k, -.05], [k, h], [k + .42, h], [k + .42, -.3]], (i, j) => j === 2 && !L.glow ? L.top : L.wall[Math.floor(i / 4) % 2]));
    if (L.glow) bright.push(wall(t, s, [[k - .02, h - .16], [k - .02, h + .02], [k + .2, h + .02]], i => L.edge[Math.floor(i / 12) % 2]));
  }
  const road = own(T.mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: theme === 'gelo' ? .35 : .8, side: T.DoubleSide })); road.receiveShadow = true;
  if (bright.length) own(T.mergeGeometries(bright), basic({ vertexColors: true, side: T.DoubleSide }));

  // enfeites: um bloco de malha para cada quarteirão do mapa, e a placa de vídeo só desenha os da frente
  const tile = (x, z) => { const k = Math.floor((x - mx) / 46 + .5) + ':' + Math.floor((z - mz) / 46 + .5); let b = tiles.get(k); if (!b) tiles.set(k, b = new Bake()); return b; };
  const place = (kind, x, z, turn, s = 1, ...o) => THING[kind](tile(x, z).at(x, -.05, z, turn, s), ...o), far = new Bake();
  const near = (x, z) => { const i = t.near(x, z), p = t.list[i]; return [Math.hypot(p.x - x, p.z - z) - HALF - WALL, i, t.side(i, x, z)]; };
  const spread = (pitch, from, to, fn) => { for (let x = mx - 86; x < mx + 86; x += pitch) for (let z = mz - 86; z < mz + 86; z += pitch) { const X = x + (r() - .5) * pitch * .7, Z = z + (r() - .5) * pitch * .7, a = r() * TAU, k = r(); if (Math.hypot(X - mx, Z - mz) > 80 || busy.some(([bx, bz, R]) => Math.hypot(bx - X, bz - Z) < R)) continue; const [d, i, side] = near(X, Z); if (d > from && d < to) fn(X, Z, a, k, d, i, side); } };
  const grand = t.spot(9, HALF + WALL + 5.2); busy.push([grand.x, grand.z, 11]);

  // largada: portal com o nome da pista, xadrez no chão e arquibancada
  const s0p = t.spot(0), gate = new Bake().at(s0p.x, 0, s0p.z, s0p.h), [g1, g2] = L.gate;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) gate.add(new T.PlaneGeometry(HALF / 6, HALF / 6), (i + j) % 2 ? '#ffffff' : '#1c1230', [(i - 5.5) * HALF / 6, .04, (j - .5) * HALF / 6], FLAT);
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) gate.add(cyl(.3, .3, 1.02, 10), i % 2 ? '#ffffff' : g1, [s * (HALF + 1.5), .5 + i, 0]); gate.add(cyl(.55, .6, .4, 10), '#3a3346', [s * (HALF + 1.5), .2, 0]).ball(g2, [s * (HALF + 1.5), 6.9, 0], .42); }
  gate.add(box(HALF * 2 + 3, 1.5, .5), g1, [0, 5.9, 0]).add(box(HALF * 2 + 3.1, .16, .56), g2, [0, 6.66, 0]).add(box(HALF * 2 + 3.1, .16, .56), g2, [0, 5.14, 0]).add(box(2.5, .8, .4), '#2a2433', [0, 4.72, 0]);
  const gg = gate.build(), gm = put(gg.solid, SOLID); gm.castShadow = true;
  const sign = own(new T.PlaneGeometry(HALF * 2 + 2.4, 1.15), basic({ map: paper(1024, 128, x => { x.fillStyle = g1; x.fillRect(0, 0, 1024, 128); x.font = `400 104px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 20; x.strokeStyle = '#1c1230'; x.strokeText(info.name.toUpperCase(), 512, 70); x.fillStyle = '#ffffff'; x.fillText(info.name.toUpperCase(), 512, 70); }) })); sign.position.set(s0p.x - Math.sin(s0p.h) * .27, 5.9, s0p.z - Math.cos(s0p.h) * .27); sign.rotation.y = s0p.h + Math.PI;
  const lamps = new T.InstancedMesh(BALL, basic({}), 3); lamps.userData.own = 'mat'; for (let i = 0; i < 3; i++) { const k = (1 - i) * .78; lamps.setMatrixAt(i, new T.Matrix4().makeScale(.29, .29, .12).setPosition(s0p.x + Math.cos(s0p.h) * k - Math.sin(s0p.h) * .24, 4.72, s0p.z - Math.sin(s0p.h) * k - Math.cos(s0p.h) * .24)); lamps.setColorAt(i, tint.set('#4a4060')); } root.add(lamps);
  const st0 = tile(grand.x, grand.z).at(grand.x, -.05, grand.z, grand.h - H), fans = []; // de frente para a pista
  for (let i = 0; i < 3; i++) { st0.add(box(15, .8 + i * .8, 1.5), i % 2 ? '#ffffff' : g1, [0, .4 + i * .4, 2 - i * 1.5]); for (let j = 0; j < 11; j++) fans.push([(j - 5) * 1.3 + (r() - .5) * .4, .8 + i * .8, 2 - i * 1.5]); }
  for (const k of [-1, 1]) st0.add(cyl(.1, .1, 5.4, 6), '#ffffff', [k * 7.3, 2.7, -1.7]); st0.add(box(15.4, .18, 4), g2, [0, 5.3, -.5], { r: [.16, 0, 0] });
  const fan = new Bake().add(cyl(.2, .3, .62, 6), '#ffffff', [0, .3, 0]).ball('#ffe0bd', [0, .82, 0], .25).build().solid, crowd = new T.InstancedMesh(fan, SOLID, fans.length), fm = new T.Matrix4(), cos = Math.cos(grand.h - H), sin = Math.sin(grand.h - H); crowd.userData.geo = true; root.add(crowd);
  const cheer = (time, up) => fans.forEach(([x, h, z], i) => { const j = Math.max(0, Math.sin(time * 7 + i * 1.7)) * up; crowd.setMatrixAt(i, fm.makeTranslation(grand.x + x * cos + z * sin, h - .05 + j, grand.z - x * sin + z * cos)); });
  fans.forEach((_, i) => crowd.setColorAt(i, tint.set(COLORS[i * 5 % 8]))); cheer(0, .3); crowd.computeBoundingSphere?.(); let clap = 0;
  if (!calm) ticks.push((dt, time, cam) => { if ((clap += dt) < .05 || Math.hypot(cam.x - grand.x, cam.z - grand.z) > 48) return; clap = 0; cheer(time, .42); crowd.instanceMatrix.needsUpdate = true; });
  // setas nas curvas fechadas, do lado de fora
  for (let i = 8, wait = 0; i < t.n - 6; i++, wait--) { const q = t.bend[i], way = Math.sign(q); if (wait > 0 || Math.abs(q) < 1 / 19) continue; wait = 6; const o = t.spot(i, -way * (HALF + WALL + 1.5)); if (near(o.x, o.z)[0] < .8) continue; const b = tile(o.x, o.z).at(o.x, 0, o.z, o.h + Math.PI + way * .5), c = L.arrow ?? (L.glow ? '#1ff4ff' : L.edge[0]); b.add(box(1.7, 1.15, .12), L.glow ? '#1c143c' : '#ffffff', [0, 1.35, 0]).add(cyl(.07, .07, 1, 6), '#3a3346', [0, .4, 0]); for (const k of [-.36, .36]) for (const u of [-1, 1]) b.add(box(.56, .17, .06), c, [k, 1.35 + u * .17, .07], { r: [0, 0, -u * way * .72], glow: L.glow }); }

  ({
    praia() {
      const hut = t.spot(t.n * .31, -(HALF + WALL + 5)); if (near(hut.x, hut.z)[0] > 3) { place('salvavidas', hut.x, hut.z, hut.h - H, 1.15); busy.push([hut.x, hut.z, 6]); }
      spread(9.2, 1.9, 36, (x, z, a, k, d) => place(k < .44 ? 'palmeira' : k < .72 ? 'guardasol' : k < .8 ? 'castelo' : k < .88 ? 'prancha' : 'moita', x, z, a, k < .44 ? 1.5 + r() * .7 : 1.15, r()));
      const foam = own(rings([[91.5, 0, '#ffffff'], [94.6, 0, '#ffffff']], 64, coast), basic({ color: '#ffffff', transparent: true, opacity: .75, depthWrite: false })); foam.position.set(mx, -.52, mz);
      const foam2 = own(rings([[97.5, 0, '#ffffff'], [98.5, 0, '#ffffff']], 64, coast), basic({ color: '#ffffff', transparent: true, opacity: .4, depthWrite: false })); foam2.position.set(mx, -.56, mz);
      const fleet = new Bake(); [[.4, 112, '#ff4b5c'], [1.7, 122, '#ffd21f'], [2.9, 110, '#ffffff'], [4.1, 118, '#ff8fd0'], [5.3, 113, '#2fe0b0']].forEach(([q, R, k], i) => fleet.at(mx + Math.cos(q) * R, -.4, mz + Math.sin(q) * R, i * 2.1, 2).add(DOME, i % 2 ? '#ffffff' : '#b0603a', [0, .55, 0], { r: [Math.PI, 0, 0], s: [.85, .75, 2] }).add(box(1.5, .1, 3.4), '#e8b06a', [0, .55, 0]).add(cyl(.06, .06, 3.6, 6), '#ffffff', [0, 2.2, .2]).add(new T.ConeGeometry(1.25, 2.9, 3), k, [0, 2.3, -.55], { s: [.06, 1, 1] }));
      const boats = put(fleet.build().solid, SOLID); ticks.push((dt, time) => { boats.position.y = Math.sin(time * 1.3) * .22; const k = 1 + Math.sin(time * .9) * .007; foam.scale.set(k, 1, k); foam2.scale.set(2 - k, 1, 2 - k); });
    },
    gelo() {
      for (let i = 0; i < 7; i++) { const q = i * 2.4, R = 18 + i * 9; far.at(mx + Math.cos(q) * R, -.055, mz + Math.sin(q) * R, q).add(disc(4 + i % 3 * 1.5, 14), '#bfe6f8', [0, 0, 0], FLAT).add(disc(3 + i % 3 * 1.3, 12), '#d6f0fb', [.5, .006, .3], FLAT); }
      spread(8.8, 1.9, 40, (x, z, a, k, d, i, side) => place(k < .56 || d < 3.2 && k > .82 ? 'pinheiro' : k < .7 ? 'cristal' : k < .84 ? 'neve' : 'iglu', x, z, k < .7 ? a : t.spot(i).h + (side > 0 ? H : -H), k < .56 ? 1.25 + r() * .8 : 1.15));
      for (let i = 0; i < 11; i++) { const q = i / 11 * TAU + r() * .3, s = 30 + r() * 26, R = 132 + r() * 26, c = [mx + Math.cos(q) * R, mz + Math.sin(q) * R]; far.at(c[0], -3, c[1], q).add(cone(s * .78, s, 6), '#a9cfea', [0, s / 2, 0]).add(cone(s * .36, s * .46, 6), '#ffffff', [0, s * .775, 0]).add(cone(s * .5, s * .6, 5), '#bcdcf1', [s * .5, s * .28, s * .2]); }
      weather(70, '#ffffff', -1.6, .07);
    },
    vulcao() {
      const vx = mx + 18, vz = mz - 104, v = far.at(vx, 0, vz), lava = new Bake(); v.add(cyl(7, 30, 30, 14, true), '#4a3247', [0, 14, 0]).add(cyl(7.4, 7, 1.6, 14, true), '#33222f', [0, 29.6, 0]).add(cone(17, 14, 9), '#3f2a3d', [26, 5, 8]).add(cone(13, 11, 8), '#45304a', [-24, 4, 6]);
      lava.at(vx, 0, vz).add(disc(6.8, 16), '#ffb01f', [0, 28.9, 0], FLAT); for (const [q, w, l] of [[0, 2.2, 1], [.9, 1.5, .8], [-.8, 1.8, .9], [2.2, 1.6, .7], [3.6, 2, 1]]) lava.at(vx, 0, vz, q).add(box(w, 37 * l, .5), '#ff6a1a', [0, 29.5 - 15 * l, 7.1 + 11.5 * l], { r: [-.6525, 0, 0] }).add(box(w * .45, 36 * l, .6), '#ffc23a', [0, 29.5 - 15 * l, 7.1 + 11.5 * l], { r: [-.6525, 0, 0] });
      let pools = 0; spread(9.4, 1.9, 40, (x, z, a, k, d) => { if (k < .2 && d > 2.8 && d < 16 && pools++ < 14) { const R = 1.5 + r() * 1.3; lava.at(x, 0, z, a).add(disc(R, 12), '#ff6a1a', [0, -.045, 0], FLAT).add(disc(R * .6, 10), '#ffb52e', [R * .1, -.038, 0], FLAT); const b = tile(x, z).at(x, -.06, z, a); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; b.add(rock(.34 + i % 3 * .1), '#3a2b3d', [Math.cos(q) * R * 1.08, .05, Math.sin(q) * R * 1.08]); } } else place(k < .55 ? 'rocha' : k < .8 ? 'espinho' : 'toco', x, z, a, 1.1 + r() * .7); });
      const lm = basic({ vertexColors: true }), lb = lava.build(); own(lb.solid, lm);
      const puff = new T.InstancedMesh(BALL, basic({ color: '#6d4a58', transparent: true, opacity: .6, depthWrite: false }), 12), m = new T.Matrix4(); puff.userData.own = 'mat'; puff.frustumCulled = false; root.add(puff);
      ticks.push((dt, time) => { lm.color.setScalar(.88 + Math.sin(time * 2.2) * .12); for (let i = 0; i < 12; i++) { const k = (time * .05 + i / 12) % 1, s = 4 + k * 11; puff.setMatrixAt(i, m.makeScale(s, s * .8, s).setPosition(vx + Math.sin(i * 2.3) * 3 + k * 26, 31 + k * 44, vz + Math.cos(i * 1.7) * 3)); } puff.instanceMatrix.needsUpdate = true; });
      weather(44, '#ff9a3a', 1.5, .06);
    },
    doce() {
      // rio de chocolate: passa por baixo da pista
      const pts = Array.from({ length: 64 }, (_, j) => { const u = j / 63; return { x: mx - 4 + Math.sin(u * 8.2) * 15 + (u - .5) * 24, z: mz - 92 + u * 184 }; }); pts.forEach((p, j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(63, j + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); p.fx = (b.x - a.x) / l; p.fz = (b.z - a.z) / l; if (j % 2) busy.push([p.x, p.z, 5]); });
      const river = own(T.mergeGeometries([ribbon(pts, -3.3, 3.3, -.056, () => '#fff1dc', false), ribbon(pts, -2.6, 2.6, -.046, () => '#6a3a22', false), ribbon(pts, -1.5, -.9, -.038, j => j % 9 < 5 ? '#8f5634' : '#6a3a22', false), ribbon(pts, .5, .9, -.038, j => j % 7 < 3 ? '#8f5634' : '#6a3a22', false)]), ground); river.receiveShadow = true;
      spread(9, 1.9, 38, (x, z, a, k, d, i, side) => { const face = t.spot(i).h + Math.PI + (r() - .5) * .9; place(k < .34 ? 'pirulito' : k < .5 ? 'cupcake' : k < .7 ? 'bengala' : k < .88 ? 'jujuba' : 'rosquinha', x, z, k < .34 || k > .88 ? face : a, k < .34 ? 1.1 + r() * .7 : 1.2 + r() * .4, r()); });
      for (let i = 0; i < 9; i++) { const q = i / 9 * TAU + .3, R = 128 + (i % 3) * 12, s = 11 + i % 4 * 3, k = ['#ff9ccd', '#fff3c9', '#a8ecd0', '#c9a8ff'][i % 4]; far.at(mx + Math.cos(q) * R, 0, mz + Math.sin(q) * R, q).add(cone(s * .62, s * 1.5, 9), '#e0a45a', [0, s * .6, 0], { r: [Math.PI, 0, 0] }).ball(k, [0, s * 1.5, 0], [s * .78, s * .7, s * .78]).ball(['#fff3c9', '#ff9ccd', '#c9a8ff', '#8fd6ff'][i % 4], [0, s * 2.3, 0], [s * .6, s * .56, s * .6]).ball('#ff2f45', [0, s * 2.95, 0], s * .16); }
      weather(46, '#ffffff', -1.1, .075, ['#ff5aa5', '#ffe95a', '#38c8ff', '#8f6bff', '#5ad06a']);
    },
    neon() {
      // prédios: uma malha só, com as janelas acesas desenhadas numa textura
      const v = [], uv = [], col = [], idx = [], quad = (a, b, c, d, u0, u1, v0, v1, k) => { const n = v.length / 3; v.push(...a, ...b, ...c, ...d); uv.push(u0, v0, u1, v0, u0, v1, u1, v1); tint.set(k); for (let i = 0; i < 4; i++) col.push(tint.r, tint.g, tint.b); idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); };
      const tower = (x, z, w, d, h, k) => { const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, nx = Math.max(1, Math.round(w / 1.5)) / 8, nz = Math.max(1, Math.round(d / 1.5)) / 8, ny = Math.max(1, Math.round(h / 1.7)) / 8, o = Math.floor(r() * 8) / 8, q = Math.floor(r() * 8) / 8; quad([a, 0, e], [b, 0, e], [a, h, e], [b, h, e], o, o + nx, q, q + ny, k); quad([b, 0, c], [a, 0, c], [b, h, c], [a, h, c], o, o + nx, q, q + ny, k); quad([b, 0, e], [b, 0, c], [b, h, e], [b, h, c], o, o + nz, q, q + ny, k); quad([a, 0, c], [a, 0, e], [a, h, c], [a, h, e], o, o + nz, q, q + ny, k); quad([a, h, e], [b, h, e], [a, h, c], [b, h, c], .01, .02, .01, .02, k); };
      const tones = ['#c9b8ff', '#9fd8ff', '#ffb8ec', '#ffffff'], signs = [];
      spread(9.6, 3.1, 60, (x, z, a, k, d, i, side) => { if (t.bend[i] * side > 0 && Math.abs(t.bend[i]) > 1 / 40 && d < 9) return; const s = Math.min(6.4, (d - .6) * 1.5), h = d < 7 ? 3.5 + k * 5 : 7 + k * 17; tower(x, z, s, s * (.8 + r() * .2), h, tones[Math.floor(r() * 4)]); const b = tile(x, z).at(x, 0, z), c = L.edge[Math.floor(k * 10) % 2]; if (k > .45) { for (const q of [-1, 1]) b.add(box(s, .14, .14), c, [0, h, q * s * .4], { glow: true }); } if (k > .8) b.add(cyl(.05, .05, 3, 5), '#6a5fa0', [0, h + 1.5, 0]).ball('#ff3d5a', [0, h + 3, 0], .18, { glow: true }); if (d < 9 && signs.length < 14 && r() < .7) { const o = t.list[i], q = Math.atan2(o.x - x, o.z - z), m = Math.round(q / H) * H; signs.push([x + Math.sin(m) * (s / 2 + .12), Math.min(h - 1, 2.9 + r() * 1.5), z + Math.cos(m) * (s / 2 + .12), m, 4.6]); } });
      for (let i = 0; i < 40; i++) { const q = i / 40 * TAU, R = 100 + r() * 42, w = 8 + r() * 8; tower(mx + Math.cos(q) * R, mz + Math.sin(q) * R, w, w, 14 + r() * 34, tones[i % 4]); }
      const win = paper(256, 256, x => { x.fillStyle = '#120c2a'; x.fillRect(0, 0, 256, 256); const p = rng(5); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const q = p(); x.fillStyle = q < .4 ? '#1f1640' : q < .66 ? '#ffd98a' : q < .8 ? '#7fe3ff' : q < .9 ? '#ff8fe0' : '#4a3a86'; if (i || j < 7) x.fillRect(i * 32 + 7, j * 32 + 6, 18, 20); } }); win.wrapS = win.wrapT = 1000; // 1000: repetir
      const gb = geo(v, col, idx); gb.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); own(gb, basic({ map: win, vertexColors: true, side: T.DoubleSide }));
      // letreiros
      const names = [['BANANA BAR', '#ffe95a'], ['TURBO 24H', '#1ff4ff'], ['CACTO COLA', '#6dff8a'], ['KART CLUB', '#ff5ad8']], neon = paper(512, 512, x => names.forEach(([s, k], i) => { const y = i * 128; x.fillStyle = '#150d30'; x.fillRect(0, y, 512, 128); x.strokeStyle = k; x.lineWidth = 8; x.shadowColor = k; x.shadowBlur = 16; x.strokeRect(14, y + 14, 484, 100); x.font = `400 74px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = k; x.fillText(s, 256, y + 68); x.shadowBlur = 0; }));
      for (const f of [.06, .2, .33, .47, .6, .74, .9]) { const o = t.spot(t.n * f, (f * 100 % 2 > 1 ? 1 : -1) * (HALF + WALL + 2.4)); if (near(o.x, o.z)[0] < 1.6) continue; signs.push([o.x, 3.9, o.z, o.h + Math.PI, 4.4]); tile(o.x, o.z).at(o.x, 0, o.z, o.h).add(cyl(.09, .09, 3.6, 6), '#4a3f80', [0, 1.6, .1]).add(box(4.5, 1.25, .1), '#150d30', [0, 3.9, .08]); }
      const sv = [], su = [], si = []; signs.forEach(([x, y, z, a, w], i) => { const c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, h = w / 8, n = i * 4, v0 = 1 - (i % 4 + 1) / 4; sv.push(x - c, y - h, z + s, x + c, y - h, z - s, x - c, y + h, z + s, x + c, y + h, z - s); su.push(0, v0, 1, v0, 0, v0 + .25, 1, v0 + .25); si.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); });
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sv, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(su, 2)); sg.setIndex(si); own(sg, basic({ map: neon }));
      // postes e a luz deles no asfalto
      const pool = []; for (let i = 6; i < t.n - 6; i += 21) { const s = i % 2 ? 1 : -1, o = t.spot(i, s * (HALF + WALL + 1.1)), k = L.edge[Math.floor(i / 21) % 2], p = t.spot(i, s * (HALF - .4)); tile(o.x, o.z).at(o.x, 0, o.z, o.h + (s > 0 ? H : -H)).add(cyl(.07, .1, 4.6, 6), '#4a3f80', [0, 2.3, 0]).add(box(.1, .1, 2), '#4a3f80', [0, 4.6, .9]).add(box(.34, .1, .9), k, [0, 4.52, 1.7], { glow: true }); const g = rings([[0, 0, k], [1.6, 0, tint.set(k).multiplyScalar(.45).getHex()], [4.4, 0, '#000000']], 14); g.translate(p.x, .05, p.z); pool.push(g); }
      own(T.mergeGeometries(pool), basic({ vertexColors: true, transparent: true, opacity: .42, blending: T.AdditiveBlending, depthWrite: false }));
      const stars = new Bake(); for (let i = 0; i < 130; i++) { const q = r() * TAU, e = .12 + r() * 1.2, R = 215, s = .35 + r() * .6; stars.add(rock(s), i % 5 ? '#ffffff' : '#9fd8ff', [Math.cos(q) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(q) * Math.cos(e) * R], { glow: true }); } stars.add(disc(15, 28), '#fff1c9', [-70, 88, 170], { r: [.45, Math.PI - .39, 0], glow: true }).add(disc(13, 24), '#ffe2ef', [-67.5, 89.5, 168], { r: [.45, Math.PI - .39, 0], glow: true }); const sm = put(stars.build().glow, GLOW); sm.frustumCulled = false; ticks.push((dt, time, cam) => sm.position.set(cam.x, 0, cam.z));
    },
  })[theme]();

  // nuvens
  if (!L.glow) { const k = { vulcao: '#7a3a48', doce: '#ffd0ea' }[theme] ?? '#ffffff'; for (let i = 0; i < 9; i++) { const q = i / 9 * TAU + .2, R = 118 + i % 3 * 24, s = 6 + i % 3 * 2; far.at(mx + Math.cos(q) * R, 34 + i % 4 * 9, mz + Math.sin(q) * R, -q + H, s); for (const [x, y, w] of [[0, 0, 1.1], [1.1, -.1, .75], [-1, -.12, .7], [.3, .38, .7]]) far.ball(k, [x, y, 0], [w, w * .55, w * .6]); } }
  for (const b of [far, ...tiles.values()]) { const q = b.build(); if (q.solid) { const m = put(q.solid, SOLID); if (b !== far) m.castShadow = m.receiveShadow = true; } if (q.glow) put(q.glow, GLOW); }

  // neve, brasas ou granulado em volta da câmera
  function weather(n, color, fall, size, colors) {
    if (calm) return; const S = 26, m = new T.InstancedMesh(rock(size), basic({ color }), n), at = Array.from({ length: n }, () => [r() * S, r() * 13, r() * S, r() * 6]), q = new T.Matrix4(); m.userData.own = true; m.frustumCulled = false; root.add(m);
    if (colors) at.forEach((_, i) => m.setColorAt(i, tint.set(colors[i % colors.length])));
    const wrap = (v, c) => c + ((v - c) % S + S * 1.5) % S - S / 2;
    ticks.push((dt, time, cam) => { at.forEach((p, i) => { p[1] = (p[1] + fall * dt * (1 + i % 3 * .3) + 13) % 13; p[0] += Math.sin(time + p[3]) * dt * .7; m.setMatrixAt(i, q.makeRotationY(time * 2 + p[3]).setPosition(wrap(p[0], cam.x), p[1], wrap(p[2], cam.z))); }); m.instanceMatrix.needsUpdate = true; });
  }
  let flash = 0, shown = -1;
  return {
    L, root,
    flash() { if (!calm) flash = 1; },
    // luzes do portal: acendem uma a uma na contagem e ficam verdes na largada
    lights(n, go) { const k = go ? 9 : n; if (k === shown) return; shown = k; for (let i = 0; i < 3; i++) lamps.setColorAt(i, tint.set(go ? '#3dff6a' : i < n ? '#ff3d3d' : '#4a4060')); lamps.instanceColor.needsUpdate = true; },
    tick(dt, time, cam) { sky.position.copy(cam); sea.position.set(cam.x, -.62, cam.z); if (flash > 0) { flash = Math.max(0, flash - dt * 3); sky.material.color.setScalar(1 + flash * .9); } for (const f of ticks) f(dt, time, cam); },
  };
}
