// Os doze personagens em 3D, feitos por código. Frente = +z, pés em y = 0, cerca de 2,5 de altura.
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
// Skins à venda na loja. As de 1 a 31 são prêmios de missão.
export const SHOP_SKINS = [
  { id: 32, name: 'Hélice' }, { id: 33, name: 'Ovo frito' }, { id: 34, name: 'Patinho' }, { id: 35, name: 'Laço gigante' }, { id: 36, name: 'Abajur' }, { id: 37, name: 'Bolo' }, { id: 38, name: 'Sorvete' }, { id: 39, name: 'Hambúrguer' },
  { id: 40, name: 'Vaso de planta' }, { id: 41, name: 'Rosquinha' }, { id: 42, name: 'Bombeiro' }, { id: 43, name: 'Detetive' }, { id: 44, name: 'Arco-íris' }, { id: 45, name: 'Galáxia' }, { id: 46, name: 'Holograma' }, { id: 47, name: 'Chocolate' },
];
// Danças da vitória; a 0 é a comemoração própria de cada personagem.
export const DANCES = [{ name: 'Da personagem' }, { name: 'Passinho' }, { name: 'Robozinho' }, { name: 'Minhoca' }, { name: 'Moonwalk' }, { name: 'Helicóptero' }, { name: 'Sambadinha' }, { name: 'Cambalhota' }, { name: 'Levitar' }, { name: 'Coreografia' }, { name: 'Bate-cabeça' }];

const { Vector3: V, Color } = T;
const { PI, abs, min, max, floor, exp, sin: S, cos: C } = Math;
const up = new V(0, 1, 0);

// Peça pequena leva menos triângulos: no tamanho em que aparece, ninguém nota.
const BALL = new T.SphereGeometry(1, 20, 14);
const BALLS = [[.05, 6, 4], [.1, 9, 6], [.19, 12, 8], [.36, 16, 10], [Infinity, 22, 14]].map(([r, w, h]) => [r, new T.SphereGeometry(1, w, h)]);
const ballFor = r => BALLS.find(b => r <= b[0])[1];
const slices = (r, n) => min(n, r < .06 ? 6 : r < .11 ? 8 : r < .2 ? 12 : r < .42 ? 16 : r < .78 ? 20 : 64);
// Com índice, cada vértice é calculado uma vez só em vez de uma por triângulo.
function indexed(geo) {
  if (geo.index) return geo.clone();
  const p = geo.attributes.position, n = geo.attributes.normal, seen = new Map(), P = [], N = [], I = [];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)], k = v.map(x => Math.round(x * 5e3)).join();
    if (!seen.has(k)) { seen.set(k, P.length / 3); P.push(v[0], v[1], v[2]); N.push(v[3], v[4], v[5]); }
    I.push(seen.get(k));
  }
  return solid(P, I, N);
}
function solid(P, I, N) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
  if (N) g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); else g.computeVertexNormals();
  return g;
}

// Junta várias formas coloridas em uma malha só, para o celular aguentar.
// color pode ser uma função (x, y, z) da forma original, para degradês e listras.
export class Part {
  constructor(tint, fx = false) { this.solid = []; this.glow = []; this.tint = tint; this.fx = fx; this.face = false; }
  add(geo, color, p = [0, 0, 0], { r = [0, 0, 0], s = 1, glow = false } = {}) {
    if (geo === BALL) geo = ballFor(typeof s === 'number' ? s : max(...s));
    const g = indexed(geo), pos = g.attributes.position, n = pos.count, a = new Float32Array(n * 3), c = new Color();
    const paint = typeof color === 'function' ? color : null; if (!paint) { c.set(color); if (this.tint) this.tint(c, this.face, glow); }
    for (let i = 0; i < n; i++) { if (paint) { c.set(paint(pos.getX(i), pos.getY(i), pos.getZ(i))); if (this.tint) this.tint(c, this.face, glow); } a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.applyMatrix4(new T.Matrix4().compose(new V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), typeof s === 'number' ? new V(s, s, s) : new V(...s)));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    // skins animadas: posição no corpo inteiro e, no fim, 1 para o que é rosto (não muda de cor)
    if (this.fx && !glow) { const f = new Float32Array(n * 4); for (let i = 0; i < n; i++) f.set([pos.getX(i), pos.getY(i), pos.getZ(i), +this.face], i * 4); g.setAttribute('fx', new T.BufferAttribute(f, 4)); }
    (glow ? this.glow : this.solid).push(g);
    return this;
  }
  ball(color, p, s, o) { return this.add(BALL, color, p, { ...o, s }); }
  limb(color, a, b, r, r2 = r) {
    const A = new V(...a), B = new V(...b), d = B.clone().sub(A), q = new T.Quaternion().setFromUnitVectors(up, d.clone().normalize()), e = new T.Euler().setFromQuaternion(q);
    this.add(new T.CylinderGeometry(r2, r, d.length(), slices(max(r, r2), 14), 1, true), color, A.clone().add(B).multiplyScalar(0.5).toArray(), { r: [e.x, e.y, e.z] });
    return this.ball(color, a, r).ball(color, b, r2);
  }
  build([x, y, z] = [0, 0, 0]) {
    if (this.fx) for (const g of this.solid) { const f = g.attributes.fx; for (let i = 0; i < f.count; i++) f.setXYZ(i, f.getX(i) + x, f.getY(i) + y, f.getZ(i) + z); }
    return { solid: this.solid.length ? T.mergeGeometries(this.solid) : null, glow: this.glow.length ? T.mergeGeometries(this.glow) : null };
  }
}
const boxes = new Map();
const box = (w, h, d, r = 0.05) => {
  const k = [w, h, d, r].join(); if (boxes.has(k)) return boxes.get(k);
  const [, mid, big] = [w, h, d].sort((a, b) => a - b), g = big < .12 || mid < .07 ? new T.BoxGeometry(w, h, d) : indexed(new T.RoundedBoxGeometry(w, h, d, mid > .45 ? 2 : 1, min(r, w / 2.1, h / 2.1, d / 2.1)));
  boxes.set(k, g); return g;
};
const cyl = (a, b, h, n = 20, open = false) => new T.CylinderGeometry(a, b, h, slices(max(a, b), n), 1, open);
const cone = (r, h, n = 12) => new T.ConeGeometry(r, h, r < .061 ? min(n, 6) : n);
const ring = (R, r, a = 28) => new T.TorusGeometry(R, r, r < .03 ? 4 : r < .07 ? 5 : 8, min(a, R < .08 ? 8 : R < .2 ? 12 : R < .4 ? 18 : R < .7 ? 22 : 64));
export const G = { box, cyl, cone, ring, BALL };

const SOLID = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 });
const GLOW = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const GOLD = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.85 });
const ICE = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.15 });
const CHOCO = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.06 });
const BURNT = new T.MeshStandardMaterial({ color: '#2a2430', roughness: 0.95 });
const GLASS = new T.MeshStandardMaterial({ color: '#cfeeff', transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
export const MATS = { SOLID, GLOW };

// Skins animadas: um material comum com um trecho de shader e um relógio só para todos.
const clock = { value: 0 };
const fx = (name, opts, color, light) => {
  const m = new T.MeshStandardMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = s => {
    s.uniforms.tempo = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fx; varying vec4 vFx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = fx;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float tempo; varying vec4 vFx; float clar; float sorte(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\nclar = dot(vColor.rgb, vec3(.3, .59, .11));\n' + color).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + light);
  };
  m.customProgramCacheKey = () => 'ip-' + name; return m;
};
const RIM = 'float beira = pow(1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 2.2);';
const FX = {
  // arco-íris subindo pelo corpo; claros e escuros do desenho continuam aparecendo
  44: fx('arcoiris', { roughness: .38 }, `vec3 faixa = clamp(abs(mod((vFx.y * .5 - tempo * .42 + .05 * sin(vFx.x * 5. + tempo * 2.)) * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
    faixa = pow(mix(vec3(1.), faixa, .86), vec3(1.9)); diffuseColor.rgb = mix(faixa * (.34 + .8 * smoothstep(0., .8, clar)), diffuseColor.rgb, vFx.w);`, 'totalEmissiveRadiance += diffuseColor.rgb * .16 * (1. - vFx.w);'),
  // céu roxo e azul com estrelas que piscam, cada uma no seu tempo
  45: fx('galaxia', { roughness: .34 }, `float nuvem = sin(vFx.x * 3.1 + sin(vFx.y * 2.3 + tempo * .3) * 1.4) * sin(vFx.y * 2.7 - vFx.z * 2.2 + tempo * .22);
    vec3 ceu = mix(vec3(.018, .012, .12), vec3(.19, .03, .38), smoothstep(-.5, .8, nuvem)); ceu = mix(ceu, vec3(.01, .11, .42), smoothstep(.15, .95, sin(vFx.y * 3.3 + vFx.x * 2. - tempo * .25)));
    diffuseColor.rgb = mix(ceu * (.75 + 1.5 * clar), diffuseColor.rgb, vFx.w);`, `${RIM} vec3 luz = vec3(.32, .12, .75) * beira;
    for (int i = 0; i < 2; i++) { float d = i == 0 ? 5.2 : 9.; vec3 q = vFx.xyz * d + float(i) * 7.3, c = floor(q); float r = sorte(c); vec3 o = vec3(sorte(c + 1.7), sorte(c + 3.1), sorte(c + 5.3)) * .5 + .25;
      luz += mix(vec3(1., .93, .7), vec3(.65, .85, 1.), step(.5, fract(r * 9.))) * smoothstep(i == 0 ? .2 : .17, .04, length(q - c - o)) * step(.35, r) * (.35 + .65 * abs(sin(tempo * (.8 + r * 2.2) + r * 40.))) * 1.7; }
    totalEmissiveRadiance += luz * (1. - vFx.w);`),
  // luz azul meio transparente com linhas que descem
  46: fx('holograma', { roughness: .3, transparent: true }, 'diffuseColor.rgb = mix(vec3(0., .05, .3), vec3(.02, .5, .85), smoothstep(.01, .75, clar));', `${RIM}
    float linha = .5 + .5 * sin(vFx.y * 54. + tempo * 8.), onda = smoothstep(.84, 1., sin(vFx.y * 1.9 + tempo * 2.1)), falha = step(.985, sorte(vec3(floor(tempo * 11.), 1., 2.)));
    totalEmissiveRadiance += vec3(0., .5, .85) * (linha * linha * .5 + beira * .9 + onda * .55) * (1. - vFx.w * .7) + vec3(.1, .55, .7) * smoothstep(.5, .95, clar) * (.35 + vFx.w * .6);
    diffuseColor.a = clamp(.6 + linha * .14 + beira * .35 + onda * .2 + vFx.w * .3, 0., .97) * (1. - falha * .4);`),
};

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
  // rosto e cobertura ficam como são; o resto vira chocolate, do amargo ao branco
  46: (c, face, glow) => { if (glow) c.set('#8ef7ff'); }, // o corpo ganha cor no shader
  47: (c, face, glow) => { if (face || glow) return; const l = lum(c); c.set('#2b1108').lerp(new Color(l > .9 ? '#c98a52' : '#a05a2c'), Math.min(1, l * 1.15 + .12)); },
};
const SLOT = { 1: 'head', 2: 'head', 3: 'head', 4: 'head', 5: 'head', 6: 'eyes', 7: 'head', 8: 'eyes', 9: 'head', 10: 'head', 11: 'head', 13: 'head', 14: 'head', 16: 'head', 20: 'head', 21: 'head', 22: 'head', 23: 'head', 25: 'head', 26: 'head', 27: 'head', 28: 'head', 47: 'head', ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [32 + i, 'head'])) };
const bare = skin => SLOT[skin] === 'eyes' || skin === 43; // skins que pedem o olho à mostra

// Cobertura mole (clara de ovo, sorvete, glacê) que acompanha o formato de cada cabeça e escorre pelas beiradas.
// skull = [centro y, raio x, raio y, raio z, quadratura, centro z, curva]; edge(q) = até onde desce, em radianos a partir do topo.
function glaze(P, [cy, rx, ry, rz, n = 2, cz = 0, bend = () => 0], color, thick, edge, sides = 48, rows = 9) {
  const v = [], idx = [], e = 2 / n, pw = x => Math.sign(x) * abs(x) ** e;
  const at = (q, f) => { const s = f > .021 ? pw(S(f)) : 0; return [rx * pw(S(q)) * s, ry * pw(C(f)), rz * pw(C(q)) * s]; };
  for (let j = 0; j <= rows; j++) for (let i = 0; i < sides; i++) {
    const q = i / sides * PI * 2, t = j / rows, f = max(.02, edge(q) * (1 - (1 - t) ** 1.35)), [x, y, z] = at(q, f), l = Math.hypot(x / rx, y / ry, z / rz), h = thick * Math.sqrt(max(0, 1 - t ** 7)) - (j === rows ? .02 : 0), nx = x / rx / rx, ny = y / ry / ry, nz = z / rz / rz, m = h / (Math.hypot(nx, ny, nz) || 1) / max(.6, l);
    v.push(x + nx * m + bend(cy + y), cy + y + ny * m, cz + z + nz * m);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const a = j * sides + i, b = j * sides + (i + 1) % sides; idx.push(a, a + sides, b, b, a + sides, b + sides); }
  return P.add(solid(v, idx), color);
}
// Beirada com pingos: lista de [ângulo, quanto desce, largura]. Na frente para antes da testa, para não tampar os olhos.
function drips(front, side, list, long = 1) {
  return q => { const g = C(q), k = min(1, max(0, (g - .1) / .55)), base = side + (front - side) * k * k * (3 - 2 * k); let more = 0; for (const [a, d, w] of list) { const x = Math.atan2(S(q - a), C(q - a)) / w; more = max(more, d * exp(-x * x * x * x) * (1 - k * .72)); } return base + more * long; };
}
// Altura da testa em radianos a partir do topo da cabeça.
function forehead(eye, [cy, , ry, , n = 2]) { const y = (eye.y + (eye.r ?? .13) * 1.75 - cy) / ry; return max(.3, min(1.2, Math.acos(min(1, max(0, y)) ** (n / 2)) * .9)); }
const SPRINKLE = ['#ff4f8b', '#ffd21f', '#38b6ff', '#2fe04f', '#c77dff', '#ffffff'];
const pick = (i, k = 1) => { const x = S(i * 91.7 + k * 47.3) * 9371.7; return x - floor(x); }; // sorteio fixo: a skin sai igual para todos

