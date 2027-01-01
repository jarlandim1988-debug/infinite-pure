// Karts do jogador: só aparência, todos andam igual. Frente = +z, rodas em y = 0, banco em y 0,42 e z -0,28.
import * as T from '../vendor/three.js';
import { Part, G, meshOf } from './heroes.js';
const { box, cyl, cone, ring } = G, H = Math.PI / 2, DARK = '#221d2c', bar = (w, h, d) => new T.BoxGeometry(w, h, d);

// Bolinhas mais simples que as dos personagens: são muitas e pequenas.
const BALL = new T.SphereGeometry(1, 12, 9);
class Lite extends Part { ball(color, p, s, o) { return this.add(BALL, color, p, { ...o, s }); } }

export const KARTS = [{ name: 'Clássico' }, { name: 'Banheira' }, { name: 'Carrinho de mercado' }, { name: 'Fórmula P' }, { name: 'Disco voador' }, { name: 'Sofá' }, { name: 'Abóbora' }, { name: 'Foguetinho' }];

const mix = (c, to, k) => new T.Color(c).lerp(new T.Color(to), k);
// Quatro rodas: [metade da largura, z, raio, grossura] da frente e de trás.
function wheels(p, hub, [fx, fz, fr, fw], [bx, bz, br, bw]) {
  for (const k of [-1, 1]) for (const [x, z, r, w] of [[fx, fz, fr, fw], [bx, bz, br, bw]]) p.add(cyl(r, r, w, 18), DARK, [k * x, r, z], { r: [0, 0, H] }).add(cyl(r * .55, r * .55, w + .04, 12), hub, [k * x, r, z], { r: [0, 0, H] }).add(cyl(r * .2, r * .2, w + .08, 8), '#ffffff', [k * x, r, z], { r: [0, 0, H] });
}
const steer = (p, y = 1.03, z = .38, c = '#2a2433') => p.add(cyl(.045, .045, .5, 8), c, [0, y - .18, z + .17], { r: [-.8, 0, 0] }).add(ring(.2, .045, 18), c, [0, y, z], { r: [-.6, 0, 0] });
const pipes = (p, x = .32, y = .55, z = -1.15) => { for (const k of [-1, 1]) p.add(cyl(.11, .14, .5, 12), '#aab2c8', [k * x, y, z], { r: [H, 0, 0] }).add(cyl(.085, .085, .52, 10), '#3a3346', [k * x, y, z - .01], { r: [H, 0, 0] }); };

