// Objetos 3D dos minigames.
import * as T from '../vendor/three.js';
import { Part, G, meshOf } from './heroes.js';
const { box, cyl, cone, ring } = G, H = Math.PI / 2;
const MAKE = {
  bigorna: p => p.add(box(1.5, .4, .7, .06), '#6b7594', [0, .35, 0]).add(cone(.33, .8, 12), '#6b7594', [-1, .37, 0], { r: [0, 0, H] }).add(box(.6, .5, .5), '#565f7a', [0, 0, 0]).add(box(1.1, .25, .8, .06), '#6b7594', [0, -.32, 0]).add(box(1.4, .05, .55, .02), '#a5afcc', [0, .56, 0]),
  piano: p => { p.add(box(1.6, 1.35, .6, .08), '#8a3320', [0, .1, -.15]).add(box(1.6, .16, .5, .05), '#6d2616', [0, -.05, .32]).add(box(1.45, .07, .3, .02), '#ffffff', [0, .06, .36]).add(box(1.4, .4, .05), '#b0492f', [0, .48, .16]); for (let i = 0; i < 9; i++) p.add(box(.07, .06, .17, .01), '#17131f', [-.62 + i * .155, .11, .3]); for (const x of [-.7, .7]) p.add(box(.14, .55, .14), '#6d2616', [x, -.35, .45]); },
  vaca: p => { p.ball('#ffffff', [0, 0, 0], [.75, .5, .45]).ball('#2a2430', [-.25, .22, .25], [.25, .22, .2]).ball('#2a2430', [.2, .1, -.32], [.25, .25, .15]).ball('#ffffff', [.75, .32, 0], [.32, .32, .3]).ball('#ff9ecb', [.98, .2, 0], [.18, .17, .24]).ball('#ff9ecb', [-.1, -.45, 0], [.2, .13, .18]); for (const z of [-1, 1]) { p.ball('#17131f', [1, .42, z * .13], .05).add(cone(.06, .2), '#ead9b0', [.68, .68, z * .17]).ball('#2a2430', [.62, .5, z * .3], [.08, .06, .14]); for (const x of [-.4, .4]) p.add(cyl(.09, .1, .4), '#ffffff', [x, -.55, z * .2]).add(cyl(.11, .11, .1), '#2a2430', [x, -.76, z * .2]); } },
  moeda: p => p.add(cyl(.42, .42, .12, 28), '#ffc21a', [0, 0, 0], { r: [H, 0, 0] }).add(ring(.38, .06), '#ffe27a', [0, 0, .05]).add(ring(.38, .06), '#ffe27a', [0, 0, -.05]).add(box(.1, .36, .2, .03), '#fff0b0'),
  falsa: p => { p.ball('#8b5fd6', [0, .08, 0], [.42, .38, .34]).add(box(.4, .22, .36, .06), '#8b5fd6', [0, -.24, .03]); for (const x of [-.15, .15]) p.ball('#1c1230', [x, .08, .28], [.11, .13, .1]); for (const x of [-.12, 0, .12]) p.add(box(.05, .15, .05, .01), '#1c1230', [x, -.28, .2]); },
  bomba: p => p.ball('#2c2540', [0, 0, 0], .55).add(cyl(.17, .19, .18), '#4a4060', [0, .56, 0]).limb('#d9b98a', [0, .62, 0], [.16, .86, 0], .035).ball('#ffffff', [-.2, .24, .42], [.09, .13, .05], { r: [0, 0, .6] }),
  faisca: p => { for (const r of [0, .8, 1.6]) p.add(new T.IcosahedronGeometry(.15, 0), r ? '#ffd21f' : '#ffffff', [0, 0, 0], { r: [r, r, 0], glow: true, s: 1 - r * .15 }); },
  melancia: p => { p.ball('#3fbf52', [0, .75, 0], [1.05, .78, .85]); for (let i = 0; i < 8; i++) p.add(new T.TorusGeometry(.8, .06, 6, 28, Math.PI), '#1b7a37', [0, .75, 0], { r: [i * Math.PI / 8, 0, H], s: [.98, 1.32, 1.06] }); p.add(cyl(.05, .07, .22), '#7a5a30', [1.05, .8, 0], { r: [0, 0, -H] }); },
  fatia: p => p.add(new T.CylinderGeometry(.8, .8, .3, 24, 1, false, 0, Math.PI), '#3fbf52', [0, 0, 0], { r: [H, 0, 0] }).add(new T.CylinderGeometry(.68, .68, .34, 24, 1, false, 0, Math.PI), '#ff4b5c', [0, 0, 0], { r: [H, 0, 0] }),
  martelo: p => p.add(cyl(.06, .07, 1.3), '#b07a45', [0, .5, 0]).add(cyl(.3, .3, .8), '#ff3d5a', [0, 1.15, 0], { r: [H, 0, 0] }).add(cyl(.33, .33, .14), '#ffd21f', [0, 1.15, .4], { r: [H, 0, 0] }).add(cyl(.33, .33, .14), '#ffd21f', [0, 1.15, -.4], { r: [H, 0, 0] }),
  tomate: p => p.ball('#f03a34', [0, 0, 0], [.3, .27, .3]).add(cone(.17, .1, 5), '#2fae4a', [0, .27, 0]),
  prato: p => p.add(cyl(.62, .34, .11, 28), '#ffffff').add(cyl(.5, .5, .02, 28), '#a9dcff', [0, .055, 0]),
  alvo: p => { for (const [r, c, z] of [[1.55, '#ffffff', 0], [1.2, '#ff3d4d', .05], [.8, '#ffffff', .1], [.4, '#ff3d4d', .15]]) p.add(cyl(r, r, .16, 32), c, [0, 0, z], { r: [H, 0, 0] }); p.add(box(.2, 1.4, .15), '#9a6a3c', [0, -1.7, -.12]); },
  nuvem: p => p.ball('#ffffff', [0, 0, 0], [1.2, .6, .7]).ball('#ffffff', [.95, -.08, 0], [.75, .42, .5]).ball('#ffffff', [-.95, -.1, .1], [.7, .4, .5]).ball('#ffffff', [.25, .4, 0], [.7, .5, .55]),
  arvore: p => p.add(cyl(.16, .22, .9), '#9a6a3c', [0, .45, 0]).ball('#37b34a', [0, 1.35, 0], [.75, .7, .75]).ball('#4cc95e', [.3, 1.8, .15], .45).ball('#37b34a', [-.35, 1.7, -.1], .42),
  palmeira: p => { for (let i = 0; i < 5; i++) p.add(cyl(.13, .17, .42), '#b98a55', [i * i * .025, .2 + i * .36, 0], { r: [0, 0, -.05 * i] }); for (let i = 0; i < 7; i++) { const q = i / 7 * 6.28; p.ball(i % 2 ? '#37b34a' : '#4cc95e', [.45 + Math.cos(q) * .55, 1.95, Math.sin(q) * .55], [.6, .07, .2], { r: [0, -q, -.35] }); } },
  presente: p => p.add(box(.9, .8, .9, .06), '#ff5a8a', [0, .4, 0]).add(box(.94, .84, .2, .03), '#ffd21f', [0, .4, 0]).add(box(.2, .84, .94, .03), '#ffd21f', [0, .4, 0]).ball('#ffd21f', [.15, .92, 0], [.18, .1, .1]).ball('#ffd21f', [-.15, .92, 0], [.18, .1, .1]),
  kart: p => { p.add(box(1.25, .32, 2.1, .14), '#ffffff', [0, .42, 0]).add(box(.9, .24, .9, .1), '#ffffff', [0, .55, .95]).add(box(1.5, .14, .4, .06), '#2a2433', [0, .34, 1.45]).add(box(1.05, .75, .22, .1), '#2a2433', [0, .85, -.75], { r: [-.15, 0, 0] }).add(cyl(.045, .045, .5), '#2a2433', [0, .85, .55], { r: [-.8, 0, 0] }).add(ring(.2, .045), '#2a2433', [0, 1.03, .38], { r: [-.6, 0, 0] }); for (const k of [-1, 1]) { p.add(cyl(.11, .14, .5), '#aab2c8', [k * .32, .55, -1.15], { r: [H, 0, 0] }); for (const z of [-.72, .82]) p.add(cyl(.36, .36, .34), '#221d2c', [k * .8, .36, z], { r: [0, 0, H] }).add(cyl(.17, .17, .37), '#ffd21f', [k * .8, .36, z], { r: [0, 0, H] }); } },
  casca: p => { p.ball('#ffd21f', [0, .22, 0], [.2, .26, .2]); for (let i = 0; i < 4; i++) { const q = i * H + .4; p.ball('#ffd21f', [Math.cos(q) * .38, .1, Math.sin(q) * .38], [.4, .07, .15], { r: [0, -q, -.25] }); } p.add(cyl(.05, .07, .14), '#6b3a1c', [0, .5, 0]); },
  caixa: p => p.add(box(1.1, 1.1, 1.1, .16), '#ff5ad0').add(box(.34, 1.14, 1.14, .05), '#ffd21f').add(box(1.14, .34, 1.14, .05), '#ffd21f'),
  turbo: p => { p.add(box(2.6, .05, 2.6, .02), '#2b6bff', [0, .04, 0]); for (const z of [-.75, 0, .75]) for (const k of [-1, 1]) p.add(box(.95, .06, .28, .02), '#5ff4ff', [k * .36, .08, z], { r: [0, k * .7, 0], glow: true }); },
  pinheiro: p => { p.add(cyl(.16, .2, .6), '#7a5638', [0, .3, 0]); for (const [y, r] of [[1, .95], [1.6, .75], [2.15, .5]]) p.add(cone(r, 1, 10), '#3f9e86', [0, y, 0]).add(cone(r * .72, .5, 10), '#ffffff', [0, y + .27, 0]); },
  rocha: p => p.add(new T.IcosahedronGeometry(.9, 0), '#4a3a4e', [0, .5, 0]).add(new T.IcosahedronGeometry(.6, 0), '#5c4860', [.7, .3, .3]).add(new T.IcosahedronGeometry(.28, 0), '#ff7a1a', [-.3, 1.1, .5], { glow: true }),
  bola: p => { p.ball('#ff3d5a', [0, 0, 0], 1); for (const r of [0, H]) p.add(new T.TorusGeometry(.95, .13, 8, 32), '#ffffff', [0, 0, 0], { r: [0, r, 0] }); p.add(new T.TorusGeometry(.95, .13, 8, 32), '#ffd21f', [0, 0, 0], { r: [H, 0, 0] }); },
  casa: p => p.add(box(1.5, 1.1, 1.3, .06), '#fff3dc', [0, .55, 0]).add(cone(1.25, .9, 4), '#ff5a4b', [0, 1.5, 0], { r: [0, Math.PI / 4, 0] }).add(box(.42, .7, .08), '#8a5a34', [0, .36, .66]).add(box(.3, .3, .08), '#8fdcff', [.45, .68, .66]).add(box(.3, .3, .08), '#8fdcff', [-.45, .68, .66]).add(box(.22, .5, .22), '#b0563f', [.45, 1.65, 0]),
  machado: p => p.add(cyl(.055, .065, 1.3), '#b07a45', [0, .5, 0]).add(box(.12, .42, .5, .03), '#c9d1e4', [0, 1.02, .22]).add(box(.14, .3, .2, .03), '#e8202c', [0, 1.02, -.08]),
  vara: p => p.limb('#9a6a3c', [0, 0, 0], [0, 1.9, 0], .05, .02).add(cyl(.1, .1, .16), '#38b6ff', [0, .3, 0], { r: [0, 0, H] }),
  boia: p => p.ball('#ff2f45', [0, .1, 0], [.34, .3, .34]).ball('#ffffff', [0, -.06, 0], [.33, .26, .33]).add(cyl(.05, .05, .4), '#ffd21f', [0, .5, 0]),
  peixe: p => p.ball('#ff9a2e', [0, 0, 0], [.5, .28, .16]).add(cone(.26, .36, 4), '#ff7a1a', [-.58, 0, 0], { r: [0, 0, -H], s: [1, 1, .3] }).ball('#ffffff', [.28, .07, .12], .08).ball('#17131f', [.3, .07, .18], .045).add(cone(.14, .24, 4), '#ff7a1a', [0, .28, 0], { s: [1, 1, .3] }),
  copo: p => p.add(new T.CylinderGeometry(.62, .86, 1.5, 28, 1, true), '#ff3d5a', [0, .75, 0]).add(cyl(.62, .62, .08, 28), '#d6243f', [0, 1.5, 0]).add(ring(.86, .07), '#ffd21f', [0, .07, 0], { r: [H, 0, 0] }).add(cyl(.755, .775, .16, 28), '#ffffff', [0, .72, 0]),
  seta: p => p.add(cone(.24, .42, 4), '#ffd21f', [0, 0, 0], { r: [Math.PI, 0, 0], glow: true }),
};
const cache = {};
export function prop(kind) { if (!cache[kind]) { const p = new Part(); MAKE[kind](p); cache[kind] = p.build(); } return meshOf(cache[kind]); }

