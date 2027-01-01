// Rastros de quem corre. Um sistema por cena, com um desenho só para as partículas de todos os jogadores.
import * as T from '../vendor/three.js';

export const TRAILS = [{ name: 'Nenhum' }, { name: 'Estrelas' }, { name: 'Corações' }, { name: 'Fogo' }, { name: 'Bolhas' }, { name: 'Notas musicais' }, { name: 'Arco-íris' }, { name: 'Confete' }, { name: 'Raios' }];

const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
// rate: por segundo correndo; life: segundos; size: metros; up: subida; grav: queda; wide/high: onde nasce; spin: giro; sway: balanço
const KIND = [null,
  { cells: [0], colors: ['#ffd21f', '#ffe97a', '#ffb01f'], rate: 15, life: .75, size: .42, up: 1.1, grav: 1.6, wide: .5, high: .55, spin: 4, sway: 0 },
  { cells: [1], colors: ['#ff3d6e', '#ff7aa8', '#ff2048'], rate: 11, life: .95, size: .44, up: 1.25, grav: 0, wide: .5, high: .5, spin: 0, sway: .5 },
  { cells: [2], colors: ['#ff8a1f', '#ffb51f', '#ff4a1a'], rate: 32, life: .55, size: .74, up: 1.5, grav: -1.2, wide: .34, high: .2, spin: 0, sway: .25 },
  { cells: [3], colors: ['#ffffff', '#c9f1ff', '#e6dcff'], rate: 13, life: 1.15, size: .48, up: .8, grav: -.5, wide: .55, high: .4, spin: 0, sway: .55 },
  { cells: [4, 5], colors: ['#8b4dff', '#ff3d8b', '#1fa8ff', '#16b84e'], rate: 9, life: 1.05, size: .52, up: 1.3, grav: 0, wide: .45, high: .7, spin: 0, sway: .8 },
  { cells: [6], colors: ['#ffffff'], rate: 30, life: .85, size: .74, up: 0, grav: 0, wide: 0, high: .62, spin: 0, sway: 0 },
  { cells: [7], colors: ['#ff3d5a', '#ffd21f', '#38b6ff', '#2fe04f', '#c77dff', '#ff8fd0'], rate: 36, life: .95, size: .32, up: 2.5, grav: 5.2, wide: .5, high: .5, spin: 9, sway: .3 },
  { cells: [8], colors: ['#ffe11f', '#6fdcff', '#ffffff'], rate: 20, life: .5, size: .82, up: 0, grav: 0, wide: .6, high: .6, spin: 0, sway: 0 },
];