const MAKE = [
  // Clássico
  (p, c) => { p.add(box(1.25, .32, 2.1, .14), c, [0, .42, 0]).add(box(.9, .24, .9, .1), c, [0, .55, .95]).add(box(.3, .03, .92, .01), '#ffffff', [0, .68, .95]).add(box(1.5, .14, .4, .06), '#2a2433', [0, .34, 1.45]).add(box(1.05, .75, .22, .1), '#2a2433', [0, .85, -.75], { r: [-.15, 0, 0] }).add(box(.7, .42, .06, .03), c, [0, .88, -.88], { r: [-.15, 0, 0] }); steer(p); pipes(p); wheels(p, '#ffd21f', [.8, .82, .36, .34], [.8, -.72, .36, .34]); },
  // Banheira: espuma, torneira e patinho
  (p, c) => {
    p.add(box(1.5, .62, 2.5, .28), '#ffffff', [0, .62, .05]).add(box(1.28, .1, 2.24, .05), '#8fdcff', [0, .93, .05]);
    for (const k of [-1, 1]) p.add(box(.2, .18, 2.4, .08), c, [k * .72, .95, .05]); for (const z of [-1.18, 1.28]) p.add(box(1.5, .2, .22, .09), c, [0, .96, z]);
    for (const [x, z, r] of [[-.45, .5, .2], [.42, .62, .24], [-.15, .8, .2], [.5, .15, .17], [-.52, .1, .18], [.48, -.4, .2], [-.5, -.45, .22], [.15, -.9, .2], [-.2, -.95, .17]]) p.ball('#ffffff', [x, 1, z], [r, r * .8, r]);
    p.limb('#ffc21a', [.35, .98, 1.22], [.35, 1.4, 1.22], .06).limb('#ffc21a', [.35, 1.4, 1.22], [.35, 1.34, .92], .06).ball('#ffd21f', [-.3, 1.17, 1.2], [.17, .14, .2]).ball('#ffd21f', [-.3, 1.36, 1.28], .11).add(cone(.05, .1, 6), '#ff8a1f', [-.3, 1.35, 1.42], { r: [H, 0, 0] });
    p.limb('#c9d1e4', [-.55, .9, -1.2], [-.55, 2.15, -1.3], .045).limb('#c9d1e4', [-.55, 2.15, -1.3], [-.2, 2.25, -1], .045).add(cyl(.09, .24, .16, 12), '#c9d1e4', [-.14, 2.2, -.94], { r: [.5, 0, .3] });
    wheels(p, '#ffc21a', [.68, .85, .27, .26], [.68, -.75, .27, .26]); pipes(p, .32, .52, -1.2);
  },
  // Carrinho de mercado: grade de arame e as compras na frente
  (p, c) => {
    const wire = '#c3cbdd'; p.add(bar(1.16, .06, 2.05), '#8b93a8', [0, .42, .05]);
    for (const k of [-1, 1]) { for (const y of [.62, .84]) p.add(bar(.045, .045, 2.15), wire, [k * (.6 + (y - .42) * .2), y, .05]); p.add(bar(.09, .1, 2.25), c, [k * .72, 1.06, .05]); for (let i = 0; i < 8; i++) p.add(bar(.04, .64, .04), wire, [k * .65, .74, -.9 + i * .28], { r: [0, 0, -k * .18] }); }
    for (const z of [-1.03, 1.14]) { for (const y of [.62, .84]) p.add(bar(1.34, .045, .045), wire, [0, y, z]); p.add(bar(1.5, .1, .09), c, [0, 1.06, z]); for (let i = 0; i < 6; i++) p.add(bar(.04, .64, .04), wire, [-.55 + i * .22, .74, z]); }
    for (const k of [-1, 1]) p.limb('#8b93a8', [k * .6, 1.06, -1.03], [k * .6, 1.3, -1.35], .045); p.add(cyl(.085, .085, 1.34, 12), c, [0, 1.3, -1.35], { r: [0, 0, H] });
    p.add(box(.34, .6, .3, .04), '#ffffff', [-.34, .98, .85]).add(box(.35, .2, .31, .03), '#38b6ff', [-.34, 1, .85]).ball('#ff8a1f', [.1, .78, .9], .17).ball('#ff8a1f', [.34, .78, .74], .17).ball('#e8202c', [.24, .96, .86], .15).limb('#e0a45a', [.45, .8, .95], [.6, 1.5, .7], .1).ball('#3fbf52', [-.02, .78, .62], [.2, .18, .2]);
    wheels(p, '#aab2c8', [.62, .85, .2, .16], [.62, -.8, .2, .16]); for (const k of [-1, 1]) for (const z of [-.8, .85]) p.add(bar(.05, .2, .1), '#8b93a8', [k * .74, .32, z]);
  },
  // Fórmula P
  (p, c) => {
    const d = mix(c, '#1c1230', .45); p.add(box(.78, .34, 1.9, .14), c, [0, .42, -.3]).add(cone(.36, 1.5, 12), c, [0, .4, 1.25], { r: [H, 0, 0], s: [1, 1, .62] }).add(box(.16, .04, 1.3, .015), '#ffffff', [0, .58, .95], { r: [.13, 0, 0] });
    for (const k of [-1, 1]) p.add(box(.42, .34, 1.1, .12), d, [k * .56, .42, -.35]).add(bar(.3, .2, .03), DARK, [k * .56, .44, .21]).add(bar(.06, .44, .5), d, [k * .8, .98, -1.22]).add(bar(.05, .2, .44), d, [k * .86, .32, 1.72]);
    p.add(box(1.75, .07, .42, .03), c, [0, .24, 1.72]).add(box(1.6, .06, .2, .02), '#ffffff', [0, .34, 1.58]).add(box(1.66, .07, .42, .03), c, [0, 1.16, -1.22]).add(box(1.6, .06, .22, .02), '#ffffff', [0, 1.02, -1.3]).add(box(.1, .5, .22, .03), DARK, [0, .78, -1.12]).add(box(.62, .6, .2, .08), DARK, [0, .8, -.72], { r: [-.15, 0, 0] });
    steer(p, .98, .34); pipes(p, .2, .46, -1.2); wheels(p, c, [.82, 1.02, .34, .32], [.84, -.82, .44, .44]);
  },
  // Disco voador: flutua um pouquinho, com luzes em volta
  (p, c) => {
    p.add(G.BALL, '#b9c3da', [0, .52, 0], { s: [1.32, .27, 1.42] }).ball('#8792b0', [0, .4, 0], [.86, .24, .92]).add(ring(1.24, .1, 40), c, [0, .54, 0], { r: [H, 0, 0], s: [1, 1.07, 1] }).add(cyl(.72, .82, .12, 28), c, [0, .74, -.1]).add(cyl(.6, .6, .14, 24), '#3a3346', [0, .75, -.1]);
    for (let i = 0; i < 12; i++) { const q = i / 12 * 6.283; p.ball(i % 2 ? '#fff06a' : '#5ff4ff', [Math.sin(q) * 1.16, .63, Math.cos(q) * 1.24], .085, { glow: true }); }
    p.add(new T.CircleGeometry(.72, 24), '#7dffea', [0, .17, 0], { r: [H, 0, 0], glow: true }).add(ring(.72, .06, 28), '#5ff4ff', [0, .18, 0], { r: [H, 0, 0], glow: true });
    for (const k of [-1, 1]) p.limb('#aab2c8', [k * .5, .74, -.85], [k * .68, 1.5, -1.05], .03).ball(k > 0 ? '#ff5ad0' : '#fff06a', [k * .7, 1.56, -1.07], .1, { glow: true });
    p.add(box(.85, .55, .16, .07), c, [0, .98, -.74], { r: [-.15, 0, 0] }); steer(p, 1.02, .36);
  },
  // Sofá com abajur
  (p, c) => {
    const d = mix(c, '#1c1230', .22), l = mix(c, '#ffffff', .4); p.add(box(1.55, .36, 1.5, .12), d, [0, .46, -.12]).add(box(1.1, .2, 1.05, .09), l, [0, .68, .02]).add(box(1.7, .95, .36, .16), c, [0, .88, -.88], { r: [-.1, 0, 0] });
    for (const k of [-1, 1]) p.add(box(.34, .5, 1.5, .15), c, [k * .76, .74, -.08]).add(cyl(.17, .17, 1.45, 14), c, [k * .76, .98, -.08], { r: [H, 0, 0] }).add(cyl(.1, .1, .04, 12), l, [k * .76, .98, .66], { r: [H, 0, 0] }).add(box(.46, .46, .14, .07), k > 0 ? '#ffd21f' : '#ffffff', [k * .36, 1.02, -.68], { r: [-.25, 0, k * .2] });
    p.add(box(1.3, .12, .5, .05), '#8a5a34', [0, .36, .95]).limb('#8a5a34', [-.76, 1.14, -.5], [-.76, 1.75, -.55], .035).add(cyl(.13, .27, .3, 14, true), '#fff0b0', [-.76, 1.85, -.55], { glow: true });
    for (const k of [-1, 1]) p.ball('#fff3b0', [k * .45, .4, 1.2], [.12, .1, .05], { glow: true });
    steer(p, 1.05, .45); pipes(p, .4, .4, -1.08); wheels(p, '#c98a3a', [.66, .78, .27, .26], [.66, -.75, .27, .26]);
  },
  // Abóbora com carinha na frente
  (p, c) => {
    for (let i = 0; i < 10; i++) { const q = i / 10 * 6.283; p.add(G.BALL, i % 2 ? '#ff8a1f' : '#f5760f', [Math.sin(q) * .58, .68, Math.cos(q) * .72], { r: [0, q, 0], s: [.46, .5, .5] }); }
    p.ball('#a84c0a', [0, .98, -.1], [.68, .2, .75]).add(ring(.78, .07, 28), c, [0, 1.06, -.05], { r: [H, 0, 0], s: [1, 1.12, 1] });
    for (const k of [-1, 1]) p.add(new T.CircleGeometry(.15, 3), '#fff06a', [k * .27, .88, 1.16], { r: [-.25, k * .3, H], glow: true }).limb('#3fae4a', [k * .75, .5, -.95], [k * .98, .75, .1], .05, .04).limb('#3fae4a', [k * .98, .75, .1], [k * .75, .5, .95], .04, .05);
    p.add(new T.CircleGeometry(.07, 3), '#fff06a', [0, .74, 1.24], { r: [-.1, 0, H], glow: true }); for (let i = -2; i <= 2; i++) p.add(bar(.13, .11, .03), '#fff06a', [i * .13, .58 + Math.abs(i) * .035, 1.23 - Math.abs(i) * .035], { r: [.1, i * .16, i * .25], glow: true });
    p.limb('#3fae4a', [0, .95, -1.02], [.1, 1.9, -1.28], .06, .045).add(box(.72, .42, .04, .015), c, [-.27, 1.72, -1.24], { r: [0, 0, .08] }).ball('#3fae4a', [.3, 1.12, -.95], [.3, .05, .2], { r: [0, .6, .3] });
    steer(p, 1.14, .42, '#3fae4a'); pipes(p, .3, .5, -1.2); wheels(p, c, [.8, .8, .33, .2], [.8, -.72, .36, .22]);
  },
  // Foguetinho
  (p, c) => {
    p.add(cyl(.56, .56, 1.75, 22), '#f4f6ff', [0, .62, -.1], { r: [H, 0, 0] }).add(cone(.56, .95, 22), c, [0, .62, 1.24], { r: [H, 0, 0] }).ball('#ffffff', [0, .62, 1.7], .08).add(cyl(.575, .575, .2, 22), c, [0, .62, .62], { r: [H, 0, 0] }).add(cyl(.5, .58, .28, 22), c, [0, .62, -1.02], { r: [H, 0, 0] }).add(cyl(.44, .3, .3, 18), '#4a4258', [0, .62, -1.24], { r: [H, 0, 0] }).add(new T.CircleGeometry(.36, 18), '#ffb01f', [0, .62, -1.4], { r: [0, Math.PI, 0], glow: true });
    for (const k of [-1, 1]) p.add(new T.ConeGeometry(.55, .95, 3), c, [k * .78, .66, -.98], { r: [0, 0, -k * H], s: [1, 1, .16] }).add(ring(.17, .05, 16), '#ffc21a', [k * .55, .68, .2], { r: [0, H, 0] }).add(cyl(.16, .16, .05, 14), '#5ff4ff', [k * .55, .68, .2], { r: [0, 0, H] });
    p.add(bar(.1, .85, .6), c, [0, 1.3, -1.02], { r: [-.45, 0, 0] }).ball('#3a3346', [0, 1.05, -.12], [.44, .14, .68]).add(cyl(.46, .46, .36, 18, true), '#9feeff', [0, 1.14, .46], { r: [-.5, 0, 0], s: [1, 1, .4] });
    steer(p, 1.2, .36); wheels(p, '#ffd21f', [.62, .78, .26, .22], [.66, -.62, .28, .24]);
  },
];

const built = new Map();
// Modelo pronto, pintado com a cor do jogador. A geometria fica guardada para as próximas corridas.
export function kartModel(id, color = '#ffffff') {
  id = Number.isInteger(id) && MAKE[id] ? id : 0; const key = id + String(color); if (!built.has(key)) { const p = new Lite(); MAKE[id](p, color); built.set(key, p.build()); }
  return meshOf(built.get(key));
}