// Chapéus desenhados para uma cabeça de raio 1 com o topo em y = 0.
function hat(P, skin, info) {
  const a = info.hat;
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
  if (skin === 13) { put(dome, '#a9b2c8', [0, -.5, 0], { s: [1.12, 1.1, 1.12] }); put(cyl(1.15, 1.15, .22, 28), '#c98a3a', [0, -.45, 0]); put(box(.18, .16, 2.2), '#c98a3a', [0, .45, 0]); for (const k of [-1, 1]) { P.limb('#fff3d6', at(k * 1.05, -.1, 0), at(k * 1.6, .1, 0), .2 * s, .17 * s); P.limb('#fff3d6', at(k * 1.6, .1, 0), at(k * 1.75, .75, 0), .17 * s, .04 * s); } }
  if (skin === 14) { put(cyl(.85, .82, .6, 28), '#ffffff', [0, 0, 0]); for (let i = 0; i < 7; i++) { const q = i / 7 * Math.PI * 2; put(BALL, '#ffffff', [Math.sin(q) * .55, .6, Math.cos(q) * .55], { s: .5 }); } put(BALL, '#ffffff', [0, .85, 0], { s: .55 }); }
  if (skin === 20) { put(dome, '#241d30', [0, -.4, 0], { s: [1.05, .95, 1.05] }); for (let i = 0; i < 3; i++) { const q = i * 2.094 + 1.047; put(box(1.9, .62, .14), '#332a42', [Math.sin(q) * .95, -.12, Math.cos(q) * .95], { r: [-.25, q, 0] }); } put(ring(1.08, .07), '#ffd21f', [0, -.4, 0], { r: [Math.PI / 2, 0, 0] }); put(BALL, '#ffffff', [0, .05, 1.16], { s: [.2, .19, .1] }); put(box(.2, .12, .1), '#ffffff', [0, -.15, 1.16]); }
  if (skin === 21) { put(cyl(1.45, 1.45, .1, 28), '#5a2fc2', [0, -.32, 0]); put(cone(.86, 1.5, 24), '#6a3bdb', [0, .42, 0]); put(cone(.36, .8, 16), '#6a3bdb', [.16, 1.3, 0], { r: [0, 0, -.5] }); put(cyl(.86, .88, .2, 28), '#ffd21f', [0, -.18, 0]); for (const [x, y, z] of [[.2, .2, .66], [-.32, .5, .42], [.08, .85, .36]]) put(new T.IcosahedronGeometry(.11, 0), '#ffe95a', [x, y, z], { glow: true }); }
  if (skin === 22) { put(cyl(1.6, 1.6, .1, 32), '#a8652c', [0, -.3, 0], { s: [1.1, 1, .85] }); for (const k of [-1, 1]) put(BALL, '#a8652c', [k * 1.62, -.16, 0], { s: [.18, .2, .75] }); put(cyl(.62, .82, .85, 24), '#b8733a', [0, .12, 0]); put(BALL, '#b8733a', [0, .52, 0], { s: [.62, .18, .62] }); put(cyl(.84, .85, .16, 24), '#4a2a14', [0, -.18, 0]); }
  if (skin === 23) { put(ring(.88, .23), '#ffffff', [0, -.32, 0], { r: [Math.PI / 2, 0, 0] }); put(cone(.88, 1.15, 24), '#e8202c', [0, .25, 0]); put(cone(.42, .95, 16), '#e8202c', [.38, .75, 0], { r: [0, 0, -1.15] }); put(BALL, '#ffffff', [.86, .82, 0], { s: .26 }); }
  if (skin === 12 || skin === 24) { // auréola acima do que a cabeça já tem: cabinho, lâmpada, crista, orelhas
    let top = 0; for (const g of [...P.solid, ...P.glow]) { g.computeBoundingBox(); top = Math.max(top, g.boundingBox.max.y); }
    P.add(ring(.72, .085, 30), '#fff3a0', [info.skull[6] ? .24 : a.x, Math.max(a.y + .5 * s, top + .07), a.z ?? 0], { r: [Math.PI / 2, 0, 0], s, glow: true });
  }
  if (skin === 25) for (const k of [-1, 1]) { P.limb('#e0162b', at(k * .55, -.25, .1), at(k * .82, .25, .1), .2 * s, .15 * s); P.limb('#e0162b', at(k * .82, .25, .1), at(k * .7, .72, .1), .15 * s, .03 * s); }
  if (skin === 26) for (const k of [-1, 1]) { P.limb('#17131f', at(k * .3, -.1, .2), at(k * .62, .75, .35), .05 * s, .05 * s); put(BALL, '#ffd21f', [k * .64, .82, .37], { s: .19 }); }
  if (skin === 27) { put(cyl(.86, .92, .42, 28), '#1d2240', [0, -.28, 0]); put(box(2.1, .1, 2.1, .03), '#262c54', [0, 0, 0], { r: [0, .5, 0] }); put(BALL, '#ffd21f', [0, .08, 0], { s: .1 }); P.limb('#ffd21f', at(0, .08, 0), at(.95, .05, .5), .04 * s, .04 * s); put(cyl(.09, .13, .5), '#ffd21f', [.97, -.22, .52]); }
  if (skin === 28) for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2, x = Math.sin(q) * .95, z = Math.cos(q) * .95, k = ['#ff5a9a', '#ffffff', '#ffb01f', '#c77dff'][i % 4]; for (let j = 0; j < 5; j++) { const w = j * 1.257; put(BALL, k, [x + Math.cos(w) * .19 * Math.cos(q), -.25 + Math.sin(w) * .19, z - Math.cos(w) * .19 * Math.sin(q)], { s: .14 }); } put(BALL, '#ffd21f', [x * 1.1, -.25, z * 1.1], { s: .11 }); put(BALL, '#3fae4a', [Math.sin(q + .39) * .92, -.32, Math.cos(q + .39) * .92], { s: [.2, .09, .2] }); }
  if (skin === 16) put(ring(1.05, .16), '#ff8a1f', [0, -2.15, 0], { r: [Math.PI / 2, 0, 0], s: 1.15 });
  // ---------- loja ----------
  const H = PI / 2, flat = a.f ?? 0, skull = info.skull, brow = info.brow ?? forehead(info.eye, skull), tip = max(0, (skull[0] + skull[2] - a.y) / a.r), peak = [skull[6]?.(skull[0] + skull[2]) ?? 0, skull[0] + skull[2], skull[5] ?? 0], runny = min(1, Math.sqrt(.5 / skull[2]));
  if (skin === 32) { for (let i = 0; i < 6; i++) put(new T.SphereGeometry(1, 4, 7, i * PI / 3, PI / 3, 0, H), ['#ff3d5a', '#ffd21f', '#38b6ff'][i % 3], [0, -.45, 0], { s: [1.1, .95, 1.1] }); put(ring(1.08, .1, 26), '#2b6bff', [0, -.42, 0], { r: [H, 0, 0] }); put(cyl(.06, .09, .34, 8), '#dfe5f2', [0, .62, 0]); }
  if (skin === 33) { // clara torta, gema brilhante
    let n = 0; glaze(P, skull, () => floor(n++ / 44) > 7 ? '#e9b765' : '#fffdf6', .055, q => { const k = max(0, C(q)); return (1.12 + .2 * S(q * 3 + .8) + .1 * S(q * 5 + 2)) * runny * (1 - k) + brow * (.96 + .06 * S(q * 7)) * k; }, 44);
    const [px, py, pz] = peak; P.ball('#ffa90f', [px + .01, py + .04, pz + .03], [s * .48, s * .38, s * .48]).ball('#fff0bf', [px - s * .16, py + .04 + s * .28, pz + .03 + s * .22], [s * .11, s * .06, s * .08], { r: [.6, 0, .5] });
  }
  if (skin === 34) { // patinho de borracha
    const y = flat * .22; put(BALL, '#ffd21f', [0, .14 + y, -.08], { s: [.66, .46, .84] }); put(cone(.26, .5, 10), '#ffd21f', [0, .46 + y, -.82], { r: [-.75, 0, 0], s: [1.1, 1, .6] }); put(BALL, '#ffd21f', [0, .84 + y, .34], { s: .45 });
    for (const k of [-1, 1]) { put(BALL, '#f7b90c', [k * .6, .2 + y, -.12], { s: [.15, .27, .46], r: [.25, k * .12, 0] }); P.face = true; put(BALL, '#17131f', [k * .2, .94 + y, .7], { s: [.08, .1, .05] }); put(BALL, '#ffffff', [k * .2 - .02, .98 + y, .745], { s: .03 }); P.face = false; }
    put(BALL, '#ff8a1f', [0, .8 + y, .84], { s: [.25, .07, .22], r: [-.15, 0, 0] }); put(BALL, '#ee6f0c', [0, .72 + y, .8], { s: [.2, .05, .16], r: [.12, 0, 0] });
  }
  if (skin === 35) { // laço gigante de bolinhas
    const y = .14 + tip * .85;
    for (const k of [-1, 1]) {
      const q = k * .28, X = k * .82, Y = y + .3, on = (u, v, o = 0) => [X + C(q) * u - S(q) * v, Y + S(q) * u + C(q) * v, .1 + o];
      put(BALL, '#ff3f9a', on(0, 0), { s: [.8, .54, .3], r: [0, 0, q] }); put(BALL, '#c41a6c', on(k * .1, 0, .2), { s: [.5, .24, .14], r: [0, 0, q] });
      for (const [u, v] of [[.55, .22], [.5, -.26], [.1, .38], [.12, -.39], [-.34, .26], [-.32, -.25]]) { const w = .3 * Math.sqrt(max(0, 1 - (u / .8) ** 2 - (v / .54) ** 2)); put(BALL, '#ffffff', on(k * u, v, w), { s: [.075, .075, .04], r: [0, 0, q] }); }
      put(box(.36, 1, .09, .03), '#e32c86', [k * .5, y - .28, -.34], { r: [.25, 0, k * .42] });
    }
    put(BALL, '#ff74b8', [0, y + .26, .16], { s: [.27, .33, .3] }); put(BALL, '#ffb3d8', [-.07, y + .38, .42], { s: [.07, .09, .04] });
  }
  if (skin === 36) { // abajur aceso: cúpula plissada, mais clara embaixo
    const y = .44 + tip * .25, hot = new Color('#fff1bd'), low = new Color('#ff9f35'), c = new Color(); let side = 0;
    put(new T.CylinderGeometry(.62, 1.26, 1.2, 32, 3, true), (x, h) => c.copy(hot).lerp(low, min(1, max(0, .12 + (h + .6) / 1.2 * .8)) - (side++ % 2) * .1), [0, y, 0], { glow: true });
    put(cyl(.6, .6, .05, 24), '#fff8dc', [0, y + .59, 0], { glow: true }); put(ring(.62, .06, 24), '#a8571d', [0, y + .6, 0], { r: [H, 0, 0] }); put(ring(1.26, .06, 32), '#a8571d', [0, y - .6, 0], { r: [H, 0, 0] });
    for (let i = 0; i < 20; i++) { const q = i / 20 * PI * 2; put(BALL, i % 2 ? '#ffd21f' : '#e0832b', [S(q) * 1.26, y - .71, C(q) * 1.26], { s: [.06, .1, .06] }); }
    put(cyl(.05, .05, .2, 8), '#c9973f', [0, y + .7, 0]); put(BALL, '#ffd76a', [0, y + .84, 0], { s: .12 });
  }
  if (skin === 37) { // bolo de dois andares; a chama fica à parte, para tremer
    const y = flat * .2; put(cyl(.98, .94, .56, 28), '#ff8fc4', [0, -.1 + y, 0]); put(cyl(.99, .96, .12, 28), '#7a3f22', [0, -.14 + y, 0]); put(cyl(1.02, 1.02, .1, 28), '#fffaf0', [0, .2 + y, 0]);
    for (let i = 0; i < 12; i++) { const q = i / 12 * PI * 2, d = .1 + pick(i) * .16; put(BALL, '#fffaf0', [S(q) * .97, .18 - d * .6 + y, C(q) * .97], { s: [.15, d + .05, .09], r: [0, q, 0] }); }
    put(cyl(.62, .62, .42, 24), '#ffe0ef', [0, .44 + y, 0]); put(cyl(.65, .65, .07, 24), '#fffaf0', [0, .66 + y, 0]);
    for (let i = 0; i < 7; i++) { const q = i / 7 * PI * 2; put(BALL, '#fffaf0', [S(q) * .48, .72 + y, C(q) * .48], { s: [.13, .11, .13] }); put(BALL, '#ff2f4e', [S(q) * .48, .86 + y, C(q) * .48], { s: .09 }); }
    for (let i = 0; i < 14; i++) { const q = i / 14 * PI * 2 + .2; put(BALL, SPRINKLE[i % 5], [S(q) * .63, .36 + pick(i) * .18 + y, C(q) * .63], { s: [.045, .045, .045] }); }
    for (let i = 0; i < 4; i++) put(cyl(.075, .075, .12, 10), i % 2 ? '#ffffff' : '#38b6ff', [0, .76 + i * .12 + y, 0]);
  }
  if (skin === 38) { // casquinha virada, derretendo
    glaze(P, skull, '#ff9fd2', .075, drips(brow * .92, 1.1 * runny, [[1.25, .5, .17], [1.95, .85, .2], [2.7, .45, .16], [3.35, .95, .21], [4.1, .55, .17], [4.75, .9, .2], [5.35, .35, .15], [.55, .3, .2], [-.4, .24, .2]], runny), 52, 9);
    put(BALL, '#ffb0da', [0, .04 + flat * .1, 0], { s: [.86, .46, .86] }); const q = .13, cx = x => [x[0] * C(q) - x[1] * S(q), x[0] * S(q) + x[1] * C(q) + .2 + flat * .1, x[2]];
    put(cone(.74, 1.5, 22), '#eda64a', cx([0, .8, 0]), { r: [0, 0, q] }); put(cyl(.8, .74, .2, 22), '#d98b31', cx([0, .1, 0]), { r: [0, 0, q] });
    for (const d of [-1, 1]) for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const p = t => { const w = i / 8 * PI * 2 + d * t * 1.5, r = .755 * (1 - t); return at(...cx([S(w) * r, .07 + t * 1.5, C(w) * r])); }, A = p(j * .27), B = p(j * .27 + .27), m = new V(...B).sub(new V(...A)), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, m.clone().normalize())); P.add(new T.CylinderGeometry(.028 * s, .028 * s, m.length(), 4, 1, true), '#c2741f', A.map((v, n) => (v + B[n]) / 2), { r: [e.x, e.y, e.z] }); }
    for (let i = 0; i < 9; i++) { const w = i * 2.4, r = .5 + pick(i) * .3; put(BALL, SPRINKLE[i % 5], [S(w) * r, .04 + flat * .1 + .46 * Math.sqrt(1 - (r / .86) ** 2), C(w) * r], { s: [.05, .05, .1], r: [0, w * 2, 0] }); }
  }
  if (skin === 39) { // hambúrguer completo
    const y = flat * .2; put(BALL, '#e39a41', [0, -.16 + y, 0], { s: [1.03, .22, 1.03] });
    const wave = new T.TorusGeometry(.98, .14, 6, 44); { const g = wave.attributes.position; for (let i = 0; i < g.count; i++) { const q = Math.atan2(g.getY(i), g.getX(i)), r = Math.hypot(g.getX(i), g.getY(i)), k = r + .06 * S(q * 11); g.setXYZ(i, C(q) * k, S(q) * k, g.getZ(i) * .5 + .07 * S(q * 9)); } wave.computeVertexNormals(); }
    put(wave, '#5fd43c', [0, .04 + y, 0], { r: [H, 0, 0] }); put(cyl(1.0, 1.0, .2, 28), '#6e3a1d', [0, .16 + y, 0]); put(ring(1.0, .1, 28), '#6e3a1d', [0, .16 + y, 0], { r: [H, 0, 0] });
    const cheese = new T.BoxGeometry(1.86, .05, 1.86, 8, 1, 8); { const g = cheese.attributes.position; for (let i = 0; i < g.count; i++) { const r = Math.hypot(g.getX(i), g.getZ(i)); g.setY(i, g.getY(i) - max(0, r - .98) * .95); } cheese.computeVertexNormals(); }
    put(cheese, '#ffc81f', [0, .3 + y, 0], { r: [0, .78, 0] }); put(cyl(.96, .96, .1, 26), '#f23b47', [0, .37 + y, 0]); put(ring(.96, .05, 26), '#f23b47', [0, .37 + y, 0], { r: [H, 0, 0] });
    put(dome, '#eda23f', [0, .42 + y, 0], { s: [1.07, .66, 1.07] }); for (let i = 0; i < 17; i++) { const q = i * 2.4, r = .18 + i * .045, h = Math.sqrt(1 - (r / 1.07) ** 2); put(BALL, '#fff3d2', [S(q) * r, .425 + .66 * h + y, C(q) * r], { s: [.05, .035, .085], r: [0, q + i, 0] }); }
  }
  if (skin === 40) { // vaso de planta
    const y = flat * .2; put(cyl(.68, .5, .66, 22), '#cf6434', [0, -.02 + y, 0]); put(cyl(.78, .76, .22, 22), '#e37b49', [0, .36 + y, 0]); put(cyl(.68, .68, .04, 22), '#4a2817', [0, .465 + y, 0]);
    const leaf = (q, t, l, k) => { const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromAxisAngle(up, q).multiply(new T.Quaternion().setFromAxisAngle(new V(1, 0, 0), t))), c = l * .92; put(BALL, k, [S(q) * S(t) * c, .46 + C(t) * c + y, C(q) * S(t) * c], { s: [l * .34, l, l * .1], r: [e.x, e.y, e.z] }); };
    for (let i = 0; i < 6; i++) leaf(i / 6 * PI * 2 + .3, .98, .56, i % 2 ? '#2f9a3c' : '#3fb54a'); for (let i = 0; i < 4; i++) leaf(i / 4 * PI * 2 + .8, .46, .6, '#5ed167');
    P.limb('#3fae4a', at(0, .45 + y, 0), at(.06, 1.42 + y, .06), .05 * s, .04 * s); for (let i = 0; i < 6; i++) { const q = i / 6 * PI * 2; put(BALL, '#ff6fb3', [.06 + C(q) * .2, 1.5 + S(q) * .2 + y, .12], { s: [.15, .15, .08] }); } put(BALL, '#ffd21f', [.06, 1.5 + y, .18], { s: [.13, .13, .1] });
  }
  if (skin === 41) { // rosquinha com granulado
    const y = flat * .28 - .02, R = .8, r = .4, tube = (k, from, to) => { const v = [], I = [], A = 36, B = 8; for (let i = 0; i < A; i++) for (let j = 0; j <= B; j++) { const q = i / A * PI * 2, b = from(q) + (to(q) - from(q)) * j / B, l = k * (j === 0 || j === B ? .95 : 1); v.push((R + C(b) * l) * S(q), S(b) * l, (R + C(b) * l) * C(q)); } for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j, b = (i + 1) % A * (B + 1) + j; I.push(a, b, a + 1, b, b + 1, a + 1); } return solid(v, I); };
    put(new T.TorusGeometry(R, r, 10, 32), '#e6a14e', [0, y, 0], { r: [H, 0, 0] }); put(tube(r + .05, q => -.12 - .3 * max(0, S(q * 7)) - .12 * S(q * 4), q => PI + .1 + .2 * S(q * 5)), '#ff6fbf', [0, y, 0]);
    for (let i = 0; i < 30; i++) { const q = i * 2.39996, b = .25 + pick(i) * 2.2, l = r + .065, e = new T.Euler(pick(i, 2) * 3, q, pick(i, 3) * 3); put(box(.06, .06, .2, .02), SPRINKLE[i % 6], [(R + C(b) * l) * S(q), y + S(b) * l, (R + C(b) * l) * C(q)], { r: [e.x * .2, q + e.z, b - H] }); }
  }
  if (skin === 42) { // capacete de bombeiro
    put(BALL, '#c4161f', [0, -.4, -.26], { s: [1.4, .1, 1.64], r: [-.07, 0, 0] }); put(BALL, '#e8262e', [0, -.34, -.24], { s: [1.27, .1, 1.48], r: [-.07, 0, 0] }); put(dome, '#ea2a31', [0, -.42, 0], { s: [1.06, 1.02, 1.14] });
    for (const q of [-.62, 0, .62]) put(new T.TorusGeometry(1.07, q ? .05 : .08, 6, 18, PI), q ? '#c4161f' : '#ffd21f', [0, -.42, 0], { r: [0, H + q, 0], s: [1.06, .98, 1] });
    put(cyl(.44, .32, .1, 6), '#ffd21f', [0, .02, 1.07], { r: [H - .28, 0, 0], s: [1, 1, 1.15] }); put(cone(.2, .44, 8), '#ff5a1f', [0, .04, 1.14], { r: [-.28, 0, 0], s: [1, 1, .35] }); put(cone(.11, .26, 8), '#fff0a8', [0, -.02, 1.19], { r: [-.28, 0, 0], s: [1, 1, .35] });
  }
  if (skin === 43) { // chapéu de detetive: aba na frente e atrás, orelheiras amarradas em cima
    put(dome, '#b28252', [0, -.42, 0], { s: [1.08, .98, 1.08] }); for (let i = 0; i < 4; i++) put(new T.TorusGeometry(1.065, .035, 4, 20, PI), i % 2 ? '#d9b184' : '#7c5430', [0, -.42, 0], { r: [0, i * PI / 4 + .39, 0], s: [1, .985, 1] }); for (const [h, w, k] of [[-.06, 1.01, '#7c5430'], [.24, .8, '#d9b184']]) put(new T.TorusGeometry(w, .035, 4, 28), k, [0, h, 0], { r: [H, 0, 0] }); put(ring(1.07, .09, 26), '#6b4426', [0, -.4, 0], { r: [H, 0, 0] });
    for (const k of [-1, 1]) { put(BALL, '#8a5f38', [0, -.4, k * .96], { s: [.76, .07, .5], r: [k * .16, 0, 0] }); put(BALL, '#c79a66', [k * .74, .24, 0], { s: [.12, .56, .46], r: [0, 0, k * .72] }); put(BALL, '#e8202c', [k * .2, .66, 0], { s: [.21, .11, .1], r: [0, 0, k * .4] }); }
    put(BALL, '#e8202c', [0, .62, 0], { s: .09 });
  }
  if (skin === 47) { // glacê escorrendo com confeito colorido
    P.face = true; glaze(P, skull, '#fff8ec', .05, drips(brow * .95, .98 * runny, [[1.1, .42, .16], [1.75, .75, .18], [2.45, .38, .16], [3.05, .85, .19], [3.75, .45, .16], [4.4, .8, .18], [5.1, .4, .16], [.5, .3, .18], [-.3, .22, .18]], runny), 52, 8);
    for (let i = 0; i < 20; i++) { const q = i * 2.39996, f = .12 + pick(i) * .62 * (C(q) > .3 ? brow : .95) * runny, n = 2 / (skull[4] ?? 2), w = v => Math.sign(v) * abs(v) ** n, l = w(S(f)), x = skull[1] * w(S(q)) * l, yy = skull[2] * w(C(f)), z = skull[3] * w(C(q)) * l; P.add(box(.032, .032, .1, .01), SPRINKLE[i % 5], [x * 1.05 + (skull[6]?.(skull[0] + yy) ?? 0), skull[0] + yy + .05, (skull[5] ?? 0) + z * 1.05], { r: [pick(i, 4), q * 3, pick(i, 5)] }); }
    P.face = false;
  }
}
// Hélice e chama se mexem, então são malhas à parte. Ficam na ponta do chapéu: [altura, desenho].
const MOVING = {
  32: [.84, () => { const P = new Part(); for (const k of [-1, 1]) P.ball(k < 0 ? '#ff3d5a' : '#ffd21f', [k * .62, 0, 0], [.6, .05, .2], { r: [k * .32, 0, 0] }); return P.ball('#ffffff', [0, .03, 0], [.15, .13, .15]).build(); }],
  37: [1.24, () => new Part().ball('#ff8a1f', [0, .16, 0], [.13, .2, .13], { glow: true }).add(cone(.1, .28, 10), '#ff8a1f', [0, .36, 0], { glow: true }).ball('#fff3a0', [0, .13, .07], [.07, .13, .08], { glow: true }).build()],
};
// Faixa e fones em cabeça quadrada ou de olho alto: [sobe, inclina, largura, fundo].
const FIT = { 5: { 2: [.235, 0, 1.2, .84], 3: [.02, -.1, 1.08, 1], 5: [.2, -.34, .96, .9], 6: [.13, -.6, .9, .8], 8: [.03, -.1, 1.2, 1.2], 9: [.15, -.34, .88, .88], 10: [.03, -.1, 1.14, 1.04], 11: [.1, -.3, 1, .86] }, 10: { 2: [0, 0, 1.36, 1], 8: [0, 0, 1.28, 1], 10: [0, 0, 1.14, 1], 11: [-.02, 0, 1.34, 1] } };
function fit(list, [dy, tilt, w, d], a) {
  const c = new T.Matrix4().makeTranslation(a.x, a.y - .62 * a.r + dy, a.z ?? 0), m = c.multiply(new T.Matrix4().makeRotationX(tilt)).multiply(new T.Matrix4().makeScale(w, 1, d)).multiply(new T.Matrix4().makeTranslation(-a.x, .62 * a.r - a.y, -(a.z ?? 0)));
  for (const g of list) g.applyMatrix4(m);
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
  if (skin === 43) { const x = e.x + e.gap, z = e.z + .13 * (e.out ?? 1), y = e.y; P.face = true; P.add(new T.TorusGeometry(.175, .024, 6, 26), '#ffc21a', [x, y, z]); for (let i = 0; i < 5; i++) { const t = i / 5, u = (i + 1) / 5, f = k => [x + .17 + .12 * k, y - .04 - .5 * k - .14 * S(k * PI), z - .02 - .12 * k]; P.limb('#e0a010', f(t), f(u), .012); } P.face = false; }
  if (skin === 6) { for (const k of [-1, 1]) { P.add(box(.34, .25, .07, .06), '#ff3d8b', [e.x + k * e.gap, e.y, e.z + .1]); P.add(box(.27, .18, .05, .05), '#ffd21f', [e.x + k * e.gap, e.y, e.z + .14]); P.add(box(.05, .06, .5), '#ff3d8b', [e.x + k * (e.gap + .19), e.y + .04, e.z - .15]); } P.add(box(.2, .06, .06), '#ff3d8b', [e.x, e.y + .05, e.z + .1]); }
  if (skin === 8) { P.add(cyl(.17, .17, .07), '#17131f', [e.x + e.gap, e.y, e.z + .11], { r: [Math.PI / 2, 0, 0] }); P.add(box(.95, .06, .05), '#17131f', [e.x, e.y + .13, e.z + .05], { r: [0, 0, -.22] }); }
}