// Chão: laje arredondada com ladrilhos e pedra embaixo.
// Chão e troncos ficam guardados por tamanho e cor: refazer a cada rodada gastava memória da placa de vídeo.
const kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return meshOf(kept.get(key)); };
export const island = (w, d, a, b, { side = '#9a6a3c', tile = 1, round = false } = {}) => once(['chao', w, d, a, b, side, tile, round].join(), () => buildIsland(w, d, a, b, side, tile, round));
function buildIsland(w, d, a, b, side, tile, round) {
  const p = new Part();
  if (round) { p.add(cyl(w / 2, w / 2, .3, 48), a, [0, -.15, 0]).add(cyl(w / 2 * .98, w / 2 * .6, 1.4, 48), side, [0, -1, 0]).add(ring(w / 2 - .12, .1, 56), b, [0, 0, 0], { r: [H, 0, 0] }).add(cyl(w * .3, w * .3, .04, 48), b, [0, 0, 0]); return p.build(); }
  p.add(box(w + .5, .5, d + .5, .2), a, [0, -.26, 0]).add(box(w + .1, 1, d + .1, .3), side, [0, -.95, 0]);
  const nx = Math.max(1, Math.round(w / tile)), nz = Math.max(1, Math.round(d / tile)), g = new T.BoxGeometry(w / nx, .03, d / nz);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if ((i + j) % 2) p.add(g, b, [(i + .5) * w / nx - w / 2, 0, (j + .5) * d / nz - d / 2]);
  return p.build();
}
export const log = (len, r) => once(['tronco', len, r].join(), () => buildLog(len, r));
function buildLog(len, r) {
  const p = new Part().add(cyl(r, r, len, 18), '#a8703d', [0, 0, 0], { r: [0, 0, H] });
  for (const k of [-1, 1]) p.add(cyl(r * .86, r * .86, .05, 18), '#f0cf98', [k * len / 2, 0, 0], { r: [0, 0, H] }).add(ring(r * .5, r * .06), '#c99a5c', [k * (len / 2 + .03), 0, 0], { r: [0, H, 0] });
  for (let i = 0; i < 6; i++) { const q = i / 6 * 6.28; p.add(box(len * .96, .05, .07, .02), '#7d4f28', [0, Math.cos(q) * r, Math.sin(q) * r], { r: [q, 0, 0] }); }
  for (let x = -len / 2 + 1; x < len / 2; x += 2) p.add(cyl(r * 1.05, r * 1.05, .25, 18), '#ff3d5a', [x, 0, 0], { r: [0, 0, H] });
  return p.build();
}
export function fence(len, h) {
  const p = new Part().add(box(len, h * .3, .16), '#ffffff', [0, h * .28, 0]).add(box(len, h * .25, .14), '#ff3d5a', [0, -h * .15, 0]);
  for (let x = -len / 2 + .2; x <= len / 2; x += 1.4) p.add(box(.2, h, .22), '#ffd21f', [x, 0, 0]);
  return meshOf(p.build());
}
