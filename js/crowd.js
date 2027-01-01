// Plateia: bichinhos coloridos pulando na arquibancada. Uma malha instanciada só, com o pulo feito na placa de vídeo.
import * as T from '../vendor/three.js';
import { Part, G, meshOf } from './heroes.js';

const COLORS = ['#ff5a6e', '#ffb13d', '#ffe14a', '#5fd96a', '#3dbdff', '#9a7bff', '#ff86d0', '#ffffff', '#2fd6c3'];
const clock = { value: 0 }, wild = { value: 0 };
let body, mat; const benches = new Map();
function make() {
  const p = new Part(), big = new T.SphereGeometry(1, 11, 8), tiny = new T.SphereGeometry(1, 7, 5), put = (g, c, at, s) => p.add(g, c, at, { s }); put(big, '#ffffff', [0, .36, 0], [.3, .38, .27]); for (const k of [-1, 1]) { put(tiny, '#ffffff', [k * .1, .5, .23], [.08, .1, .05]); put(tiny, '#17131f', [k * .1, .5, .275], [.035, .05, .02]); put(tiny, '#ffffff', [k * .29, .42, .02], [.07, .15, .07]); } put(tiny, '#5c0f1c', [0, .32, .25], [.07, .05, .03]);
  body = p.build().solid;
  mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6 });
  mat.onBeforeCompile = s => {
    s.uniforms.uT = clock; s.uniforms.uWild = wild;
    s.vertexShader = 'uniform float uT; uniform float uWild;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3][0] * 3.7 + instanceMatrix[3][1] * 5.3 + instanceMatrix[3][2];
      float hop = abs(sin(uT * (3.2 + fract(ph) * 2.0 + uWild * 3.0) + ph * 6.0));
      transformed.y *= 0.92 + hop * 0.14; transformed.y += hop * (0.05 + uWild * 0.32) * step(0.35 - uWild * 0.3, fract(ph * 1.7));`);
  };
}
// Arquibancada reta no fundo da arena. Devolve a função que a anima.
export function stands(st, { x = 0, y = -.3, z = -6, w = 9, rows = 3, turn = 0, color = '#7f6bff', haze = null, fog = .42 } = {}) {
  const mist = haze && new T.Color(haze), far = c => { const k = new T.Color(c); return mist ? k.lerp(mist, fog) : k; }; if (mist) color = '#' + far(color).getHexString();
  if (!body) make();
  const key = [w, rows, color, haze].join(); if (!benches.has(key)) { const p = new Part(); for (let r = 0; r < rows; r++) p.add(G.box(w + .6, .5, .78, .08), r % 2 ? '#' + far('#ffffff').getHexString() : color, [0, r * .5, -r * .78]); p.add(G.box(w + .9, .35, rows * .78 + .5, .1), '#' + far('#4a3a9e').getHexString(), [0, -.35, -(rows - 1) * .39]); benches.set(key, p.build()); }
  const g = new T.Group(); g.add(meshOf(benches.get(key))); g.position.set(x, y, z); g.rotation.y = turn;
  const per = Math.floor(w / .74), m = new T.InstancedMesh(body, mat, per * rows), at = new T.Matrix4(); m.userData.crowd = true;
  for (let r = 0, i = 0; r < rows; r++) for (let k = 0; k < per; k++, i++) { const s = .82 + ((k * 7 + r * 13) % 5) * .07; at.makeScale(s, s, s).setPosition((k - (per - 1) / 2) * .74 + (r % 2 ? .2 : -.1), r * .5 + .25, -r * .78 + .05); m.setMatrixAt(i, at); m.setColorAt(i, far(COLORS[(k * 5 + r * 3 + (k * r) % 4) % COLORS.length])); }
  g.add(m); st.set.add(g); wild.value = 0;
  return dt => { clock.value = st.t; st.cheer = Math.max(0, (st.cheer ?? 0) - dt * .45); wild.value += (Math.min(1, st.cheer) - wild.value) * Math.min(1, dt * 6); };
}