// ---------- partes do rosto e do corpo ----------
// P.sight guarda onde fica cada olho, para a pálpebra que pisca e para o X de quem caiu.
function eyes(P, e, { r = .13, brow = '#17131f', mad = .4, back = '#ffffff' } = {}) {
  P.sight = [-1, 1].map(k => [e.x + k * e.gap, e.y, e.z, r]); P.face = true;
  for (const k of [-1, 1]) {
    P.ball(back, [e.x + k * e.gap, e.y, e.z], [r, r * 1.15, r * .5]);
    P.ball('#17131f', [e.x + k * e.gap * .92, e.y - .01, e.z + r * .32], [r * .62, r * .74, r * .3]);
    P.ball('#ffffff', [e.x + k * e.gap * .92 - .03, e.y + .05, e.z + r * .58], r * .17);
    if (brow) { P.face = brow === '#17131f'; P.add(box(r * 2.5, r * .62, .08, .03), brow, [e.x + k * e.gap, e.y + r * 1.3, e.z + r * .35], { r: [0, 0, k * mad] }); P.face = true; }
  }
  P.face = false;
}
function mouth(P, x, y, z, w, h, fangs) {
  P.face = true;
  P.ball('#5c0f1c', [x, y, z], [w, h, .06]);
  P.ball('#ff5a5a', [x, y - h * .5, z + .035], [w * .55, h * .38, .045]);
  if (fangs) for (const k of [-1, 1]) { P.add(cone(.03, .1), '#ffffff', [x + k * w * .55, y + h * .55, z + .05], { r: [Math.PI, 0, 0] }); P.add(cone(.025, .07), '#ffffff', [x + k * w * .4, y - h * .55, z + .06]); }
  else P.add(box(w * 1.35, h * .32, .06, .02), '#ffffff', [x, y + h * .58, z + .03]);
  P.face = false;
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
    const cap = SLOT[skin] === 'head' && skin !== 16, pts = [[0, .5], [.12, .5], [.2, .6], [.33, .85], [.43, 1.2], [.45, 1.5], [.41, 1.85], [.31, 2.15], ...(cap ? [[.2, 2.32], [.1, 2.4], [0, 2.42]] : [[.19, 2.35], [.13, 2.5], [.125, 2.62], [0, 2.62]])].map(([x, y]) => new T.Vector2(x, y)); // com chapéu, o cabinho some
    const g = new T.LatheGeometry(new T.CatmullRomCurve3(pts.map(p => new V(p.x, p.y, 0))).getPoints(22).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 20);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), q = Math.atan2(z, x), k = 1 + .035 * Math.cos(q * 5); pos.setXYZ(i, x * k + bend(pos.getY(i)), pos.getY(i), z * k); }
    g.computeVertexNormals();
    P.body.add(g, '#ffcf1a'); if (!cap) P.body.add(cyl(.145, .135, .2, 8), '#6b3a1c', [bend(2.62), 2.66, 0], { r: [0, 0, -.35] }); P.body.ball('#6b3a1c', [bend(.5), .5, 0], [.14, .09, .14]);
    const e = { x: bend(1.85), y: 1.85, z: .4, gap: .17 };
    if (bare(skin)) eyes(P.body, e, { brow: null });
    else { for (const k of [-1, 1]) { P.body.add(box(.33, .25, .08, .07), '#17131f', [e.x + k * .19, e.y, .44]); P.body.add(box(.1, .04, .02, .01), '#6a6478', [e.x + k * .19 - .06, e.y + .06, .485], { r: [0, 0, .5] }); P.body.add(box(.05, .07, .5), '#17131f', [e.x + k * .39, e.y + .05, .2]); } P.body.add(box(.16, .06, .06), '#17131f', [e.x, e.y + .06, .44]); }
    mouth(P.body, bend(1.52), 1.52, .43, .2, .14);
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb('#ffcf1a', [0, 0, 0], [k * .2, -.22, 0], .08); A.limb('#ffcf1a', [k * .2, -.22, 0], [k * .22, -.42, .1], .075); fist(A, '#ffffff', k * .23, -.56, .13, '#ffffff', .19); }
    for (const L of [P.legL, P.legR]) { L.limb('#ffcf1a', [0, .05, 0], [0, -.35, 0], .085); shoe(L, '#e8202c'); }
    return { arm: [.4, 1.3], leg: .17, hat: { x: bend(2.2), y: 2.36, r: .33 }, eye: e, skull: [1.7, .44, .72, .44, 2, 0, bend], lid: '#f2bd10' };
  },
  function cactus(P, skin) {
    const g = new T.CapsuleGeometry(.47, .95, 5, 40), pos = g.attributes.position;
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
    return { arm: [.45, 1.38], leg: .23, hat: { x: 0, y: 2.36, r: .46 }, eye: e, skull: [1.895, .49, .49, .49, 2], lid: '#4ba31c' };
  },
  function robot(P, skin) {
    const w = '#f1f1f4', d = '#2a2a33', o = '#ff9320';
    P.body.add(box(.82, .52, .5, .14), w, [0, 1.12, 0]); P.body.add(box(.26, .24, .08), o, [0, 1.22, .24]); for (const k of [-1, 1]) P.body.add(box(.08, .36, .06), o, [k * .3, 1.12, .24]);
    P.body.add(cyl(.24, .2, .2), d, [0, .82, 0]); P.body.add(box(.5, .2, .36, .08), d, [0, .7, 0]); P.body.add(cyl(.12, .12, .2), d, [0, 1.42, 0]);
    P.head.add(box(1.12, .8, .74, .2), w, [0, .42, 0]); P.head.face = true; P.head.add(box(.94, .58, .08, .1), '#10121c', [0, .42, .35]); P.head.face = false; P.head.sight = [-1, 1].map(k => [k * .22, .44, .4, .15]); P.head.add(box(.3, .5, .06, .08), o, [0, .42, -.36]);
    for (const k of [-1, 1]) { P.head.add(cyl(.2, .2, .14), d, [k * .58, .42, 0], { r: [0, 0, Math.PI / 2] }); P.head.add(cyl(.17, .17, .18), o, [k * .62, .42, 0], { r: [0, 0, Math.PI / 2] }); for (const j of [-1, 1]) P.head.add(box(.17, .055, .03, .02), '#3df0ff', [k * .22 + j * .055, .44, .4], { r: [0, 0, -j * .95], glow: true }); }
    if (SLOT[skin] !== 'head') { P.head.add(cyl(.05, .09, .16), d, [0, .88, 0]); P.head.ball('#ffd23a', [0, 1.08, 0], .15, { glow: true }); P.head.add(cyl(.08, .08, .08), '#8a6a3a', [0, .96, 0]); }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.ball(w, [0, 0, 0], .16); A.add(ring(.15, .035), o, [k * .04, 0, 0], { r: [0, Math.PI / 2, 0] }); A.limb(d, [k * .05, -.05, 0], [k * .22, -.22, 0], .07); A.limb(w, [k * .22, -.24, 0], [k * .23, -.4, .08], .12, .13); fist(A, d, k * .23, -.56, .12, o, .16); }
    for (const L of [P.legL, P.legR]) { L.limb(d, [0, .05, 0], [0, -.2, 0], .09); L.add(box(.24, .22, .26, .07), w, [0, -.12, .01]); shoe(L, w, d, o); }
    return { arm: [.47, 1.28], leg: .2, neck: 1.46, hat: { x: 0, y: .92, r: .46, f: .5 }, hat0: { x: 0, y: .82, r: .46 }, eye: { x: 0, y: .46, z: .4, gap: .22, r: .16 }, skull: [.42, .575, .41, .385, 7], screen: true };
  },
  function cat(P, skin) {
    const f = '#ff7d1f', d = '#2b2630', r = '#d61f26';
    P.body.limb(d, [0, .85, 0], [0, 1.12, 0], .34, .31); P.body.add(ring(.27, .1), '#3a3340', [0, 1.36, -.03], { r: [Math.PI / 2 - .2, 0, 0] }); P.body.add(box(.035, .5, .04, .01), '#d8d8e0', [0, 1.03, .33]); for (const k of [-1, 1]) { P.body.add(box(.035, .26, .03, .01), r, [k * .12, 1.2, .32]); P.body.add(box(.16, .14, .05), '#3a3340', [k * .18, .88, .3]); }
    P.body.add(ring(.32, .06), r, [0, .74, 0], { r: [Math.PI / 2, 0, 0] });
    const tail = new T.CatmullRomCurve3([[0, .75, -.28], [.25, .68, -.55], [.62, .72, -.6], [.82, .95, -.55], [.76, 1.15, -.5]].map(p => new V(...p)));
    P.body.add(new T.TubeGeometry(tail, 12, .085, 8), f); P.body.ball('#ffb066', [.76, 1.16, -.5], .1);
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
    return { arm: [.33, 1.22], leg: .19, neck: 1.42, hat: { x: 0, y: .88, r: .5 }, eye: e, skull: [.4, .6, .5, .5, 2], lid: '#e86a10' };
  },
  function penguin(P, skin) {
    const b = '#24222b';
    P.body.ball(b, [0, 1.05, 0], [.64, .74, .56]); P.body.limb(b, [0, 1.3, 0], [0, 1.85, 0], .5, .44);
    P.body.ball('#fbf7f7', [0, .98, .17], [.51, .62, .46]); for (const k of [-1, 1]) P.body.ball('#fbf7f7', [k * .15, 1.8, .16], [.23, .25, .31]); P.body.ball('#fbf7f7', [0, 1.62, .18], [.3, .22, .32]);
    const e = { x: 0, y: 1.84, z: .44, gap: .16 };
    eyes(P.body, e, { r: .1, mad: .5 }); P.body.add(cone(.17, .3, 16), '#ffa61a', [0, 1.66, .56], { r: [Math.PI / 2 + .1, 0, 0], s: [1.35, 1, .6] });
    if (SLOT[skin] !== 'head') { P.body.add(new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#1f4fe0', [0, 1.98, -.02], { s: [.49, .42, .49] }); P.body.add(cyl(.495, .495, .1, 28), '#173fbd', [0, 1.99, -.02]); P.body.add(cyl(.38, .38, .06, 24), '#1f4fe0', [-.1, 1.99, -.55], { s: [1, 1, 1.1] }); P.body.ball('#1f4fe0', [0, 2.41, -.02], .05); }
    for (let i = 0; i < 24; i++) { const q = i / 24 * Math.PI * 2, front = (1 + Math.cos(q)) / 2; P.body.add(ring(.062, .024, 10), '#ffc21a', [Math.sin(q) * .54, 1.5 - front * .16, Math.cos(q) * (.5 + front * .08)], { r: [i % 2 ? Math.PI / 2 : .2, q + Math.PI / 2, 0] }); }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.ball(b, [k * .1, -.3, .02], [.12, .4, .2], { r: [0, 0, k * .25] }); A.ball(b, [k * .2, -.62, .05], [.09, .15, .14]); }
    for (const L of [P.legL, P.legR]) { L.limb('#ffa61a', [0, -.1, 0], [0, -.45, 0], .1); for (const j of [-1, 0, 1]) L.ball('#ffa61a', [j * .11, -.53, .16 - Math.abs(j) * .04], [.1, .09, .22]); }
    return { arm: [.55, 1.38], leg: .27, hat: { x: 0, y: 2.27, r: .45 }, eye: e, skull: [1.85, .45, .45, .45, 2], lid: '#e4dbe6' };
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
    return { arm: [.44, 1.24], leg: .21, neck: 1.42, hat: { x: 0, y: .91, r: .46, z: -.07, f: .15 }, hat0: { x: 0, y: .8, r: .46 }, eye: { ...e, r: .08 }, skull: [.42, .44, .36, .41, 3.4, -.02], lid: '#9c6433' };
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
    return { arm: [.45, 1.26], leg: .25, neck: 1.4, hat: { x: 0, y: .99, r: .43, z: -.15 }, hat0: { x: 0, y: .9, r: .48 }, eye: e, skull: [.46, .52, .46, .48, 2, -.04], lid: '#6f3fd6' };
  },
  function shark(P, skin) {
    const c = '#3b8fdc', w = '#f6fbff', g = new T.LatheGeometry(new T.CatmullRomCurve3([[0, .52], [.3, .56], [.47, .85], [.52, 1.25], [.5, 1.7], [.4, 2.1], [.2, 2.42], [0, 2.56]].map(([x, y]) => new V(x, y, 0))).getPoints(20).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 22);
    P.body.add(g, c); P.body.ball(w, [0, 1.18, .12], [.41, .6, .44]);
    P.body.add(cone(.3, .62, 4), '#2c74bb', [0, 1.6, -.6], { r: [-.95, 0, 0], s: [.28, 1, 1] }); for (const k of [-1, 1]) { P.body.add(cone(.2, .56, 4), '#2c74bb', [0, .92 + k * .22, -.72], { r: [k > 0 ? -.6 : -2.4, 0, 0], s: [.3, 1, 1] }); for (let i = 0; i < 3; i++) P.body.add(box(.03, .17, .03, .01), '#2468a8', [k * (.47 - i * .012), 1.42, .22 - i * .09], { r: [0, k * .9, 0] }); }
    P.body.face = true; P.body.ball('#5c0f1c', [0, 1.52, .43], [.31, .17, .12]); P.body.ball('#ff5a6a', [0, 1.45, .51], [.18, .07, .06]); for (let i = -3; i <= 3; i++) { const x = i * .083, z = .535 - x * x * .55; P.body.add(cone(.045, .12, 4), '#ffffff', [x, 1.635 - x * x * .5, z], { r: [Math.PI, 0, 0] }); if (Math.abs(i) < 3) P.body.add(cone(.04, .1, 4), '#ffffff', [x, 1.41 + x * x * .6, z + .015]); } P.body.face = false;
    P.body.add(cyl(.51, .44, .42, 28), '#ff7a24', [0, .8, 0]); P.body.add(ring(.505, .035), '#ffffff', [0, 1.01, 0], { r: [Math.PI / 2, 0, 0] }); for (const q of [-.6, .5, 1.6, -1.8, 2.9]) for (let j = 0; j < 5; j++) P.body.ball('#ffe14a', [Math.sin(q + Math.cos(j * 1.257) * .13) * .49, .82 + Math.sin(j * 1.257) * .07, Math.cos(q + Math.cos(j * 1.257) * .13) * .49], .04);
    const e = { x: 0, y: 1.96, z: .37, gap: .19 }; eyes(P.body, e, { r: .12, mad: .45, brow: '#1f5a96' });
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.ball(c, [k * .12, -.26, .02], [.11, .36, .2], { r: [0, 0, k * .4] }); A.add(cone(.17, .36, 4), c, [k * .27, -.58, .02], { r: [0, 0, Math.PI + k * .45], s: [.6, 1, 1] }); }
    for (const L of [P.legL, P.legR]) { L.limb('#ff7a24', [0, .05, 0], [0, -.14, 0], .19); L.limb(c, [0, -.14, 0], [0, -.42, 0], .13); L.ball(c, [0, -.51, .12], [.18, .11, .3]); }
    return { arm: [.5, 1.36], leg: .23, hat: { x: 0, y: 2.34, r: .42 }, eye: e, skull: [1.5, .52, 1.06, .52, 2], lid: '#2f7cc4' };
  },
  function strawberry(P, skin) {
    const g = new T.LatheGeometry(new T.CatmullRomCurve3([[0, .5], [.17, .55], [.36, .85], [.55, 1.3], [.64, 1.72], [.55, 2.02], [.3, 2.16], [0, 2.18]].map(([x, y]) => new V(x, y, 0))).getPoints(20).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 24); P.body.add(g, '#ee2743');
    const rad = y => y < .85 ? .17 + (y - .55) * .63 : y < 1.3 ? .36 + (y - .85) * .42 : y < 1.72 ? .55 + (y - 1.3) * .21 : .64 - (y - 1.72) * .3;
    for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) { const y = .8 + r * .22, q = i / 9 * 6.283 + (r % 2) * .35; if (Math.cos(q) > .55 && y > 1.25 && y < 1.98) continue; P.body.ball('#ffe27a', [Math.sin(q) * rad(y), y, Math.cos(q) * rad(y)], [.03, .045, .03]); }
    const top = SLOT[skin] === 'head' ? .7 : 1; if (![33, 38, 47].includes(skin)) for (let i = 0; i < 8; i++) { const q = i / 8 * 6.283; P.body.add(cone(.17, .62 * top, 5), i % 2 ? '#3fb54a' : '#2f9a3c', [Math.sin(q) * .3, 2.15 - .02 * i % 2, Math.cos(q) * .3], { r: [Math.cos(q) * 1.75, 0, -Math.sin(q) * 1.75], s: [1, 1, .35] }); } if (SLOT[skin] !== 'head') { P.body.limb('#3f8f35', [0, 2.15, 0], [.1, 2.46, 0], .07, .05); for (const [x, z, k] of [[-.12, .1, -.5], [.05, .16, .1], [.18, 0, .6]]) P.body.add(cone(.09, .42, 5), '#4cc95a', [x, 2.36, z], { r: [0, 0, -k] }); }
    const e = { x: 0, y: 1.72, z: .59, gap: .2 }; eyes(P.body, e, { r: .13, mad: .38 }); mouth(P.body, 0, 1.42, .555, .21, .14); P.body.ball('#ff7a8a', [.03, 1.3, .63], [.09, .13, .05]);
    for (let i = 0; i < 14; i++) { const q = i / 14 * 6.283; P.body.ball('#dfe3ee', [Math.sin(q) * .46, 1.0, Math.cos(q) * .46], .04); } P.body.add(cyl(.455, .425, .15, 28), '#1b1722', [0, 1.0, 0]);
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb('#ee2743', [0, 0, 0], [k * .2, -.24, 0], .08); A.limb('#ee2743', [k * .2, -.24, 0], [k * .22, -.4, .08], .075); A.add(cyl(.12, .12, .14, 16), '#1b1722', [k * .22, -.4, .08]); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283; A.add(cone(.03, .09, 6), '#dfe3ee', [k * .22 + Math.sin(q) * .14, -.4, .08 + Math.cos(q) * .14], { r: [Math.PI / 2 * Math.cos(q), 0, -Math.PI / 2 * Math.sin(q)] }); } fist(A, '#ffffff', k * .23, -.57, .13, null, .17); }
    for (const L of [P.legL, P.legR]) { L.limb('#1b1722', [0, .05, 0], [0, -.35, 0], .1); shoe(L, '#1b1722', '#ee2743', '#8a90a6'); }
    return { arm: [.55, 1.42], leg: .19, hat: { x: 0, y: 2.24, r: .47 }, eye: e, skull: [1.72, .645, .46, .645, 2], lid: '#cf1b36' };
  },
  function chicken(P, skin) {
    const w = '#fdfbf5', r = '#e8202c';
    P.body.ball(w, [0, 1.05, 0], [.6, .6, .6]); P.body.limb(w, [0, 1.3, .04], [0, 1.88, .08], .44, .36); for (const [x, y, z] of [[0, 1.42, -.62], [-.18, 1.34, -.6], [.18, 1.34, -.6]]) P.body.ball(w, [x, y, z], [.1, .36, .13], { r: [-.7, 0, -x * 1.6] }); for (const k of [-1, 0, 1]) P.body.ball('#efe6d2', [k * .2, 1.0 - Math.abs(k) * .04, .52], [.12, .1, .1]);
    if (SLOT[skin] !== 'head') for (const [z, y, s] of [[.24, 2.24, .13], [.06, 2.32, .16], [-.13, 2.25, .13]]) P.body.ball(r, [0, y, z], [.07, s, s]);
    P.body.add(cone(.14, .3, 4), '#ffa61a', [0, 1.8, .52], { r: [Math.PI / 2 + .12, 0, 0], s: [1.3, 1, .7] }); P.body.add(cone(.1, .2, 4), '#e8860a', [0, 1.7, .46], { r: [Math.PI / 2 + .45, 0, 0], s: [1.2, 1, .5] }); for (const k of [-1, 1]) P.body.ball(r, [k * .06, 1.58, .46], [.06, .12, .05]);
    const e = { x: 0, y: 1.97, z: .36, gap: .16 }; for (const [k, s, dx, dy] of [[-1, .17, .05, -.04], [1, .12, -.03, .04]]) { P.body.face = true; (P.body.sight ??= []).push([k * .16, 1.98, .37, s]); P.body.ball('#ffffff', [k * .16, 1.98, .37], [s, s, s * .5]); P.body.ball('#17131f', [k * .16 + dx, 1.98 + dy, .37 + s * .4], s * .34); P.body.add(ring(s * .97, .018, 24), '#17131f', [k * .16, 1.98, .375]); P.body.face = false; } // um olho de cada tamanho
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.ball(w, [k * .1, -.24, 0], [.1, .34, .23], { r: [0, 0, k * .3] }); for (const j of [-1, 0, 1]) A.ball('#f1e9d6', [k * .2, -.5 + Math.abs(j) * .05, j * .12], [.06, .15, .08], { r: [0, 0, k * .3] }); }
    for (const L of [P.legL, P.legR]) { L.limb('#ffa61a', [0, 0, 0], [0, -.5, 0], .055); L.ball('#ffa61a', [0, -.5, 0], .07); for (const q of [-.55, 0, .55]) L.limb('#ffa61a', [0, -.56, 0], [Math.sin(q) * .3, -.57, Math.cos(q) * .3], .05, .035); L.limb('#ffa61a', [0, -.56, 0], [0, -.57, -.17], .05, .03); }
    return { arm: [.52, 1.36], leg: .22, hat: { x: 0, y: 2.24, r: .38, z: .06 }, eye: { ...e, r: .17 }, skull: [1.88, .37, .37, .37, 2, .08], lid: '#f0e7d8' };
  },
  function panda(P, skin) {
    const w = '#fbfaf8', d = '#241f2c', n = '#22e6c8', m = '#8b4dff';
    P.body.ball(w, [0, .92, 0], [.42, .38, .37]); P.body.limb(m, [0, .98, 0], [0, 1.2, 0], .41, .34); P.body.add(ring(.41, .035), n, [0, .9, 0], { r: [Math.PI / 2, 0, 0] }); P.body.add(box(.34, .2, .05, .08), d, [0, 1.12, .385]); P.body.add(box(.1, .03, .04, .01), '#ffffff', [-.09, 1.12, .415]); P.body.add(box(.03, .1, .04, .01), '#ffffff', [-.09, 1.12, .415]); P.body.ball('#ff4b7a', [.07, 1.1, .41], .025); P.body.ball(n, [.12, 1.15, .41], .025); P.body.ball(d, [0, .84, -.4], .1);
    P.head.ball(w, [0, .42, 0], [.6, .5, .52]); for (const k of [-1, 1]) { P.head.ball(d, [k * .43, .82, -.04], [.18, .18, .11]); P.head.ball(d, [k * .23, .45, .4], [.17, .2, .11], { r: [0, 0, k * -.5] }); } P.head.ball(w, [0, .25, .43], [.2, .15, .13]); P.head.ball(d, [0, .32, .56], [.075, .05, .04]);
    const e = { x: 0, y: .48, z: .485, gap: .22 }; eyes(P.head, e, { r: .1, brow: null }); mouth(P.head, 0, .18, .5, .1, .06);
    if (SLOT[skin] !== 'head') { P.head.add(new T.TorusGeometry(.63, .06, 8, 28, Math.PI), d, [0, .42, 0]); for (const k of [-1, 1]) { P.head.add(cyl(.2, .2, .16), d, [k * .63, .42, 0], { r: [0, 0, Math.PI / 2] }); P.head.add(ring(.14, .03), n, [k * .72, .42, 0], { r: [0, Math.PI / 2, 0], glow: true }); } P.head.limb(d, [-.62, .3, .1], [-.36, .1, .5], .025); P.head.ball(n, [-.34, .1, .52], .05, { glow: true }); }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb(m, [0, 0, 0], [k * .12, -.12, 0], .14, .13); A.limb(d, [k * .12, -.12, 0], [k * .22, -.38, .06], .12); fist(A, d, k * .22, -.5, .1, n, .16); }
    for (const L of [P.legL, P.legR]) { L.limb(d, [0, .05, 0], [0, -.34, 0], .15); shoe(L, m, '#ffffff', n); }
    return { arm: [.36, 1.22], leg: .2, neck: 1.36, hat: { x: 0, y: .88, r: .48 }, eye: e, skull: [.42, .6, .5, .52, 2], lid: '#3b3448', crease: '#a79fb8' };
  },
  function frog(P, skin) {
    const c = '#8fdc1f', l = '#f2f7b8', j = '#e8202c', y = '#ffc21a';
    P.body.limb(j, [0, .86, 0], [0, 1.16, 0], .37, .33); P.body.add(box(.05, .5, .04, .01), '#ffffff', [0, 1.04, .37]); for (const k of [-1, 1]) P.body.add(box(.05, .46, .3, .02), '#ffffff', [k * .335, 1.04, 0]); P.body.add(ring(.3, .07), '#b8141f', [0, 1.36, 0], { r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 20; i++) { const q = i / 20 * 6.283, f = (1 + Math.cos(q)) / 2; P.body.add(ring(.055, .021, 10), y, [Math.sin(q) * .36, 1.34 - f * .24, Math.cos(q) * (.33 + f * .08)], { r: [i % 2 ? Math.PI / 2 : .2, q + Math.PI / 2, 0] }); } P.body.add(cyl(.12, .12, .05, 20), y, [0, 1.0, .42], { r: [Math.PI / 2, 0, 0] });
    P.head.ball(c, [0, .34, 0], [.68, .4, .52]); P.head.ball(l, [0, .2, .1], [.56, .26, .45]); for (const k of [-1, 1]) { P.head.ball(c, [k * .34, .68, .08], [.23, .23, .22]); P.head.ball('#5fa80f', [k * .07, .46, .5], [.025, .02, .02]); }
    P.head.face = true; P.head.ball('#6b1220', [0, .27, .43], [.42, .07, .12]); P.head.face = false; P.head.add(box(.17, .07, .04, .02), y, [.13, .3, .545], { r: [0, .2, 0] }); // dente de ouro
    const e = { x: 0, y: .7, z: .25, gap: .34 }; eyes(P.head, e, { r: .16, brow: null }); for (const k of [-1, 1]) P.head.ball(c, [k * .34, .79, .25], [.18, .08, .11]);
    if (!SLOT[skin]) { for (const k of [-1, 1]) { P.head.add(box(.36, .22, .06, .05), '#17131f', [k * .34, .66, .36]); P.head.add(box(.4, .05, .07, .02), y, [k * .34, .77, .365]); } P.head.add(box(.32, .05, .06, .02), y, [0, .74, .36]); P.head.sight = null; }
    for (const k of [-1, 1]) { const A = k < 0 ? P.armL : P.armR; A.limb(j, [0, 0, 0], [k * .2, -.22, 0], .12); A.limb(j, [k * .2, -.22, 0], [k * .22, -.36, .08], .12); A.add(ring(.1, .03), '#ffffff', [k * .22, -.38, .08], { r: [Math.PI / 2, 0, 0] }); fist(A, c, k * .22, -.52, .12, null, .16); }
    for (const L of [P.legL, P.legR]) { L.limb(j, [0, .05, 0], [0, -.32, 0], .15); L.add(box(.04, .36, .2, .01), '#ffffff', [.14, -.14, 0]); shoe(L, '#ffffff', j, y); }
    return { arm: [.35, 1.22], leg: .2, neck: 1.36, hat: { x: 0, y: .99, r: .46, z: -.07 }, hat0: { x: 0, y: .84, r: .46, z: -.04 }, eye: { ...e, r: .16, out: 1.3 }, skull: [.34, .68, .4, .52, 2], brow: 1.02, lid: '#7cc814' };
  },
];