// Figurinhas desenhadas uma vez, com contorno escuro para aparecer em qualquer chão. Cores claras: a tinta vem da partícula.
function atlas() {
  const c = document.createElement('canvas'), x = c.getContext('2d'), N = 64; c.width = N * 4; c.height = N * 4;
  const cell = (i, draw) => { x.save(); x.translate(i % 4 * N + N / 2, Math.floor(i / 4) * N + N / 2); x.lineJoin = x.lineCap = 'round'; x.fillStyle = '#ffffff'; x.strokeStyle = 'rgba(40,20,50,.55)'; x.lineWidth = 5; draw(); x.restore(); };
  const shape = pts => { x.beginPath(); pts.forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); x.stroke(); x.fill(); };
  cell(0, () => shape(Array.from({ length: 10 }, (_, i) => { const q = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 11.5 : 26; return [Math.cos(q) * r, Math.sin(q) * r]; })));
  cell(1, () => { x.beginPath(); x.moveTo(0, 23); x.bezierCurveTo(-38, -4, -20, -32, 0, -12); x.bezierCurveTo(20, -32, 38, -4, 0, 23); x.stroke(); x.fill(); x.fillStyle = 'rgba(255,255,255,.95)'; });
  cell(2, () => { x.strokeStyle = 'rgba(120,20,0,.28)'; const fire = k => { x.beginPath(); x.moveTo(0, -27 * k); x.bezierCurveTo(5 * k, -12 * k, 21 * k, -5 * k, 17 * k, 11 * k); x.bezierCurveTo(14 * k, 27 * k, -14 * k, 27 * k, -17 * k, 11 * k); x.bezierCurveTo(-20 * k, 0, -8 * k, -5 * k, 0, -27 * k); }; fire(1); x.stroke(); x.fillStyle = '#d9d9d9'; x.fill(); x.translate(0, 7); fire(.62); x.fillStyle = '#ffffff'; x.fill(); });
  cell(3, () => { x.beginPath(); x.arc(0, 0, 24, 0, 7); x.fillStyle = 'rgba(255,255,255,.3)'; x.fill(); x.lineWidth = 7; x.strokeStyle = 'rgba(50,90,150,.45)'; x.stroke(); x.lineWidth = 4; x.strokeStyle = '#ffffff'; x.stroke(); x.beginPath(); x.arc(0, 0, 15, 3.4, 4.6); x.lineWidth = 6; x.stroke(); });
  const note = (ox, oy) => { x.beginPath(); x.ellipse(ox, oy, 8.5, 6.5, -.35, 0, 7); x.stroke(); x.fill(); };
  const stem = pts => { for (const w of [10, 5]) { x.lineWidth = w; x.strokeStyle = w > 6 ? 'rgba(40,20,50,.55)' : '#ffffff'; x.beginPath(); pts.forEach(([a, b]) => x.lineTo(a, b)); x.stroke(); } x.lineWidth = 5; x.strokeStyle = 'rgba(40,20,50,.55)'; };
  cell(4, () => { note(-5, 17); stem([[2, 15], [2, -21], [15, -9]]); note(-5, 17); });
  cell(5, () => { note(-15, 17); note(13, 12); stem([[-8, 15], [-8, -17], [20, -22], [20, 10]]); note(-15, 17); note(13, 12); });
  cell(6, () => { ['#ff3d4d', '#ff9a1f', '#ffe11f', '#2fd455', '#2f9bff', '#a04dff'].forEach((k, i) => { const g = x.createLinearGradient(-30, 0, 30, 0); g.addColorStop(0, k + '00'); g.addColorStop(.3, k); g.addColorStop(.7, k); g.addColorStop(1, k + '00'); x.fillStyle = g; x.fillRect(-30, -27 + i * 9, 60, 9.4); }); });
  cell(7, () => { x.beginPath(); x.rect(-20, -13, 40, 26); x.fill(); });
  cell(8, () => { x.strokeStyle = 'rgba(30,20,70,.85)'; x.lineWidth = 6; shape([[6, -28], [-15, 4], [-2, 4], [-8, 28], [16, -6], [3, -6], [12, -28]]); });
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; return map;
}

