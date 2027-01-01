// Arena do modo Corrida: karts, itens, efeitos e câmera. O cenário vem de scenery.js e os modelos de karts.js.
import * as T from '../vendor/three.js';
import { COLORS, Part, G, MATS, meshOf } from './heroes.js';
import { actor, isCalm, label } from './stage.js';
import { TRACKS } from './track.js';
import { FLAG, START, WINDOW } from './kart.js';
import { kartModel } from './karts.js';
import { world } from './scenery.js';

const { cyl, cone, ring, box } = G, H = Math.PI / 2, TAU = Math.PI * 2;
const lim = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v)), angle = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - Math.exp(-k * dt);
const SPARKS = [null, { color: ['#1f9dff', '#8fe9ff', '#ffffff'] }, { color: ['#ff6a10', '#ffc21a', '#fff3b0'] }], FIRE = ['#ffd21f', '#ff7a1a', '#ff3d1f'], SMOKE = ['#ffffff', '#d5d9e6', '#aab0c4'];

// Formas dos efeitos, feitas uma vez só.
let shapes; const forms = () => shapes ??= (() => {
  const spark = c => { const p = new Part(); for (let i = 0; i < 9; i++) { const q = i / 9 * TAU, up = .25 + i % 3 * .45; p.add(cone(.075, .62 + i % 2 * .3, 5), c[i % 3 ? 0 : 1], [Math.cos(q) * .3, up * .42, Math.sin(q) * .3 - .1], { r: [Math.sin(q) * 1.1, 0, -Math.cos(q) * 1.1], glow: true }); } return p.ball(c[2], [0, .06, 0], .17, { glow: true }).build(); };
  const bolt = new Part(); let x = 0; for (let i = 0; i < 6; i++) { const n = (i % 2 ? -1 : 1) * .55, y = 9.4 - i * 1.55, L = Math.hypot(n - x, 1.55), r = Math.atan2(n - x, 1.55); for (const [w, c] of [[.2, '#ffe21f'], [.09, '#ffffff']]) bolt.add(new T.BoxGeometry(w, L + .25, w), c, [(x + n) / 2, y - .77, w < .1 ? .08 : 0], { r: [0, 0, r], glow: true }); x = n; }
  return {
    spark: [null, spark(SPARKS[1].color), spark(SPARKS[2].color)], bolt: bolt.build(),
    flame: (() => { const p = new Part(); for (const k of [-1, 1]) p.add(cone(.2, 1.15, 9), '#ff7a1a', [k * .32, 0, -.55], { r: [-H, 0, 0], glow: true }).add(cone(.12, .75, 8), '#fff06a', [k * .32, .02, -.38], { r: [-H, 0, 0], glow: true }); return p.build(); })(),
    rocket: new Part().add(cyl(.24, .24, 1, 14), '#ffffff', [0, 0, 0], { r: [H, 0, 0] }).add(cone(.24, .5, 14), '#ff2f45', [0, 0, .74], { r: [H, 0, 0] }).add(cyl(.25, .25, .16, 14), '#ff2f45', [0, 0, -.1], { r: [H, 0, 0] }).add(box(.95, .05, .36, .02), '#ff2f45', [0, 0, -.42]).add(box(.05, .95, .36, .02), '#ff2f45', [0, 0, -.42]).ball('#17131f', [.15, .13, .42], .06).ball('#17131f', [-.15, .13, .42], .06).add(cone(.2, .9, 9), '#ff9a1a', [0, 0, -.95], { r: [-H, 0, 0], glow: true }).add(cone(.1, .55, 8), '#fff3b0', [0, 0, -.78], { r: [-H, 0, 0], glow: true }).build(),
    // casca mais leve que a dos minigames, porque aqui são muitas
    peel: (() => { const p = new Part(), b = new T.SphereGeometry(1, 8, 5); p.add(b, '#ffd21f', [0, .24, 0], { s: [.2, .28, .2] }).add(cyl(.05, .07, .16, 6), '#6b3a1c', [0, .54, 0]); for (let i = 0; i < 4; i++) { const q = i * H + .4; p.add(b, i % 2 ? '#ffd21f' : '#ffc400', [Math.cos(q) * .38, .1, Math.sin(q) * .38], { r: [0, -q, -.25], s: [.4, .07, .16] }); } return p.build().solid; })(),
    turbo: new Part().add(new T.BoxGeometry(2.7, .05, 2.7), '#2b6bff', [0, .03, 0]).build().solid,
    arrows: (() => { const p = new Part(); for (const z of [-.8, 0, .8]) for (const k of [-1, 1]) p.add(new T.BoxGeometry(1, .05, .3), '#ffffff', [k * .37, .075, z], { r: [0, k * .7, 0], glow: true }); return p.build().glow; })(),
  };
})();
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; };
const texture = c => { const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; return m; };
const mystery = () => texture(canvas(128, 128, x => { const g = x.createLinearGradient(0, 0, 128, 128); g.addColorStop(0, '#ff5ad0'); g.addColorStop(1, '#8a4dff'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#ffd21f'; x.lineWidth = 16; x.strokeRect(8, 8, 112, 112); x.font = '400 92px "Lilita One", "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#1c1230'; x.strokeText('?', 64, 70); x.fillStyle = '#ffffff'; x.fillText('?', 64, 70); }));
const bubble = () => texture(canvas(160, 160, x => { const g = x.createRadialGradient(80, 80, 20, 80, 80, 76); g.addColorStop(0, 'rgba(130,240,255,.06)'); g.addColorStop(.72, 'rgba(95,225,255,.2)'); g.addColorStop(.93, 'rgba(120,240,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(80, 80, 78, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineCap = 'round'; x.lineWidth = 8; x.beginPath(); x.arc(80, 80, 58, 3.5, 4.5); x.stroke(); x.beginPath(); x.arc(80, 80, 58, 4.75, 4.9); x.stroke(); }));

export function race(st, c) {
  const info = TRACKS[c.round.track], set = st.set, mineId = c.me.id, calm = isCalm(), at = new T.Vector3(), from = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), chase = [from, at, 54], tags = new Map();
  let acts = null, W, L, F, boxes, arrows, peels, skids, wind, glow, map, ctx2, sketch, cam = null, skid = 0, peelKey = -1, gust = 0, mapAt = -1, beep = 0, count = 9, lastAt = -9, popAt = -9, place = 0, tagged = null, party = 0, zapped = -9;
  const rockets = new Map(), hide = new T.Matrix4().makeScale(0, 0, 0);
  const many = (geometry, material, n, kind) => { const m = new T.InstancedMesh(geometry, material, n); m.userData[kind] = true; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, hide); set.add(m); return m; };

  function racer(p, i, t) {
    const h = actor(p, mineId, .62), o = new T.Group(), rig = new T.Group(); h.kart = o; h.rig = rig; h.car = kartModel(p.kart ?? 0, COLORS[p.color ?? 0]); h.root.position.set(0, .42, -.28); h.ring.visible = false; rig.add(h.root, h.car); o.add(rig);
    h.mine = p.id === mineId; if (h.arrow) h.arrow.visible = false; if (h.mine) h.tag.visible = false; h.n = i; h.size = 1; h.yaw = h.whirl = h.hop = h.fire = h.turn = h.wake = 0; h.level = 0; h.ink = [0, 0];
    const q = t.spot(-4 - Math.floor(i / 2) * 3.4, i % 2 ? 1.7 : -1.7); o.position.set(q.x, 0, q.z); o.rotation.y = q.h; o.visible = !p.gone; set.add(o); return h;
  }
  // Efeitos de cada kart nascem só quando aparecem pela primeira vez.
  const part = (h, name, make) => h[name] ??= (() => { const m = make(); m.visible = false; h.rig.add(m); return m; })();
  const flame = h => part(h, 'flames', () => { const m = meshOf(F.flame); m.position.set(0, .55, -1.38); return m; });
  const flare = (h, n) => part(h, 'flare' + n, () => { const g = new T.Group(); for (const k of [-1, 1]) { const m = meshOf(F.spark[n]); m.position.set(k * .86, .12, -1.05); g.add(m); } return g; });
  const shield = h => part(h, 'bubble', () => { const s = new T.Sprite(new T.SpriteMaterial({ map: bubble(), transparent: true, depthWrite: false, toneMapped: false })); s.userData.own = true; s.position.y = 1.42; s.renderOrder = 4; return s; });
  const bolt = h => part(h, 'bolt', () => meshOf(F.bolt));

  function build(g) {
    const t = g.T; F = forms(); W = world(st, t, info); L = W.L; set.add(W.root);
    many(F.turbo, MATS.SOLID, g.pads.length, 'keep').name = 'pads'; const pads = set.children.at(-1); arrows = many(F.arrows, new T.MeshBasicMaterial({ toneMapped: false }), g.pads.length, 'own'); pads.receiveShadow = true;
    g.pads.forEach((q, i) => { M.makeRotationY(q.h).setPosition(q.x, .01, q.z); pads.setMatrixAt(i, M); arrows.setMatrixAt(i, M); });
    boxes = many(new T.BoxGeometry(1.25, 1.25, 1.25), new T.MeshStandardMaterial({ map: mystery(), roughness: .35 }), g.boxes.length, 'own'); boxes.castShadow = true;
    peels = many(F.peel, MATS.SOLID, 40, 'keep'); peels.count = 0;
    const plane = new T.PlaneGeometry(.3, .95); plane.rotateX(-H); skids = many(plane, new T.MeshBasicMaterial({ color: L.skid, transparent: true, opacity: L.glow ? .8 : .5, depthWrite: false, toneMapped: false }), 200, 'own');
    wind = many(new T.BoxGeometry(.035, .035, 1), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, depthWrite: false, toneMapped: false }), 26, 'own'); wind.visible = false; wind.at = Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, r = 1.9 + i % 5 * .75; return [Math.cos(a) * r, Math.sin(a) * r * .8 + .3, i * 1.15, .8 + i % 4 * .5]; });
    acts = c.players.map((p, i) => racer(p, i, t));
    if (L.glow) { // à noite, cada kart tem uma luz da sua cor no chão
      const e = new T.CircleGeometry(2.1, 20), k = new Float32Array(e.attributes.position.count * 3); k[0] = k[1] = k[2] = 1; e.setAttribute('color', new T.BufferAttribute(k, 3)); e.rotateX(-H);
      glow = many(e, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), acts.length, 'own'); acts.forEach((h, i) => glow.setColorAt(i, new T.Color(COLORS[h.p.color ?? 0])));
    }
    // mapinha: o traçado é desenhado uma vez e reaproveitado
    map = c.map; if (!map) return; ctx2 = map.getContext('2d'); const xs = t.list.map(p => p.x), zs = t.list.map(p => p.z), a = Math.min(...xs), b = Math.max(...xs), d = Math.min(...zs), e = Math.max(...zs), k = 112 / Math.max(b - a, e - d);
    map.pt = (x, z) => [70 - (x - (a + b) / 2) * k, 70 - (z - (d + e) / 2) * k];
    sketch = canvas(140, 140, x => { x.lineJoin = 'round'; for (const [w, color] of [[13, '#1c1230'], [8, '#ffffff']]) { x.beginPath(); t.list.forEach((p, i) => { if (i % 3 === 0) x.lineTo(...map.pt(p.x, p.z)); }); x.closePath(); x.lineWidth = w; x.strokeStyle = color; x.stroke(); } const s = t.list[0], [u, v] = map.pt(s.x, s.z); x.fillStyle = '#ff3d8b'; x.fillRect(u - 6, v - 2, 12, 4); });
  }
  const dot = (x, z, color, r) => { const [u, v] = map.pt(x, z); ctx2.beginPath(); ctx2.arc(u, v, r, 0, 7); ctx2.fillStyle = color; ctx2.fill(); ctx2.lineWidth = 3; ctx2.strokeStyle = '#1c1230'; ctx2.stroke(); };
  function drawMap() { ctx2.clearRect(0, 0, 140, 140); ctx2.drawImage(sketch, 0, 0); for (const h of acts) if (!h.mine && h.kart.visible) dot(h.kart.position.x, h.kart.position.z, COLORS[h.p.color ?? 0], 6); for (const h of acts) if (h.mine) dot(h.kart.position.x, h.kart.position.z, COLORS[h.p.color ?? 0], 8.5); }
  const mark = (x, z, a) => { M.makeRotationY(a).setPosition(x, .037 + skid % 5 * .001, z); skids.setMatrixAt(skid, M); skid = (skid + 1) % 200; skids.instanceMatrix.needsUpdate = true; };

  function things(g, dt) {
    g.boxes.forEach((q, i) => { const age = g.t - q.back, k = age < 0 ? 0 : Math.min(1, age * 4) * (age < .25 ? 1.15 : 1); E.set(.35 * Math.sin(st.t * 1.3 + i), st.t * 1.5 + i, .2); M.compose(P.set(q.x, 1.15 + Math.sin(st.t * 3 + i) * .14, q.z), Q.setFromEuler(E), S.setScalar(k)); boxes.setMatrixAt(i, M); }); boxes.instanceMatrix.needsUpdate = true;
    arrows.material.color.setRGB(.25 + .2 * Math.sin(st.t * 9), .92 + .08 * Math.sin(st.t * 9), 1);
    const key = g.traps.length ? g.traps.length * 1e4 + g.traps.at(-1).k : 0;
    if (key !== peelKey) { peelKey = key; for (let i = 0; i < 40; i++) { const q = g.traps[i]; if (q) M.makeRotationY(q.k * 1.7).scale(S.setScalar(1.5)).setPosition(q.x, .02, q.z); peels.setMatrixAt(i, q ? M : hide); } peels.count = Math.min(40, g.traps.length); peels.instanceMatrix.needsUpdate = true; }
    for (const q of g.rockets) { let m = rockets.get(q); if (!m) { m = meshOf(F.rocket); m.scale.setScalar(1.35); set.add(m); rockets.set(q, m); } m.position.set(q.x, .85 + Math.sin(q.t * 9) * .08, q.z); m.rotation.set(0, q.h, q.t * 7); m.smoke = (m.smoke ?? 0) + dt; if (m.smoke > .05) { m.smoke = 0; st.burst(q.x - Math.sin(q.h) * 1.3, .9, q.z - Math.cos(q.h) * 1.3, SMOKE, 2, 1); } }
    if (rockets.size) for (const [q, m] of rockets) if (!g.rockets.includes(q)) { st.burst(m.position.x, 1, m.position.z, FIRE, 26, 6); set.remove(m); rockets.delete(q); }
    if (g.zapAt !== zapped) { zapped = g.zapAt; if (g.t - zapped < .3) W.flash(); }
  }

  function karts(g, dt) {
    for (const h of acts) {
      const o = h.kart, rig = h.rig; let state = 0, flags = 0, turn = 0, v = 15, done = false;
      if (h.mine) { o.position.set(g.p.x, 0, g.p.z); o.rotation.y = g.p.h; state = g.spin ? 2 : g.boost ? 1 : 0; flags = (g.shield ? FLAG.shield : 0) + (g.drift ? g.spark + 1 : 0) * FLAG.drift + (g.tiny ? FLAG.tiny : 0) + (g.cough ? FLAG.cough : 0); turn = g.dx; v = g.p.v; done = g.finish != null; }
      else {
        const d = c.peers[h.p.id], m = g.seen?.get(h.p.color); let gone = h.p.gone; for (const p of c.players) if (p.id === h.p.id) gone = p.gone; o.visible = !gone && !(g.finish != null && Math.hypot(o.position.x - from.x, o.position.z - from.z) < cam.far * .9); // na festa da chegada ninguém tapa a câmera
        if (gone) { glow?.setMatrixAt(h.n, hide); continue; }
        if (m) { o.position.set(m.x, 0, m.z); o.rotation.y = m.h; turn = lim(-m.w / 1.3); v = Math.hypot(m.vx, m.vz); }
        else if (d) { const k = ease(10, dt); o.position.x += (d[0] / 100 - o.position.x) * k; o.position.z += (d[1] / 100 - o.position.z) * k; o.rotation.y += angle(d[2] / 100 - o.rotation.y) * k; }
        if (d) { state = d[4]; flags = d[5] ?? 0; done = d[3] / 1000 >= g.laps; if (done && !h.won) { h.won = true; st.burst(o.position.x, 2, o.position.z, COLORS, 30, 6); } }
      }
      const x = o.position.x, z = o.position.z, a = o.rotation.y, sin = Math.sin(a), cos = Math.cos(a), drift = flags >> 1 & 3, tiny = flags & FLAG.tiny || state === 3, dist = h.mine ? 0 : Math.hypot(x - g.p.x, z - g.p.z), near = dist < 55;
      h.legL.visible = h.legR.visible = dist < 9; h.armL.visible = h.armR.visible = dist < 32; h.tag.visible = !h.mine && dist < 60; // de longe não dá para ver
      h.turn += (turn - h.turn) * ease(10, dt);
      // corpo do kart: derrapa de lado, inclina, pula ao começar a derrapar e encolhe com o raio
      if (drift && !h.sliding) { h.hop = .26; h.side = Math.sign(h.turn) || 1; } h.sliding = drift > 0; h.hop = Math.max(0, h.hop - dt);
      h.yaw += ((drift ? -h.side * .42 : -h.turn * .07) - h.yaw) * ease(drift ? 9 : 7, dt); h.whirl = state === 2 ? h.whirl + dt * 14 : 0; h.size += ((tiny ? .5 : 1) - h.size) * ease(9, dt); h.lift = (h.lift ?? 0) + ((state === 1 ? .09 : 0) - (h.lift ?? 0)) * ease(8, dt);
      rig.rotation.set(-h.lift, h.yaw + h.whirl, h.turn * .07); rig.position.set(flags & FLAG.cough ? Math.sin(st.t * 60) * .05 : 0, Math.sin(h.hop / .26 * Math.PI) * .38 + (state === 2 ? .12 : Math.abs(Math.sin(st.t * 24 + h.n)) * .03 * Math.min(1, v / 8)), 0); rig.scale.setScalar(h.size);
      // turbo
      const hot = state === 1; if (hot || h.flames) { const m = flame(h); m.visible = hot; if (hot) m.scale.set(1, 1, .75 + Math.random() * .55); }
      if (hot && near && (h.fire += dt) > .05) { h.fire = 0; st.burst(x - sin * 1.9, .5, z - cos * 1.9, FIRE, 2, 1.5); }
      // faíscas da derrapagem: azul, depois laranja
      for (const n of [1, 2]) { const on = drift === n + 1; if (on || h['flare' + n]) { const m = flare(h, n); m.visible = on; if (on) for (const q of m.children) { q.rotation.y = Math.random() * 6; q.scale.setScalar(.75 + Math.random() * .5 + (n - 1) * .25); } } }
      if (drift > 1 && drift !== h.level && near) { const k = SPARKS[drift - 1].color; for (const s of [-1, 1]) st.burst(x - sin * 1.1 + cos * s * .9, .3, z - cos * 1.1 - sin * s * .9, k, 9, 3.4); } h.level = drift;
      if (drift && near) {
        const A = a + h.yaw, sa = Math.sin(A), ca = Math.cos(A);
        for (const s of [0, 1]) { const q = s ? 1 : -1, X = x - sa * .85 + ca * q * .78, Z = z - ca * .85 - sa * q * .78, l = h.ink[s]; if (!l || Math.hypot(X - l[0], Z - l[1]) > .8) { if (l && Math.hypot(X - l[0], Z - l[1]) < 3) mark((X + l[0]) / 2, (Z + l[1]) / 2, Math.atan2(X - l[0], Z - l[1])); h.ink[s] = [X, Z]; } }
        if ((h.wake += dt) > .06) { h.wake = 0; const q = -h.side; st.burst(x - sin * 1.2 - cos * q * .7, .2, z - cos * 1.2 + sin * q * .7, drift > 1 ? SPARKS[drift - 1].color : L.dust, drift > 1 ? 3 : 2, 1.9); }
      } else h.ink[0] = h.ink[1] = 0;
      if (h.mine && g.off && g.p.v > 6 && (h.wake += dt) > .05) { h.wake = 0; st.burst(x - sin, .2, z - cos, L.dust, 2, 2); }
      if (flags & FLAG.cough && (h.wake += dt) > .07) { h.wake = 0; st.burst(x - sin * 1.5, .6, z - cos * 1.5, ['#4a4458', '#6a6478'], 3, 1.6); }
      // escudo e raio
      const safe = flags & FLAG.shield; if (safe || h.bubble) { const m = shield(h); if (!safe && m.visible) st.burst(x, 1.2, z, ['#8ff3ff', '#ffffff', '#5fd8ff'], 20, 5); m.visible = !!safe; const k = 3.1 + Math.sin(st.t * 7) * .08; m.scale.set(k, k, 1); }
      if (tiny && !h.small) { h.zap = .38; if (near) st.burst(x, .6, z, ['#ffe21f', '#ffffff'], 14, 4); } h.small = tiny; if (h.zap > 0 || h.bolt) { h.zap = Math.max(0, (h.zap ?? 0) - dt); const m = bolt(h); m.visible = h.zap > 0; m.scale.setScalar(1 / Math.max(.5, h.size)); m.rotation.y = -h.yaw - a + (cam?.h ?? 0); }
      if (near) { h.pose(dt, done ? 'win' : 'drive', { k: h.turn }); h.stars.visible = state === 2; if (state === 2) { h.stars.position.set(0, 2.75, 0); h.stars.rotation.y = st.t * 6; } }
      if (glow) { M.makeScale(h.size, 1, h.size).setPosition(x, .045 + h.n * .001, z); glow.setMatrixAt(h.n, M); }
    }
    if (glow) glow.instanceMatrix.needsUpdate = true;
  }

  // Texto grande do topo: contagem, lugar, última volta e avisos.
  function texts(g, dt) {
    const t = g.t, lap = Math.min(g.laps, Math.max(1, Math.floor(g.prog) + 1)), end = g.limit - t, hunted = !g.done && g.hunted;
    if (t < START) { const left = Math.max(1, Math.ceil(START - t)), now = START - t <= WINDOW; if (left !== count) { count = left; c.sfx.count(left); } W.lights(4 - left, false); c.hud(String(left), now ? 'Agora!' : left > 1 ? info.name : 'Espere...', now ? '#2fe04f' : '#ffd21f'); c.item?.(t > 1 ? 'largada' : null); return; }
    c.sfx.engine(g.done ? null : Math.min(1, g.p.v / g.max / 1.42)); W.lights(0, true); if (count) { count = 0; c.sfx.start(); } c.item?.(g.done ? null : g.item);
    if (g.place !== place) { if (place && t > START + 1.2) { popAt = st.t; const up = g.place < place, key = (up ? '▲ ' : '▼ ') + g.place + 'º'; if (tagged) tagged.visible = false; if (!tags.has(key)) { const s = label(key, up ? '#4dff7a' : '#ff8a8a', .95); set.add(s); tags.set(key, s); } tagged = tags.get(key); tagged.visible = true; } place = g.place; }
    if (tagged) { const k = st.t - popAt; tagged.visible = k < 1 && k >= 0; tagged.position.set(g.p.x, 2.6 + Math.min(1, k * 2.5) * .7, g.p.z); tagged.material.opacity = Math.min(1, (1 - k) * 3); }
    if (lastAt < 0 && lap === g.laps && g.laps > 1 && g.prog >= g.laps - 1 && !g.done) { lastAt = t; c.sfx.lastLap(); }
    if (hunted && (beep -= dt) < 0) { beep = .22; c.sfx?.tick?.(); }
    const pop = st.t - popAt < .55, color = place === 1 ? '#ffd21f' : '#ffffff';
    if (g.finish != null) c.hud(`${place}º`, place === 1 ? 'Você venceu!' : 'Você chegou!', color);
    else if (t < START + .9) c.hud('JÁ!', g.launch === 'boa' ? 'Largada turbo!' : g.launch === 'cedo' ? 'Cedo demais...' : info.name, '#2fe04f');
    else if (t - lastAt < 1.5) c.hud('ÚLTIMA VOLTA!', `${place}º lugar`, '#ffd21f', true);
    else if (g.wrong && !g.done) c.hud('CONTRAMÃO!', 'Vire o kart', '#ff6a6a', true);
    else c.hud(`${place}º`, hunted ? 'Foguete vindo!' : end < 21 ? `Acaba em ${Math.max(0, Math.ceil(end))} s` : `Volta ${lap} de ${g.laps}`, hunted ? '#ff6a6a' : color, pop);
    if (g.finish != null && party < 7 && t > START + g.finish + party * .32) { party++; st.burst(g.p.x + (Math.random() - .5) * 4, 2.4, g.p.z + (Math.random() - .5) * 4, COLORS, 22, 7); }
  }

  // Câmera: atrás do kart, abre o ângulo com a velocidade; na chegada, dá a volta nele.
  function view(g, dt) {
    const p = g.p, tall = st.canvas.clientHeight > st.canvas.clientWidth, won = g.finish != null, pace = lim(p.v / g.max, 0, 1.5), rush = lim((pace - 1) * 2.6, 0, 1), aim = won ? p.h + (calm ? 2.6 : Math.PI * .8 + st.t * .5) : p.h, intro = calm || g.t > 1.2 || st.t > 1.7 ? 0 : (1 - st.t / 1.7) ** 2; // na apresentação, a câmera começa de frente e dá a volta
    cam ??= { h: p.h, far: 0, fov: 0, y: 0, k: 0 }; cam.h += angle(aim - cam.h) * ease(won ? 2 : g.drift ? 3.4 : 5.2, dt);
    const far = (tall ? 9.3 : 6.5) + (won ? -1.6 : pace * .6 + rush * 1.5), fov = (tall ? 58 : 52) + (won ? -8 : (pace - .8) * 7 + (calm ? 0 : rush * 11)), up = tall ? 5.3 : 4; cam.far += (far - cam.far) * (cam.far ? ease(5, dt) : 1); cam.fov += (fov - cam.fov) * (cam.fov ? ease(5, dt) : 1);
    const q = cam.h + intro * 2.9, d = cam.far + Math.sin(intro * Math.PI) * 2; from.set(p.x - Math.sin(q) * d, won ? 2.9 : up - intro * 1.4, p.z - Math.cos(q) * d); if (intro) at.set(p.x + Math.sin(q) * 5 * (1 - intro), .9 + intro * .5, p.z + Math.cos(q) * 5 * (1 - intro)); else if (won) at.set(p.x, 1.1, p.z); else at.set(p.x + Math.sin(cam.h) * 5, .9, p.z + Math.cos(cam.h) * 5);
    if (g.knock && !calm) { const k = g.knock * .16; from.x += Math.sin(st.t * 71) * k; from.y += Math.cos(st.t * 83) * k; }
    chase[2] = Math.round(cam.fov * 20) / 20; st.chase = chase;
    // riscos de vento no turbo
    gust += ((g.boost && !g.done && !calm ? 1 : 0) - gust) * ease(7, dt); wind.visible = gust > .04;
    if (wind.visible) { wind.position.copy(from); wind.lookAt(at); wind.at.forEach((q, i) => { q[2] -= dt * (34 + i % 5 * 5); if (q[2] < 1) q[2] += 29; M.makeScale(gust, gust, q[3] * gust * 2.4).setPosition(q[0], q[1], q[2]); wind.setMatrixAt(i, M); }); wind.instanceMatrix.needsUpdate = true; }
  }

  return { race: true, update(g, dt) {
    if (!acts) build(g);
    things(g, dt); karts(g, dt); texts(g, dt); view(g, dt); W.tick(dt, st.t, from);
    if (map && (st.t - mapAt > .08 || st.t < mapAt)) { mapAt = st.t; drawMap(); }
  } };
}