// Pálpebra fechada e olho em X: peças à parte, desenhadas só enquanto aparecem.
function gaze(sight, { lid, crease = '#17131f', screen }, skin) {
  const L = new Part(TINTS[skin], skin in FX), X = new Part(null, skin in FX); X.face = true;
  for (const [x, y, z, r] of sight) {
    if (screen) {
      for (const P of [L, X]) { P.face = true; P.add(box(.34, .22, .03, .01), '#10121c', [x, y - .01, z + .006]); }
      L.add(box(.25, .045, .03, .01), '#3df0ff', [x, y - .02, z + .02], { glow: true }); for (const j of [-1, 1]) X.add(box(.26, .055, .03, .01), '#ff5a7a', [x, y - .01, z + .02], { r: [0, 0, j * .7], glow: true }); continue;
    }
    L.face = false; L.ball(lid, [x, y, z], [r * 1.08, r * 1.23, r * .88]); L.face = true;
    const arc = [-1, -.5, 0, .5, 1].map(u => { const h = u * .9, v = -.14 - .3 * (1 - u * u); return new V(x + h * r, y + v * r, z + .88 * r * Math.sqrt(max(0, 1 - (h / 1.08) ** 2 - (v / 1.23) ** 2)) + .004); });
    L.add(new T.TubeGeometry(new T.CatmullRomCurve3(arc), 8, r * .085, 4), crease);
    X.ball('#ffffff', [x, y, z], [r * 1.06, r * 1.21, r * .84]); for (const j of [-1, 1]) X.add(box(r * 1.55, r * .34, r * .2, .01), '#17131f', [x, y, z + r * .8], { r: [0, 0, j * .785] });
  }
  return [null, L.build(), X.build()];
}