export class Trails {
  constructor(scene, max = 320) {
    this.scene = scene; this.max = max; this.next = 0; this.live = 0;
    const quad = new T.BufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); quad.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    // A matriz de cada partícula leva outros dados: [tamanho, giro, figura, opacidade] [cor e achatamento] [-] [lugar]
    const mat = new T.MeshBasicMaterial({ map: atlas(), transparent: true, depthWrite: false, toneMapped: false });
    mat.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vTinta;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTinta = vec4(instanceMatrix[1].rgb, instanceMatrix[0].w); vMapUv = (vec2(mod(instanceMatrix[0].z + .5, 4.) - .5, 3. - floor((instanceMatrix[0].z + .5) / 4.)) + mix(vec2(.02), vec2(.98), uv)) * .25;')
        .replace('#include <project_vertex>', `vec4 mvPosition = viewMatrix * modelMatrix * vec4(instanceMatrix[3].xyz, 1.); float giroC = cos(instanceMatrix[0].y), giroS = sin(instanceMatrix[0].y); vec2 canto = position.xy * instanceMatrix[0].x * vec2(1., instanceMatrix[1].w);
          mvPosition.xy += vec2(canto.x * giroC - canto.y * giroS, canto.x * giroS + canto.y * giroC); gl_Position = projectionMatrix * mvPosition;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTinta;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor *= vTinta;');
    };
    mat.customProgramCacheKey = () => 'ip-rastro';
    this.mesh = new T.InstancedMesh(quad, mat, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.count = 0; this.mesh.visible = false; scene.add(this.mesh);
    const col = (n, Kind = Float32Array) => new Kind(max);
    this.kind = col(0, Uint8Array); this.cell = col(0, Uint8Array); this.x = col(); this.y = col(); this.z = col(); this.vx = col(); this.vy = col(); this.vz = col(); this.age = col(); this.life = col(); this.size = col(); this.rot = col(); this.vr = col(); this.seed = col(); this.r = col(); this.g = col(); this.b = col();
    this.inks = KIND.map(k => k && new Float32Array(k.colors.flatMap(c => { const q = new T.Color(c); return [q.r, q.g, q.b]; })));
  }
  // Chame a cada quadro para cada jogador que se mexe: (x, y, z) são os pés dele e speed é em metros por segundo.
  emit(kind, x, y, z, dt, speed) {
    const k = KIND[kind]; if (!k || !(speed > .7)) return;
    let n = k.rate * Math.min(1.5, .35 + speed / 6) * Math.min(dt, .1) * (calm?.matches ? 1 / 3 : 1); n = Math.floor(n + Math.random());
    for (; n > 0; n--) {
      const i = this.next; this.next = (i + 1) % this.max; const R = Math.random, ink = this.inks[kind], c = Math.floor(R() * k.colors.length) * 3;
      this.kind[i] = kind; this.cell[i] = k.cells[Math.floor(R() * k.cells.length)]; this.age[i] = 0; this.life[i] = k.life * (kind === 6 ? 1 : .75 + R() * .5); this.size[i] = k.size * (kind === 6 ? 1 : .75 + R() * .5);
      this.x[i] = x + (R() - .5) * k.wide; this.y[i] = y + k.high * (kind === 6 ? 1 : .6 + R() * .8); this.z[i] = z + (R() - .5) * k.wide; this.vx[i] = (R() - .5) * k.wide * 1.6; this.vy[i] = k.up * (.7 + R() * .6); this.vz[i] = (R() - .5) * k.wide * 1.6;
      this.rot[i] = kind === 1 || kind === 7 ? R() * 6.28 : kind === 8 ? (R() - .5) * 1.5 : (R() - .5) * .5; this.vr[i] = (R() - .5) * 2 * k.spin; this.seed[i] = R() * 6.28; this.r[i] = ink[c]; this.g[i] = ink[c + 1]; this.b[i] = ink[c + 2]; if (this.life[i] && this.live < this.max) this.live++;
    }
  }
  update(dt) {
    if (!this.live) { if (this.mesh.visible) { this.mesh.visible = false; this.mesh.count = 0; } return; }
    const m = this.mesh.instanceMatrix.array; let n = 0;
    for (let i = 0; i < this.max; i++) {
      if (!this.life[i]) continue;
      const f = (this.age[i] += dt) / this.life[i]; if (f >= 1) { this.life[i] = 0; continue; }
      const kind = this.kind[i], k = KIND[kind], t = this.age[i]; this.vy[i] -= k.grav * dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt; this.rot[i] += this.vr[i] * dt;
      const grow = Math.min(1, t / .09), out = Math.min(1, (1 - f) * 3.2); let size = this.size[i] * grow, alpha = out, flat = 1, rot = this.rot[i];
      if (kind === 1) size *= .35 + .65 * out; // estrela encolhe girando
      else if (kind === 2) { size *= 1 + .14 * Math.sin(t * 14 + this.seed[i]); rot = Math.sin(t * 4 + this.seed[i]) * .3; }
      else if (kind === 3) { size *= 1 - f * .7; flat = 1.2 + .2 * Math.sin(t * 30 + this.seed[i]); alpha = Math.min(1, (1 - f) * 2); }
      else if (kind === 4) { const pop = f > .9 ? 1 + (f - .9) * 5 : 1; size *= (.6 + f * .5) * pop; alpha = f > .9 ? (1 - f) * 10 : 1; flat = 1 + .07 * Math.sin(t * 9 + this.seed[i]); }
      else if (kind === 5) rot = Math.sin(t * 5 + this.seed[i]) * .35;
      else if (kind === 6) { alpha = Math.min(1, (1 - f) * 1.7) * .95; size *= 1 - f * .25; }
      else if (kind === 7) flat = Math.cos(t * 13 + this.seed[i]); // papel virando no ar
      else if (kind === 8) { alpha = Math.sin(t * 70 + this.seed[i]) > -.35 ? 1 : .5; size *= 1.1 - f * .5; }
      const o = n++ * 16; m[o] = size; m[o + 1] = rot; m[o + 2] = this.cell[i]; m[o + 3] = alpha; m[o + 4] = this.r[i]; m[o + 5] = this.g[i]; m[o + 6] = this.b[i]; m[o + 7] = flat;
      m[o + 12] = this.x[i] + Math.sin(t * 5 + this.seed[i]) * k.sway * .25; m[o + 13] = this.y[i]; m[o + 14] = this.z[i]; m[o + 15] = 1;
    }
    this.live = n; this.mesh.count = n; this.mesh.visible = n > 0; if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.life.fill(0); this.live = 0; this.mesh.count = 0; this.mesh.visible = false; }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.map.dispose(); this.mesh.material.dispose(); this.mesh.dispose?.(); }
}
