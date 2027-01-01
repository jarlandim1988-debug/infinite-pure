// Palco 3D único do jogo: um só desenho por vez, que muda de lugar na página.
import * as T from '../vendor/three.js';
import { Hero, COLORS } from './heroes.js';
import { prop } from './props.js';
import { Trails } from './trails.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const isCalm = () => calm.matches;

function lights(scene, renderer, size) {
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4; pm.dispose();
  scene.add(new T.HemisphereLight('#ffffff', '#8f7fb8', 0.95));
  const sun = new T.DirectionalLight('#fff4dd', 2.3); sun.position.set(-6, 14, 9);
  if (size) { sun.castShadow = true; sun.shadow.mapSize.set(size, size); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 42 }); sun.shadow.normalBias = 0.04; sun.shadow.bias = -0.0004; }
  scene.add(sun, sun.target); return sun;
}
function make(canvas, opts) { const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, ...opts }); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.05; return r; }

export class Stage {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.setAttribute('aria-hidden', 'true');
    this.r = make(this.canvas, { powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(34, 1, 0.5, 320); this.ray = new T.Raycaster();
    this.sun = lights(this.scene, this.r, 1024); this.sky = this.scene.children.find(o => o.isHemisphereLight); this.dpr = Math.min(1.75, devicePixelRatio || 1); this.slow = 0; this.level = 0;
    this.set = new T.Group(); this.scene.add(this.set); this.view = { at: [0, 0, 0], dir: [0, 1, 1], w: 8, h: 6 };
    const n = 180; this.bits = Array.from({ length: n }, () => ({ life: 0, p: new T.Vector3(), v: new T.Vector3(), s: 1, r: 0 })); this.next = 0;
    this.dust = new T.InstancedMesh(new T.IcosahedronGeometry(0.13, 0), new T.MeshBasicMaterial({ toneMapped: false }), n); this.dust.frustumCulled = false; this.scene.add(this.dust); this.trails = new Trails(this.scene);
    for (let i = 0; i < n; i++) { this.dust.setColorAt(i, new T.Color('#fff')); this.dust.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0)); }
    this.shake = 0; this.t = 0; this.sway = false; this.mode = 'auto'; this.under = 0; // faixa de baixo reservada para os botões do celular
  }
  // auto: ajusta sozinho; alta: tudo ligado; leve: sem sombras e menos nítido
  quality(mode) {
    if (mode === this.mode) return; this.mode = mode; this.level = mode === 'leve' ? 3 : 0; this.slow = 0; const top = devicePixelRatio || 1;
    this.dpr = mode === 'leve' ? Math.min(0.85, top) : Math.min(mode === 'alta' ? 2 : 1.75, top); this.sun.castShadow = mode !== 'leve'; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
  }
  mount(el) { if (this.canvas.parentNode !== el) el.append(this.canvas); this.size = ''; }
  clear() {
    // Solta só o que foi criado para esta cena; personagens e objetos ficam guardados para reuso.
    // own: geometria e material da cena; geo: só a geometria, porque o material é de todos.
    this.set.traverse(o => { if (o.userData.own || o.userData.geo) o.geometry?.dispose(); if (o.userData.own) { if (!o.material?.map?.userData?.keep) o.material?.map?.dispose(); o.material?.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    this.set.clear(); this.trails.clear(); this.light(); this.shake = 0; this.t = 0; this.cheer = 0; this.swoop = 0; this.focus = null; this.sway = false; this.chase = null; for (const b of this.bits) b.life = 0;
  }
  // Luz do lugar: a noite e o vulcão mudam, e clear() volta ao normal.
  light({ sun = 2.3, tint = '#fff4dd', sky = 0.95, high = '#ffffff', low = '#8f7fb8', room = 0.4 } = {}) { this.sun.intensity = sun; this.sun.color.set(tint); this.sky.intensity = sky; this.sky.color.set(high); this.sky.groundColor.set(low); this.scene.environmentIntensity = room; }
  look(at, dir, w, h) { this.view = { at, dir, w, h }; }
  place() {
    const p = this.canvas.parentNode, w = p.clientWidth, h = p.clientHeight - (p.id === 'stage' ? this.under : 0); if (!w || h <= 0) return false;
    const key = w + 'x' + h + '@' + this.dpr, fov = this.chase ? this.chase[2] ?? 54 : 34, fresh = key !== this.size;
    if (fresh) { this.size = key; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; }
    if (fresh || fov !== this.cam.fov) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); } // a corrida mexe no ângulo a cada quadro
    if (this.chase) { const [from, to] = this.chase; this.cam.up.set(0, 1, 0); this.cam.position.copy(from); this.cam.lookAt(to); this.sun.position.set(to.x - 6, 14, to.z + 9); this.sun.target.position.copy(to); this.cam.updateMatrixWorld(); return true; }
    this.sun.position.set(-6, 14, 9); this.sun.target.position.set(0, 0, 0);
    const v = this.view, wide = this.sway && !isCalm() ? 1.28 : 1, tan = Math.tan(this.cam.fov * Math.PI / 360), dist = Math.max(v.h / 2 / tan, v.w * wide / 2 / (tan * this.cam.aspect)) + 1.5;
    const d = new T.Vector3(...v.dir).normalize(); if (this.sway) d.applyAxisAngle(new T.Vector3(0, 1, 0), Math.sin(this.t * 0.9) * (isCalm() ? 0.08 : 0.7));
    this.cam.up.set(this.sway && !isCalm() ? Math.sin(this.t * 1.4) * 0.16 : 0, 1, 0);
    const q = new T.Vector3(...v.at); let far = dist; const calmly = isCalm();
    if (this.swoop > 0 && !calmly) { const k = this.swoop * this.swoop; far *= 1 + k * .9; d.applyAxisAngle(new T.Vector3(0, 1, 0), k * .9); d.y += k * .5; d.normalize(); }
    if (this.focus) { const k = this.near = Math.min(1, (this.near ?? 0) + .035), e = k * k * (3 - 2 * k) * (calmly ? .3 : 1); q.lerp(this.focus, e * .85); far *= 1 - e * .48; } else this.near = 0;
    this.cam.position.copy(q).addScaledVector(d, far); this.cam.lookAt(q);
    if (this.shake > 0 && !isCalm()) { this.cam.position.x += Math.sin(this.t * 80) * this.shake * 0.25; this.cam.position.y += Math.cos(this.t * 67) * this.shake * 0.25; }
    this.cam.updateMatrixWorld(); return true;
  }
  burst(x, y, z, colors, n = 14, power = 4) {
    if (isCalm()) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) { const k = this.next = (this.next + 1) % this.bits.length, b = this.bits[k], a = Math.random() * 6.28; b.p.set(x, y, z); b.v.set(Math.cos(a) * power * Math.random(), power * (0.5 + Math.random() * 0.8), Math.sin(a) * power * Math.random()); b.life = b.max = 0.5 + Math.random() * 0.4; b.s = 0.6 + Math.random() * 1.1; this.dust.setColorAt(k, new T.Color(colors[i % colors.length])); }
    this.dust.instanceColor.needsUpdate = true;
  }
  render(dt, tune = true) {
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 1.8); this.swoop = Math.max(0, (this.swoop ?? 0) - dt / 1.5);
    const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), ax = new T.Vector3(0.6, 0.8, 0);
    this.bits.forEach((b, i) => { if (b.life <= 0 && !b.on) return; b.life -= dt; b.on = b.life > 0; b.v.y -= 11 * dt; b.p.addScaledVector(b.v, dt); s.setScalar(b.on ? b.s * b.life / b.max : 0); this.dust.setMatrixAt(i, m.compose(b.p, q.setFromAxisAngle(ax, b.life * 9), s)); });
    this.dust.instanceMatrix.needsUpdate = true; this.trails.update(dt);
    if (this.place()) this.r.render(this.scene, this.cam);
    // Aparelho lento: baixa a nitidez e, por fim, tira as sombras.
    if (this.mode !== 'auto' || (!tune && dt < 0.06)) return;
    this.slow = dt > 0.03 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 1.5 && this.level < 3) { this.slow = 0; this.level++; this.dpr = Math.min(this.dpr, [1.75, 1.2, 1, 0.75][this.level]); if (this.level === 2) this.sun.shadow.mapSize.set(512, 512), this.sun.shadow.map?.dispose(), this.sun.shadow.map = null; if (this.level === 3) this.sun.castShadow = false; }
  }
  aim(px, py) { const p = this.canvas.parentNode, h = p.clientHeight - (p.id === 'stage' ? this.under : 0); this.ray.setFromCamera(new T.Vector2(px / p.clientWidth * 2 - 1, 1 - py / h * 2), this.cam); return this.ray.ray; }
  ground(px, py, y = 0) { return this.aim(px, py).intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), new T.Vector3()); }
  hit(px, py, list) { this.aim(px, py); return this.ray.intersectObjects(list, false)[0]?.object ?? null; }
}