const cache = new Map(), moving = {};
function plan(kind, skin) {
  const key = kind + ':' + skin;
  if (!cache.has(key)) {
    const P = Object.fromEntries(['body', 'head', 'armL', 'armR', 'legL', 'legR'].map(k => [k, new Part(TINTS[skin], skin in FX)]));
    const info = BUILD[kind](P, skin), top = info.neck ? P.head : P.body, n = info.neck ?? 0;
    if (skin === 16 && !kind) info.hat = { x: 0, y: 2.34, r: .447 }; else if ([5, 10, 16].includes(skin)) info.hat = info.hat0 ?? info.hat;
    const before = top.solid.length; if (skin) { hat(top, skin, info); if (FIT[skin]?.[kind]) fit(top.solid.slice(before), FIT[skin][kind], info.hat); eyewear(top, skin, info.eye); wings(P.body, skin, info.arm[1] - .08, [-.42, -.5, -.3, -.33, -.55, -.42, -.48, -.5, -.55, -.55, -.38, -.38][kind]); }
    // óculos escuros tampam os olhos; o tapa-olho tampa um só
    let sight = skin === 6 ? null : top.sight; if (sight && skin === 8) sight = sight.slice(0, 1);
    const at = { body: [0, 0, 0], head: [0, n, 0], armL: [-info.arm[0], info.arm[1], 0], armR: [info.arm[0], info.arm[1], 0], legL: [-info.leg, .62, 0], legR: [info.leg, .62, 0] }, built = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, p.build(at[k])]));
    // ponto mais alto, com chapéu e tudo: cambalhota, retrato e nome do jogador usam
    let high = 0; for (const [k, y] of [['body', 0], ['head', n]]) for (const g of [built[k].solid, built[k].glow]) if (g) { g.computeBoundingBox(); high = max(high, g.boundingBox.max.y + y); }
    cache.set(key, { info, ...built, gaze: sight && gaze(sight, info, skin), high });
  }
  return cache.get(key);
}
const capeGeo = () => { const g = new T.PlaneGeometry(1.1, 1.35, 8, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i) * (1 + (.6 - y) * .35); p.setXYZ(i, x, y - .67, Math.cos(x * 3) * .1 - (.67 - y) * .22); } g.computeVertexNormals(); return g; };
let cape, dizzy;

// ---------- movimento ----------
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ease = v => { v = sat(v); return v * v * (3 - 2 * v); };
const hop = v => { v = sat(v); return 4 * v * (1 - v); };                                   // arco de um pulo
const over = v => { v = sat(v) - 1; return 1 + 2.7 * v * v * v + 1.7 * v * v; };            // passa um pouco do ponto e volta
const near = v => v - 2 * PI * Math.round(v / (2 * PI));                                    // menor giro entre dois ângulos
const put = (o, x, y, z) => { o[0] = x; o[1] = y; o[2] = z; };
// Pose pedida neste quadro. É uma só, reaproveitada por todos, para não criar lixo a cada quadro.
// perna: x frente/trás, z lados, h levantada, s deslizada; y/ox/oz lugar; sx/sy giro do corpo todo; drop agachada
const A = { la: [0, 0, 0], ra: [0, 0, 0] };
function rest(a) {
  a.lx = a.rx = a.lz = a.rz = a.lh = a.rh = a.ls = a.rs = a.bx = a.by = a.bz = a.px = a.drop = a.hx = a.hy = a.hz = a.y = a.ox = a.oz = a.sx = a.sy = a.go = 0;
  a.sq = 1; a.rate = 18; a.shut = false; put(a.la, 0, 0, -.12); put(a.ra, 0, 0, .12); return a;
}
// Gira o corpo em volta do meio e o encosta no chão por onde ele alcança (pés, barriga ou cabeça): serve para rolar e para deitar.
// Ajuste antes as pernas da pose: o pé mais baixo, no ângulo de agora ou no pedido, também segura o corpo.
const reach = (co, q) => .58 * co + .62 * C(q) + (S(q) > 0 ? .41 : -.25) * S(q);
function tumble(a, angle, h) {
  const c = 1.2, r = h.anim.thick, co = C(angle), si = S(angle), low = max(r, .45 * co + r * .62, reach(co, angle + h.legL.rotation.x), reach(co, angle + a.lx), r * .7 + (c + r * .7 - h.high) * co);
  a.sx = angle; a.y += low - c * co; a.ox -= c * si * S(a.sy); a.oz -= c * si * C(a.sy);
}

// Comemoração própria de cada personagem.
const CHEER = [
  (a, s) => { a.sy = s * 9; }, // ninja: giros rápidos
  (a, s) => { const w = S(s * 9); a.y = 0; a.lx = max(0, w) * -.9; a.rx = max(0, -w) * -.9; put(a.la, -1.5, 0, .3 + w * .3); put(a.ra, -1.5, 0, -.3 + w * .3); a.bz = w * .07; }, // pisadas de fúria
  (a, s) => { a.y = .1 + abs(S(s * 5)) * .12; put(a.la, s * 9, 0, -.6); put(a.ra, -s * 9, 0, .6); a.hy = S(s * 5) * .9; }, // hélices
  (a, s, h) => { const c = (s * .9) % 1, v = min(1, c * 1.6), q = -v * PI * 2; a.sq = c > .62 ? 1 - S((c - .62) / .38 * PI) * .12 : 1; a.sx = q; a.y = S(v * PI) * 1.3 + 1.1 - 1.1 * C(q); a.oz = -1.1 * S(q); }, // mortal, em volta do meio do corpo
  (a, s) => { const w = S(s * 5); a.y = 0; a.sq = 1; a.bz = w * .2; put(a.la, 0, 0, -.9 - w * .5); put(a.ra, 0, 0, .9 - w * .5); a.lx = w * .4; a.rx = -a.lx; }, // ginga
  (a, s) => { a.y = 0; a.sq = 1 + S(s * 2.4) * .03; a.bz = S(s * 2.4) * .1; put(a.la, -.9, 0, .75); put(a.ra, -.9, 0, -.75); a.hx = -.12; a.shut = s > .5; }, // medita
  (a, s) => { a.y = max(0, S(s * 8)) * .16; a.bx = -.18 + S(s * 8) * .16; a.hx = -.3 + S(s * 24) * .06; put(a.la, -1.7, 0, -.5); put(a.ra, -1.7, 0, .5); a.lx = max(0, S(s * 4)) * -.8; a.rx = max(0, -S(s * 4)) * -.8; }, // ruge
  (a, s) => { a.y = .12 + S(s * 4) * .1; a.sq = .94; a.bz = S(s * 3) * .3; put(a.la, 0, 0, -1.5 + S(s * 3) * .3); put(a.ra, 0, 0, 1.5 + S(s * 3) * .3); a.lx = -.35; a.rx = .35; }, // surfa
  (a, s) => { a.y = abs(S(s * 10)) * .12; a.bx = abs(S(s * 10)) * .22; put(a.la, -1.3, 0, -.75); put(a.ra, -.75 + S(s * 26) * .4, 0, -.45); a.lx = -.3; a.rx = .2; }, // guitarra imaginária
  (a, s) => { a.y = abs(S(s * 9)) * .55; put(a.la, 0, 0, -1.3 + S(s * 34) * .8); put(a.ra, 0, 0, 1.3 - S(s * 34) * .8); a.lx = S(s * 28) * .7; a.rx = -a.lx; a.bz = S(s * 13) * .15; }, // bate asas
  (a, s) => { const w = Math.sign(S(s * 9)); a.y = 0; a.sq = 1; a.bz = w * .16; put(a.la, w * .35, 0, -w * .9); put(a.ra, -w * .35, 0, -w * .9); }, // dancinha
  (a, s) => { const j = abs(S(s * 4.5)); a.y = j * 1.05; a.sq = .8 + j * .32; a.lx = a.rx = -1.1 * (1 - j); }, // pulos de sapo
];
// Robozinho: [braço E x, z, braço D x, z, tronco y, tronco z, cabeça y]
const BOT = [[-1.57, -.05, 0, .1, .6, 0, -.7], [-1.57, -.05, -1.57, .05, 0, 0, .5], [0, -.1, -1.57, .05, -.6, 0, .7], [0, -1.57, 0, 1.57, 0, .17, -.5], [-3.05, 0, 0, 1.57, .35, -.17, .6], [0, -1.57, -3.05, 0, -.35, .17, -.6], [-1.57, .75, -1.57, -.75, 0, 0, 0], [.7, -.1, .7, .1, 0, 0, .9]];
// Coreografia: [braço E x, z, braço D x, z, tronco y, tronco z, quadril, pernas abertas, pulo, cabeça y]
const POP = [[-.2, -2.55, -.2, 2.55, 0, 0, 0, .3, 0, 0], [-1.25, .75, -1.25, -.75, 0, 0, 0, .12, 0, 0], [0, -.75, -.3, 2.35, -.35, .16, -.1, .22, 0, -.5], [-.3, -2.35, 0, .75, .35, -.16, .1, .22, 0, .5],
  [0, -1.57, 0, 1.57, .2, .22, -.1, .2, 0, .3], [0, -1.57, 0, 1.57, -.2, -.22, .1, .2, 0, -.3], [-.2, -2.2, -.2, 2.2, 0, 0, 0, .55, .62, 0], [.25, -.95, .25, .95, 0, 0, .08, .16, 0, .6]];