// Balão com emoji, para as reações
export function bubble(e) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.strokeStyle = '#1c1230'; x.lineWidth = 8; x.beginPath(); x.arc(64, 56, 46, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.moveTo(50, 98); x.lineTo(64, 122); x.lineTo(78, 98); x.fill(); x.stroke(); x.fillRect(50, 88, 28, 12); x.font = '54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1c1230'; x.fillText(e, 64, 60); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, toneMapped: false })); s.userData.own = true; s.renderOrder = 12; return s; }
export function label(text, color = '#ffffff', size = 0.42) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = '700 52px "Lilita One", "Arial Black", sans-serif';
  x.font = font; c.width = Math.ceil(x.measureText(text).width) + 36; c.height = 76; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = 14; x.strokeStyle = '#1c1230'; x.strokeText(text, c.width / 2, 40); x.fillStyle = color; x.fillText(text, c.width / 2, 40);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, toneMapped: false })); s.scale.set(size * c.width / c.height, size, 1); s.renderOrder = 9; s.userData.own = true; return s;
}
// Personagem de um jogador, com nome, anel na cor dele e seta se for você.
export function actor(p, me, scale = 1) {
  const h = new Hero(p.avatar, p.skin, { dance: p.dance }), color = COLORS[p.color ?? 0], g = h.root; g.scale.setScalar(scale);
  const r = new T.Mesh(new T.RingGeometry(0.62, 0.8, 32), new T.MeshBasicMaterial({ color, toneMapped: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.03; r.userData.own = true; g.add(r); h.ring = r;
  const mine = p.id === me; h.tag = label(mine ? 'VOCÊ' : p.name, color, 0.5); h.tag.position.y = Math.max(3.05, h.high + .3); g.add(h.tag);
  if (mine) { h.arrow = prop('seta'); h.arrow.position.y = h.tag.position.y + .65; g.add(h.arrow); }
  if (p.gone) g.visible = false;
  h.p = p; (cast.get(h.root) ?? cast.set(h.root, h)); return h;
}
const cast = new WeakMap();
export const heroesIn = group => { const list = []; group.traverse(o => { const h = cast.get(o); if (h) list.push(h); }); return list; };

// Retratos para listas e botões, guardados depois do primeiro desenho.
let shot; const saved = new Map();
export function portrait(kind, skin = 0, ko = false) {
  const key = `${kind}:${skin}:${ko}`, out = document.createElement('canvas'); out.width = out.height = 176; out.setAttribute('aria-hidden', 'true');
  if (!saved.has(key)) {
    try {
      if (!shot) { const cv = document.createElement('canvas'), r = make(cv, { preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(176, 176, false); const scene = new T.Scene(); lights(scene, r, 0); shot = { cv, r, scene, cam: new T.PerspectiveCamera(26, 1, 0.1, 40) }; }
      const h = new Hero(kind, skin); h.phase = h.t = 0; for (let i = 0; i < 20; i++) h.pose(0.05, 'idle'); h.look(ko ? 2 : 0); h.root.rotation.set(0, ko ? -0.5 : 0.3, ko ? 0.5 : 0);
      // chapéu alto: a câmera se afasta para caber inteiro
      shot.scene.add(h.root); const far = Math.max(1, (h.high - .55) / 2.4); shot.cam.position.set(0, .52 + 1.78 * far, 5.6 * far); shot.cam.lookAt(0, .52 + 1.26 * far, 0); shot.r.render(shot.scene, shot.cam); shot.scene.remove(h.root);
      const c = document.createElement('canvas'); c.width = c.height = 176; const x = c.getContext('2d'); if (ko) x.filter = 'saturate(.35) brightness(.8)'; x.drawImage(shot.cv, 0, 0); saved.set(key, c);
    } catch { saved.set(key, out); }
  }
  out.getContext('2d').drawImage(saved.get(key), 0, 0); return out;
}