// Danças à escolha: recebem a pose, os segundos desde o começo e o personagem. Cabem em um quadrado de 1,3 de lado.
const DANCE = [
  (a, s, h) => { const j = abs(S(s * 6)); put(a.la, -.2, 0, -2.6 + S(s * 12) * .25); put(a.ra, -.2, 0, 2.6 - S(s * 12) * .25); a.y = j * .4; a.sq = .93 + j * .12; CHEER[h.kind](a, s, h); },
  // Passinho: um chute cruzado por tempo, com o outro pé pulando, e um giro no fim da frase
  (a, s) => {
    const b = s * 5.2, n = floor(b), f = b - n, kick = S(f * PI), m = n % 2 ? -1 : 1, bar = b % 16;
    a.rate = 30; a.y = kick * .13; a.sq = .9 + kick * .13; a.by = -m * .42 * kick; a.bz = m * .12; a.px = -m * .07; a.hz = -m * .1;
    if (m > 0) { a.lx = -1.05 * kick; a.lz = .6 * kick; a.rx = .42 * kick; } else { a.rx = -1.05 * kick; a.rz = -.6 * kick; a.lx = .42 * kick; }
    put(a.la, -1.25 - m * .7 * kick, 0, .3); put(a.ra, -1.25 + m * .7 * kick, 0, -.3);
    if (bar > 12) { const v = ease((bar - 12) / 3.4); a.sy = v * PI * 2; put(a.la, -.2, 0, -1.2 - v * .9); put(a.ra, -.2, 0, 1.2 + v * .9); }
  },
  // Robozinho: pose, tranco, pausa
  (a, s) => {
    const b = s / .4, n = floor(b), f = b - n, p = BOT[n % 8], j = exp(-f * 8) * S(f * 42) * .16, m = n % 2;
    a.rate = 42; put(a.la, p[0] + j, 0, p[1]); put(a.ra, p[2] - j, 0, p[3]); a.by = p[4]; a.bz = p[5]; a.hy = p[6]; a.hz = (m ? .14 : -.14) * (p[6] ? 1 : 0); a.hx = j * .5;
    a.drop = .1 * exp(-f * 7); const up = S(sat(f * 2.2) * PI) * .2; if (m) a.lh = up; else a.rh = up;
  },
  // Minhoca: pula de barriga e ondula de um lado para o outro
  (a, s, h) => {
    if (s < .14) { const v = ease(s / .14); a.drop = .2 * v; a.sq = 1 - .12 * v; put(a.la, .9 * v, 0, -.3); put(a.ra, .9 * v, 0, .3); return; }
    const u = s - .5, n = max(0, floor(u / 3.4)), q = u - n * 3.4, d = n % 2 ? -1 : 1, fly = ease((s - .14) / .36), turn = ease((q - 3) / .4), on = ease(u / .25) * (1 - ease((q - 2.85) / .15) * .9), w = S(q * 9), w2 = S(q * 9 - 1.5);
    a.rate = 26; a.sy = d * (h.anim.mode === 'dance' ? .7 : 1.12) * (1 - 2 * turn) * fly; a.go = d * (-.42 + .84 * ease(q / 3)) * (n ? 1 : fly); a.lx = a.rx = .35 * fly + (w2 > 0 ? .95 : .15) * w2 * on; tumble(a, fly * 1.45 + w * .3 * on, h); a.by = a.hy = -d * .62 * fly * (1 - 2 * turn);
    a.y += hop((s - .14) / .36) * .7 + hop((q - 3) / .4) * .6 + on * .04; a.hx = -.6 - w2 * .4 * on;
    const k = a.by / 1.55 * fly; put(a.la, -3.1 * fly - k + w * .3 * on, 0, -.3); put(a.ra, -3.1 * fly + k + w * .3 * on, 0, .3);
  },
  // Moonwalk: de lado, deslizando para trás; no fim da linha, um giro na ponta dos pés
  (a, s) => {
    const n = floor(s / 2.3), u = s - n * 2.3, d = n % 2 ? -1 : 1, go = sat(u / 1.8), v = ease((u - 1.8) / .5), b = go * 5, k = floor(min(b, 4.999)), p = ease(b - k), flat = k % 2;
    a.rate = 26; a.sy = -d * 1.32 * (n ? 1 : ease(s / .22)) + d * (2.64 + PI * 2) * v; a.go = n ? d * (go - .5) * 1.1 : go * .55;
    const back = .27 - .54 * p, toe = -.12 + .5 * p, heel = .62 * (1 - p * .75); if (flat) { a.ls = back; a.rs = toe; a.rx = heel; } else { a.rs = back; a.ls = toe; a.lx = heel; }
    a.bx = .1; a.hx = .1 + S(b * PI * 2) * .1; a.y = S(v * PI) * .12; const near = d > 0 ? a.ra : a.la, far = d > 0 ? a.la : a.ra; put(near, (flat ? .5 : -.5) * (1 - 2 * p), 0, d * .16); put(far, -2.5, 0, d * .5); // mão de lá na aba do chapéu
    if (v > 0 && v < 1) { a.rx = a.lx = .2; a.ls = a.rs = 0; put(a.la, -.3, 0, -1.3); put(a.ra, -.3, 0, 1.3); }
  },
  // Helicóptero: torce, decola girando de braços abertos e pousa tonto
  (a, s) => {
    const u = s % 3.2; a.rate = 24;
    if (u < .32) { const v = ease(u / .32); a.sy = -.9 * v; a.drop = .18 * v; a.sq = 1 - .1 * v; put(a.la, 0, 0, -.5 - v); put(a.ra, 0, 0, .5 + v); }
    else if (u < 2.4) { const v = (u - .32) / 2.08, e = v * v * (3 - 2 * v); a.sy = -.9 + (.9 + PI * 10) * e; a.y = .66 * ease(v * 2.8) * ease((1 - v) * 3); a.sq = 1.05; a.bz = S(u * 6) * .1; put(a.la, 0, 0, -1.57 + S(u * 40) * .07); put(a.ra, 0, 0, 1.57 - S(u * 40) * .07); a.lx = .12; a.rx = -.12; a.lz = -.3; a.rz = .3; }
    else { const v = (u - 2.4) / .8, k = (1 - v) * S(v * PI * 4); a.sq = 1 - .2 * exp(-v * 7) * C(v * 12); a.bz = k * .3; a.px = k * .1; a.hz = -k * .4; a.hx = .12; put(a.la, .2, 0, -.9 + k * .6); put(a.ra, .2, 0, .9 + k * .6); a.lz = -.16; a.rz = .16; }
  },
  // Sambadinha: pé ligeiro, quadril solto, braços abertos e uma voltinha
  (a, s) => {
    const b = s * 8.4, w = S(b), t = S(b * 2), u = s % 4.5, turn = ease((u - 3.2) / .95);
    a.rate = 30; a.px = w * .16; a.bz = -w * .22; a.by = S(b * .5) * .34; a.y = abs(t) * .05; a.sq = .97 + abs(t) * .04; a.ls = w * .2; a.rs = -w * .2; a.lh = max(0, C(b)) * .13; a.rh = max(0, -C(b)) * .13; a.lx = -w * .15; a.rx = w * .15;
    a.hz = w * .14; a.sy = S(s * 1.4) * .5 * (1 - turn) + turn * PI * 2; put(a.la, -.35 + w * .25, 0, -1.3 - S(b * .5) * .45 - turn * .8); put(a.ra, -.35 - w * .25, 0, 1.3 - S(b * .5) * .45 + turn * .8);
  },
  // Cambalhota: rola para um lado, comemora, rola de volta
  (a, s, h) => {
    const n = floor(s / 1.9), u = s - n * 1.9, d = n % 2 ? -1 : 1, v = ease((u - .22) / .68), k = S(sat((u - .2) / .72) * PI), tuck = sat(k * 2.2), end = d * .48;
    a.rate = 26; a.sy = d * 1.5 * (ease(u / .2) - ease((u - .98) / .22)); a.go = (n ? -end : 0) + (n ? 2 * end : end) * v; const crouch = ease(u / .2) * (1 - ease((u - .2) / .12));
    a.drop = .24 * crouch; a.lx = a.rx = -1.75 * tuck; tumble(a, v * PI * 2, h); a.y += hop(v) * .12; a.sq = 1 - crouch * .12 - tuck * .1; a.hx = .55 * tuck; const arm = -(2.85 - 1.3 * ease(v * 6.28 - 2.2)) * max(tuck, crouch); put(a.la, arm, 0, -.12); put(a.ra, arm, 0, .12); // braços para a frente no mergulho, abraça os joelhos depois
    if (u > .9) { const e = u - .9; a.sq = 1 - .2 * exp(-e * 9) * C(e * 16); } if (u > 1.05) { const e = u - 1.05, o = over(e / .22), j = hop((e - .1) / .4); a.y += j * .28; put(a.la, -.25, 0, -.12 - 2.3 * o); put(a.ra, -.25, 0, .12 + 2.3 * o); a.lz = -.22 * o; a.rz = .22 * o; a.hx = -.15 * o; }
  },
  // Levitar: pernas cruzadas, olhos fechados, subindo e descendo devagar
  (a, s) => {
    const r = over((s - .16) / .6), u = s % 5, turn = ease((u - 3.2) / 1.4), br = -S(s * 1.25);
    a.rate = 12; if (s < .16) { a.drop = .2 * ease(s / .16); a.sq = .9; put(a.la, 0, 0, -.5); put(a.ra, 0, 0, .5); return; }
    a.y = r * (.55 + .12 * S(s * 2.3)); a.lx = -1.05; a.rx = -.6; a.lz = 1.2; a.rz = -1.2; a.lh = .08; a.rh = .02; a.sy = turn * PI * 2; a.bz = S(s * 1.15) * .06; a.sq = 1 + S(s * 2.3) * .02; a.hx = -.08; a.shut = s > .45;
    if (br > 0) { put(a.la, -.25, 0, -.95 - br * 1.7); put(a.ra, -.25, 0, .95 + br * 1.7); } else { put(a.la, -.65 + br * .5, 0, -.95 - br * 1.25); put(a.ra, -.65 + br * .5, 0, .95 + br * 1.25); }
  },
  // Coreografia: uma pose por tempo, todo mundo junto
  (a, s) => {
    const b = s / .42, n = floor(b), f = b - n, p = POP[n % 8]; a.rate = 24;
    put(a.la, p[0], 0, p[1]); put(a.ra, p[2], 0, p[3]); a.by = p[4]; a.bz = p[5]; a.px = p[6]; a.lz = -p[7]; a.rz = p[7]; a.y = p[8] * hop(f); a.hy = p[9]; a.drop = p[8] ? 0 : .11 * exp(-f * 5) + (n % 8 === 1 ? .1 : 0); a.sq = p[8] ? 1.04 : 1 - .06 * exp(-f * 6);
    if (n % 8 === 7) a.sy = ease(f / .85) * PI * 2;
  },
  // Bate-cabeça: pernas abertas, três pancadas e a cabeça rodando
  (a, s) => {
    const b = s * 2.7, f = b % 1, g = f < .4 ? ease(f / .4) : 1 - ease((f - .4) / .6), u = b % 8, wheel = ease((u - 5) / .4) * (1 - ease((u - 7.5) / .5)), q = (u - 5) * PI * 1.35;
    a.rate = 30; a.lz = -.34; a.rz = .34; a.drop = .1 + g * .05; a.y = (1 - g) * .03; a.hx = (-.5 + g * 1.35) * (1 - wheel) + C(q) * .5 * wheel; a.bx = (-.12 + g * .5) * (1 - wheel) + (.18 + C(q) * .28) * wheel; a.bz = S(q) * .34 * wheel; a.hz = S(q) * .4 * wheel; a.sy = S(s * 1.1) * .35;
    put(a.la, -.25 + g * .5, 0, -.45); put(a.ra, -2.85 + g * .75, 0, -.1 + wheel * .3);
  },
];
// Manias de quem está parado: duração de cada uma.
const FIDGET = [2.3, 1.5, .75, 1.7, 1.8];

export class Hero {
  constructor(kind, skin = 0, { dance = 0 } = {}) {
    this.kind = kind in BUILD ? kind : 0; skin = Number.isInteger(skin) ? skin : 0; this.skin = skin; this.dance = dance;
    // tudo o que é da animação fica em anim: as arenas penduram outros dados no personagem
    this.anim = { since: 9, mode: '', num: 0, at: [0, 0, 0, 0, 0], gap: [0, 0, 0, 0, 0], quick: .26, face: 0, turn: 0, px: 0, low: 0, eyes: [null, null, null], seen: 0, blink: 0, fidget: -1, act: 0, whirl: 0 };
    const b = this.anim.plan = plan(this.kind, skin), i = b.info, mat = this.anim.mat = skin === 12 ? GOLD : skin === 18 ? ICE : skin === 47 ? CHOCO : FX[skin] ?? SOLID; this.high = b.high; this.anim.thick = [.44, .52, .5, .58, .6, .68, .74, .6, .66, .66, .6, .56][this.kind]; // grossura do corpo deitado
    this.root = new T.Group(); this.spin = new T.Group(); this.spin.rotation.order = 'YXZ'; this.body = new T.Group(); this.root.add(this.spin); this.spin.add(this.body);
    // as malhas não se mexem dentro da junta: entram direto nela e com a matriz parada
    const fill = (g, built) => { for (const m of [...meshOf(built, mat).children]) { m.matrixAutoUpdate = false; g.add(m); } return g; };
    fill(this.body, b.body);
    this.head = new T.Group(); this.head.position.y = i.neck ?? 0; fill(this.head, b.head); this.body.add(this.head); this.anim.crown = i.neck ? this.head : this.body;
    const joint = (built, x, y) => { const g = new T.Group(); g.position.set(x, y, 0); return fill(g, built); };
    this.armL = joint(b.armL, -i.arm[0], i.arm[1]); this.armR = joint(b.armR, i.arm[0], i.arm[1]); this.body.add(this.armL, this.armR);
    this.legL = joint(b.legL, -i.leg, .62); this.legR = joint(b.legR, i.leg, .62); this.spin.add(this.legL, this.legR);
    if (skin === 15) { cape ??= [capeGeo(), new T.MeshStandardMaterial({ color: '#e8202c', side: T.DoubleSide, roughness: .7 })]; this.cape = new T.Mesh(...cape); this.cape.castShadow = true; this.cape.position.set(0, i.arm[1] + .14, [-.4, -.46, -.27, -.3, -.5, -.4, -.46, -.46, -.5, -.52, -.36, -.36][this.kind]); this.body.add(this.cape); }
    if (skin === 16) { const h = i.hat, m = new T.Mesh(BALL, GLASS), big = [.84, .72, .86, .82, .68, .86, .95, .74, .86, .66, .86, .9][this.kind]; m.scale.setScalar(big); m.position.set(h.x, h.y - [.34, .5, .4, .42, .42, .4, .42, .45, .55, .42, .42, .36][this.kind], 0); this.anim.crown.add(m); }
    if (MOVING[skin]) { const [y, make] = MOVING[skin], h = i.hat; this.anim.extra = meshOf(moving[skin] ??= make()); this.anim.extra.scale.setScalar(h.r); this.anim.extra.position.set(h.x, h.y + (y + (h.f ?? 0) * (skin === 37 ? .2 : 0)) * h.r, h.z ?? 0); this.anim.crown.add(this.anim.extra); this.high = max(this.high, (i.neck ?? 0) + this.anim.extra.position.y + h.r * (skin === 37 ? .52 : .18)); }
    dizzy ??= new Part().add(new T.IcosahedronGeometry(.1, 0), '#ffe14a', [.55, 0, 0], { glow: true }).add(new T.IcosahedronGeometry(.1, 0), '#ffe14a', [-.3, 0, .46], { glow: true }).add(new T.IcosahedronGeometry(.1, 0), '#ffe14a', [-.3, 0, -.46], { glow: true }).build();
    this.stars = meshOf(dizzy); this.stars.visible = false; this.root.add(this.stars);
    this.phase = Math.random() * 6; this.t = this.phase; this.y = 0;
    this.anim.blink = this.t + 1.3 + Math.random() * 3.5; this.anim.act = this.t + 1.5 + Math.random() * 5;
  }
  burn() { this.root.traverse(m => { if (m.isMesh && m.userData.solid) m.material = BURNT; }); }
  // Olhos: 0 abertos, 1 fechados, 2 em X. Quem usa óculos escuros não muda.
  look(n) {
    if (n === this.anim.seen || !this.anim.plan.gaze) return; if (this.anim.eyes[this.anim.seen]) this.anim.eyes[this.anim.seen].visible = false; this.anim.seen = n; if (!n) return;
    if (!this.anim.eyes[n]) { const m = this.anim.eyes[n] = meshOf(this.anim.plan.gaze[n], n === 1 ? this.anim.mat : this.skin in FX ? this.anim.mat : SOLID); m.traverse(o => { o.castShadow = o.userData.solid = false; }); this.anim.crown.add(m); }
    this.anim.eyes[n].visible = true;
  }
  // mode: idle | run | jump | win | dance | ko | pound | hold | throw | drive | shove | hurt
  // speed: ritmo da corrida; k: avanço do golpe ou volante do kart; lean: curva da corrida, de -1 a 1, com o sinal do giro
  // (positivo quando root.rotation.y está aumentando). Sem lean, a inclinação sai sozinha do giro de root.
  pose(dt, mode = 'idle', { speed = 1, k = 0, lean } = {}) {
    this.t += dt; const t = this.t, a = rest(A), kind = this.kind, neck = BUILDNECK[kind], party = mode === 'win' || mode === 'dance', num = party && DANCE[this.dance] ? this.dance : 0, fresh = mode !== this.anim.mode || num !== this.anim.num;
    clock.value = performance.now() / 1000 % 3600;
    if (fresh) { this.anim.since = 0; this.anim.quick = mode === 'shove' || mode === 'hurt' ? .07 : this.anim.mode === 'shove' || this.anim.mode === 'hurt' ? .16 : .26; this.anim.mode = mode; this.anim.num = num; this.anim.fidget = -1; this.anim.act = t + 1.2 + Math.random() * 4.5; } else this.anim.since += dt;
    const s = mode === 'dance' ? clock.value : this.anim.since; // na sala todo mundo dança no mesmo compasso
    if (mode === 'idle') {
      const f = [5, 3, 2.5, 4, 2, 1.4, 3.4, 2.6, 5, 7, 3, 3.6][kind], w = S(t * f); a.sq = 1 + w * .025; a.bz = S(t * f / 2) * .04; put(a.la, w * .08, 0, -.15); put(a.ra, -w * .08, 0, .15); a.hy = S(t * .9) * .25; if (kind === 1) { put(a.la, -1.25, 0, .25); put(a.ra, -1.25 + S(t * 6) * .12, 0, -.25); }
      if (t > this.anim.act) { if (this.anim.fidget < 0) { this.anim.fidget = floor(Math.random() * 5); if (kind === 5 && this.anim.fidget === 2) this.anim.fidget = 0; } const d = FIDGET[this.anim.fidget], e = t - this.anim.act; if (e > d) { this.anim.fidget = -1; this.anim.act = t + 2.5 + Math.random() * 6; } else this.habit(a, this.anim.fidget, e, ease(e / .2) * ease((d - e) / .25), e / d); }
    }
    if (mode === 'run') {
      const c = t * 15 * speed, w = S(c), air = abs(w); a.lx = w * .98; a.rx = -w * .98; put(a.la, -w * 1.15, 0, -.22); put(a.ra, w * 1.15, 0, .22); a.bx = .17; a.y = air * .16; a.sq = .95 + air * .09; a.by = w * .12; if (kind === 4) a.bz = w * .16;
      const r = this.root.rotation.y, want = lean ?? max(-1, min(1, near(r - this.anim.face) / max(dt, .004) / 7)); this.anim.turn += (want - this.anim.turn) * (1 - exp(-dt * 10)); a.bz -= this.anim.turn * .3; a.hy = this.anim.turn * .45; a.ox = this.anim.turn * .05;
    } else this.anim.turn = 0;
    this.anim.face = this.root.rotation.y;
    if (mode === 'shove') { a.rate = 60; a.bx = .66; a.hx = neck ? -.5 : -.12; a.lx = -1.05; a.rx = .95; put(a.la, -1.75, 0, .1); put(a.ra, -1.75, 0, -.1); a.oz = .16; a.y = .1; a.sq = 1.07; } // investida de braços esticados
    if (mode === 'hurt') { const w = S(t * 26); a.rate = 50; a.bx = -.55; a.hx = neck ? -.6 : -.3; a.hz = w * .12; a.bz = w * .14; a.by = S(t * 15) * .3; a.lx = -.95 + w * .12; a.rx = -.6 - w * .12; a.lz = -.3; a.rz = .3; put(a.la, -1.15, 0, -1.05 + w * .25); put(a.ra, -1.15, 0, 1.05 + w * .25); a.y = .28; a.sq = .97; } // levou: arqueado para trás
    if (mode === 'drive') { a.lx = a.rx = -1.45; put(a.la, -1.15 - k * .25, 0, .28); put(a.ra, -1.15 + k * .25, 0, -.28); a.bz = -k * .16; a.y = -.12; a.hy = -k * .4; }
    if (mode === 'jump') { a.lx = -.7; a.rx = .4; put(a.la, -.3, 0, -2.2); put(a.ra, -.3, 0, 2.2); a.sq = 1.06; }
    if (mode === 'hold') { put(a.la, -2.75, 0, .15); put(a.ra, -2.75, 0, -.15); a.bz = S(t * 28) * .05; a.lx = S(t * 22) * .3; a.rx = -a.lx; }
    if (mode === 'pound') { const h = max(0, 1 - k * 8); put(a.la, -2.6 + h * 2, 0, .3); put(a.ra, -2.6 + h * 2, 0, -.3); a.bx = h * .5; a.sq = 1 - h * .1; }
    if (mode === 'throw') { const h = min(1, k * 7); put(a.ra, -2.9 + h * 3.1, 0, 0); put(a.la, -.5, 0, -.5); a.bx = -.2 + h * .45; }
    if (mode === 'ko') { a.sx = -1.45; a.y = .38; put(a.la, 0, 0, -1.3); put(a.ra, 0, 0, 1.3); a.lx = .25; a.rx = -.2; }
    if (party) { DANCE[num](a, s, this); a.ox += a.go * (mode === 'dance' ? .4 : 1); } // na sala, dança quase no lugar para caber na fila
    if (!neck) { a.bx += a.hx * .5; a.by += a.hy * .5; a.bz += a.hz * .45; } // sem pescoço, o corpo todo acompanha a cabeça

    // lugar e giro do corpo são exatos; na troca de movimento, a diferença some em um instante
    const o = this.anim.at, g = this.anim.gap, want = A.want ??= [0, 0, 0, 0, 0]; want[0] = a.y; want[1] = a.ox; want[2] = a.oz; want[3] = a.sx; want[4] = a.sy;
    const fade = 1 - ease((this.anim.since + dt) / this.anim.quick); for (let i = 0; i < 5; i++) { if (fresh) g[i] = i > 2 ? near(o[i] - want[i]) : o[i] - want[i]; o[i] = want[i] + g[i] * fade; }
    this.spin.position.set(o[1], o[0], o[2]); this.spin.rotation.x = o[3]; this.spin.rotation.y = o[4];
    // o resto persegue a pose, sempre pelo giro mais curto
    const rate = max(a.rate, this.anim.since < .2 && this.anim.quick < .2 ? 40 : 0), q = 1 - exp(-dt * rate), { armL, armR, legL, legR, body, head } = this;
    turn(armL.rotation, a.la[0], a.la[1], a.la[2], q); turn(armR.rotation, a.ra[0], a.ra[1], a.ra[2], q); turn(legL.rotation, a.lx, 0, a.lz, q); turn(legR.rotation, a.rx, 0, a.rz, q); turn(body.rotation, a.bx, a.by, a.bz, q); if (neck) turn(head.rotation, a.hx, a.hy, a.hz, q);
    body.scale.y += (a.sq - body.scale.y) * q; body.scale.x = body.scale.z = 2 - body.scale.y;
    this.anim.px += (a.px - this.anim.px) * q; this.anim.low += (a.drop - this.anim.low) * q;
    // o tronco dobra no quadril, para não se soltar das pernas
    const H = .62, bx = body.rotation.x, by = body.rotation.y, bz = body.rotation.z, hx = -H * S(bz) * C(by), hz = H * S(bz) * S(by), hy = H * C(bz); body.position.set(this.anim.px - hx, H - (hy * C(bx) - hz * S(bx)) - this.anim.low, -(hy * S(bx) + hz * C(bx)));
    const stand = abs(near(o[3])) < .3 ? o[0] : 9; foot(legL, a.lh, a.ls, q, stand); foot(legR, a.rh, a.rs, q, stand);
    if (this.cape) this.cape.rotation.x = .1 + (mode === 'run' ? .75 : mode === 'jump' ? -.4 : .12) + S(t * 7) * .06;
    if (this.skin === 32) { this.anim.whirl += ((mode === 'run' ? 34 : mode === 'ko' ? 1.5 : party || mode === 'jump' ? 22 : 7) - this.anim.whirl) * min(1, dt * 4); this.anim.extra.rotation.y = (this.anim.extra.rotation.y + this.anim.whirl * dt) % (PI * 2); }
    if (this.skin === 37) { const w = S(t * 21) * .09 + S(t * 33.7) * .07; this.anim.extra.scale.set(1 - w * .6, 1 + w * 1.6, 1 - w * .6).multiplyScalar(this.anim.plan.info.hat.r); this.anim.extra.rotation.z = S(t * 9) * .12 - bz * .5; }
    const ko = mode === 'ko'; this.stars.visible = ko; if (ko) { this.stars.position.set(0, .95, -1.7); this.stars.rotation.y = t * 5; }
    let eye = ko ? 2 : a.shut ? 1 : 0; if (!eye && t > this.anim.blink) { eye = 1; if (t > this.anim.blink + .12) { eye = 0; this.anim.blink = t + (Math.random() < .2 ? .16 : 1.7 + Math.random() * 3.8); } } this.look(eye);
  }
  // n: 0 olha em volta, 1 coça a cabeça, 2 pulinho, 3 espreguiça, 4 bate o pé; e: segundos, w: força, f: fração
  habit(a, n, e, w, f) {
    if (n === 0) { const d = f < .5 ? 1 : -1, h = ease(f < .5 ? f / .14 : (f - .5) / .14); a.hy = a.hy * (1 - w) + w * d * .75 * (d < 0 ? 2 * h - 1 : h) * (d < 0 ? 1 : 1); a.hx -= .08 * w; }
    if (n === 1) { a.ra[0] += (-2.75 - a.ra[0]) * w; a.ra[2] += (-.42 + S(e * 30) * .16 - a.ra[2]) * w; a.hz = .2 * w; a.hx = .1 * w; }
    if (n === 2) { const c = ease(f / .25) * (1 - ease((f - .25) / .1)), j = hop((f - .28) / .5), l = f > .76 ? S((f - .76) / .24 * PI) : 0; a.drop = .14 * c + .08 * l; a.sq = 1 - .1 * c + .06 * j - .09 * l; a.y = j * .34; a.la[2] -= 1.1 * j; a.ra[2] += 1.1 * j; }
    if (n === 3) { put(a.la, a.la[0] * (1 - w) - .2 * w, 0, -.15 - 2.5 * w); put(a.ra, a.ra[0] * (1 - w) - .2 * w, 0, .15 + 2.5 * w); a.sq += .07 * w; a.bx = -.1 * w; a.hx = -.3 * w; a.shut = w > .8; a.bz += S(e * 5) * .07 * w; }
    if (n === 4) { a.rx = -.38 * max(0, S(e * 16)) * w; put(a.la, .2 * w, 0, -.15 - .75 * w); put(a.ra, .2 * w, 0, .15 + .75 * w); a.bz = -.05 * w; a.hz = .12 * w; }
  }
}
function turn(r, x, y, z, q) { const i = r.x + near(x - r.x) * q; r.set(abs(i) > 7 ? i % (PI * 2) : i, r.y + near(y - r.y) * q, r.z + near(z - r.z) * q); }
// Sobe a perna o bastante para a sola nunca atravessar o chão, mesmo com ela torta.
function foot(leg, lift, slide, q, y) {
  const { x, z } = leg.rotation, u = leg.userData; u.h = (u.h ?? 0) + (lift - (u.h ?? 0)) * q; u.s = (u.s ?? 0) + (slide - (u.s ?? 0)) * q;
  const low = (-.62 * C(z) - .17 * abs(S(z))) * C(x) - (x > 0 ? .36 : .2) * abs(S(x)); leg.position.y = .62 + u.h + max(0, -.62 - low - u.h - max(0, y)); leg.position.z = u.s;
}
const BUILDNECK = [0, 0, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1];
