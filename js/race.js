// Arena do modo Corrida: pista 3D, karts e câmera atrás do jogador.
import * as T from '../vendor/three.js';
import { COLORS } from './heroes.js';
import { prop } from './props.js';
import { actor, isCalm } from './stage.js';
import { TRACKS, HALF, WALL } from './track.js';

const LOOK = {
  praia: { land: '#ffe19a', far: '#38c3e8', road: '#6f7690', edge: ['#ff4b5c', '#ffffff'], trees: ['palmeira', 'palmeira', 'arvore', 'presente'] },
  gelo: { land: '#f3fbff', far: '#a9dcf5', road: '#9ed3ee', edge: ['#3f8cff', '#ffffff'], trees: ['pinheiro', 'pinheiro', 'pinheiro', 'presente'] },
  vulcao: { land: '#6b5068', far: '#ff6a1f', road: '#3d3548', edge: ['#ffb01f', '#2a2130'], trees: ['rocha', 'rocha', 'rocha', 'cactinho'] },
};
const own = m => { m.userData.own = true; return m; };
function ribbon(t, a, b, y, color) {
  const v = [], n = [], idx = [], col = [], N = t.n;
  for (let i = 0; i <= N; i++) { const p = t.list[i % N], c = new T.Color(typeof color === 'function' ? color(i) : color); for (const s of [a, b]) { v.push(p.x - p.fz * s, y, p.z + p.fx * s); n.push(0, 1, 0); col.push(c.r, c.g, c.b); } if (i < N) { const k = i * 2; idx.push(...(b < a ? [k, k + 2, k + 1, k + 1, k + 2, k + 3] : [k, k + 1, k + 2, k + 1, k + 3, k + 2])); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = own(new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: T.DoubleSide }))); m.receiveShadow = true; return m;
}
function wall(t, side, colors) {
  const v = [], col = [], idx = [], N = t.n; let k = 0;
  for (let i = 0; i < N; i++) { const p = t.list[i], q = t.list[(i + 1) % N], c = new T.Color(colors[Math.floor(i / 4) % 2]), P = [p.x - p.fz * side, p.z + p.fx * side], Q = [q.x - q.fz * side, q.z + q.fx * side]; v.push(P[0], 0, P[1], P[0], .75, P[1], Q[0], 0, Q[1], Q[0], .75, Q[1]); for (let j = 0; j < 4; j++) col.push(c.r, c.g, c.b); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); k += 4; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return own(new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: T.DoubleSide })));
}
const flat = (geo, color, y) => { const m = own(new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: .95 }))); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m; };

function kart(p, me) {
  const h = actor(p, me, .62), g = new T.Group(), k = prop('kart'); g.add(h.root); h.root.position.set(0, .42, -.28); h.ring.visible = false; h.kart = g;
  const body = new T.Color(COLORS[p.color ?? 0]); k.traverse(m => { if (m.isMesh) { m.geometry = m.geometry.clone(); m.material = m.material.clone(); own(m); const a = m.geometry.attributes.color; for (let i = 0; i < a.count; i++) if (a.getX(i) > .9 && a.getY(i) > .9 && a.getZ(i) > .9) a.setXYZ(i, body.r, body.g, body.b); } });
  g.add(k); h.car = k; if (p.gone) g.visible = false; return h;
}

export function race(st, c) {
  const info = TRACKS[c.round.track], L = LOOK[info.theme], set = st.set; let acts = null, boxes, map, ctx2, cam = null, fire = 0; const traps = new Map(), at = new T.Vector3();
  const build = g => {
    const t = g.T, mid = t.list.reduce((s, p) => [s[0] + p.x / t.n, s[1] + p.z / t.n], [0, 0]);
    const sea = flat(new T.CircleGeometry(230, 48), L.far, -.6), land = flat(new T.CircleGeometry(92, 48), L.land, -.06); sea.position.x = land.position.x = mid[0]; sea.position.z = land.position.z = mid[1]; set.add(sea, land);
    set.add(ribbon(t, -HALF - WALL, HALF + WALL, -.02, info.theme === 'gelo' ? '#dff3fc' : info.theme === 'vulcao' ? '#7d5f74' : '#f5cd78'), ribbon(t, -HALF, HALF, .01, L.road));
    for (const s of [-1, 1]) set.add(ribbon(t, s * HALF, s * (HALF - .5), .03, i => L.edge[Math.floor(i / 3) % 2]), wall(t, s * (HALF + WALL + .5), L.edge));
    set.add(ribbon({ n: t.n, list: t.list }, -.1, .1, .025, i => i % 6 < 3 ? '#ffffff' : L.road));
    // largada quadriculada e portal
    const s0 = t.spot(0), gate = new T.Group(); gate.position.set(s0.x, 0, s0.z); gate.rotation.y = s0.h;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { const q = own(new T.Mesh(new T.PlaneGeometry(HALF / 6, HALF / 6), new T.MeshBasicMaterial({ color: (i + j) % 2 ? '#ffffff' : '#1c1230' }))); q.rotation.x = -Math.PI / 2; q.position.set((i - 5.5) * HALF / 6, .045, (j - .5) * HALF / 6); gate.add(q); }
    for (const s of [-1, 1]) { const q = own(new T.Mesh(new T.CylinderGeometry(.25, .3, 6, 16), new T.MeshStandardMaterial({ color: '#ff3d8b' }))); q.position.set(s * (HALF + 1.2), 3, 0); q.castShadow = true; gate.add(q); }
    const bar = own(new T.Mesh(new T.BoxGeometry(HALF * 2 + 3, 1.2, .5), new T.MeshStandardMaterial({ color: '#ffd21f' }))); bar.position.y = 5.8; gate.add(bar); for (let i = 0; i < 14; i++) { const q = own(new T.Mesh(new T.BoxGeometry(.62, .36, .56), new T.MeshBasicMaterial({ color: i % 2 ? '#1c1230' : '#ffffff' }))); q.position.set((i - 6.5) * .66, 5.5, 0); gate.add(q); } set.add(gate);
    // cenário, só onde não atrapalha a pista
    for (let i = 0; i < t.n; i += 9) for (const s of [-1, 1]) { const o = t.spot(i, s * (HALF + WALL + 2.8 + (i * 7 % 5))); if (t.list.some(p => Math.hypot(p.x - o.x, p.z - o.z) < HALF + WALL + 1.6)) continue; const kind = L.trees[(i / 9 + (s > 0 ? 1 : 0)) % 4 | 0], m = prop(kind === 'cactinho' ? 'presente' : kind); m.position.set(o.x, 0, o.z); m.rotation.y = i; m.scale.setScalar(1.3 + (i * 13 % 7) / 8); set.add(m); }
    if (info.theme === 'vulcao') { const v = own(new T.Mesh(new T.CylinderGeometry(6, 24, 26, 20, 1, true), new T.MeshStandardMaterial({ color: '#4a3247', roughness: 1, side: T.DoubleSide }))); v.position.set(mid[0] + 20, 12, mid[1] - 98); const l = own(new T.Mesh(new T.SphereGeometry(6, 20, 12), new T.MeshBasicMaterial({ color: '#ff8a1f', toneMapped: false }))); l.position.set(v.position.x, 24.5, v.position.z); l.scale.y = .3; set.add(v, l); }
    if (info.theme === 'gelo') for (const [q, s] of [[.4, 34], [1.5, 44], [2.6, 36], [3.7, 48], [4.9, 38], [5.7, 30]]) { const v = own(new T.Mesh(new T.ConeGeometry(s * .8, s, 7), new T.MeshStandardMaterial({ color: '#dff2ff', roughness: .8, flatShading: true }))); v.position.set(mid[0] + Math.cos(q) * 125, s / 2 - 2, mid[1] + Math.sin(q) * 125); set.add(v); }
    for (let i = 0; i < 7; i++) { const m = prop('nuvem'), q = i / 7 * 6.28; m.position.set(mid[0] + Math.cos(q) * 95, 24 + i % 3 * 6, mid[1] + Math.sin(q) * 95); m.scale.setScalar(5); m.traverse(o => { o.castShadow = false; }); set.add(m); }
    for (const q of g.pads) { const m = prop('turbo'); m.position.set(q.x, .02, q.z); m.rotation.y = q.h; set.add(m); }
    boxes = g.boxes.map(q => { const m = prop('caixa'); m.position.set(q.x, 1, q.z); set.add(m); return m; });
    acts = c.players.map(p => { const h = kart(p, c.me.id); set.add(h.kart); return h; });
    acts.forEach((h, i) => { const q = t.spot(-4 - Math.floor(i / 2) * 3.4, i % 2 ? 1.7 : -1.7); h.kart.position.set(q.x, 0, q.z); h.kart.rotation.y = q.h; });
    // mapinha
    map = c.map; if (map) { ctx2 = map.getContext('2d'); const xs = t.list.map(p => p.x), zs = t.list.map(p => p.z), a = Math.min(...xs), b = Math.max(...xs), d = Math.min(...zs), e = Math.max(...zs), k = 112 / Math.max(b - a, e - d); map.pt = (x, z) => [70 - (x - (a + b) / 2) * k, 70 - (z - (d + e) / 2) * k]; }
  };
  const drawMap = (g, dots) => { ctx2.clearRect(0, 0, 140, 140); ctx2.lineJoin = 'round'; for (const [w, k] of [[13, '#1c1230'], [8, '#ffffff']]) { ctx2.beginPath(); g.T.list.forEach((p, i) => { if (i % 4) return; ctx2.lineTo(...map.pt(p.x, p.z)); }); ctx2.closePath(); ctx2.lineWidth = w; ctx2.strokeStyle = k; ctx2.stroke(); } for (const [x, z, k, r] of dots) { ctx2.beginPath(); ctx2.arc(...map.pt(x, z), r, 0, 7); ctx2.fillStyle = k; ctx2.fill(); ctx2.lineWidth = 3; ctx2.strokeStyle = '#1c1230'; ctx2.stroke(); } };
  return { race: true, update(g, dt) {
    if (!acts) build(g);
    g.boxes.forEach((q, i) => { const m = boxes[i]; m.visible = g.t >= q.back; m.rotation.y += dt * 1.6; m.position.y = 1 + Math.sin(st.t * 3 + i) * .15; });
    for (const q of g.traps) if (!traps.has(q)) { const m = prop('casca'); m.position.set(q.x, 0, q.z); m.scale.setScalar(1.4); set.add(m); traps.set(q, m); }
    for (const [q, m] of traps) if (!g.traps.includes(q)) { set.remove(m); traps.delete(q); }
    const dots = []; let ahead = 0;
    for (const h of acts) {
      const mine = h.p.id === c.me.id, o = h.kart; let state = 0, turn = 0;
      if (mine) { o.position.set(g.p.x, 0, g.p.z); o.rotation.y = g.p.h; state = g.spin ? 2 : g.boost ? 1 : 0; turn = g.dx; }
      else {
        const d = c.peers[h.p.id]; o.visible = !c.players.find(p => p.id === h.p.id)?.gone && !h.p.gone;
        if (d) {
          // desliza de uma posição recebida até a seguinte
          if (d !== h.d) { h.from = [o.position.x, o.position.z, o.rotation.y]; h.d = d; h.k = 0; }
          h.k = Math.min(1.6, h.k + dt / .12); const a = Math.atan2(Math.sin(d[2] / 100 - h.from[2]), Math.cos(d[2] / 100 - h.from[2])); o.position.x = h.from[0] + (d[0] / 100 - h.from[0]) * h.k; o.position.z = h.from[1] + (d[1] / 100 - h.from[1]) * h.k; o.rotation.y = h.from[2] + a * Math.min(1, h.k); state = d[4]; turn = Math.max(-1, Math.min(1, -a * 5));
          if (d[3] / 1000 > g.prog || (g.done && d[3] / 1000 >= g.laps && h.won !== false)) ahead++;
          if (g.done && h.won === undefined) h.won = d[3] / 1000 >= g.laps;
        }
      }
      h.whirl = state === 2 ? (h.whirl ?? 0) + dt * 14 : 0; h.car.rotation.y = h.root.rotation.y = h.whirl; h.car.rotation.z = turn * .07; h.car.position.y = Math.abs(Math.sin(st.t * 24 + acts.indexOf(h))) * .03;
      if (state === 1 && (fire += dt) > .04) { fire = 0; st.burst(o.position.x - Math.sin(o.rotation.y) * 1.4, .5, o.position.z - Math.cos(o.rotation.y) * 1.4, ['#ffd21f', '#ff7a1a', '#ff3d1f'], 3, 1.6); }
      if (mine && g.off && g.p.v > 6 && Math.random() < dt * 25) st.burst(o.position.x, .2, o.position.z, [L.land, '#ffffff'], 2, 2);
      h.pose(dt, mine && g.finish != null ? 'win' : 'drive', { k: turn }); if (h.arrow) h.arrow.visible = false; if (mine) h.tag.visible = false;
      if (o.visible) dots.push([o.position.x, o.position.z, COLORS[h.p.color ?? 0], mine ? 8 : 6]);
    }
    if (map && st.t - (map.at ?? -1) > .08 || map && st.t < (map.at ?? 0)) { map.at = st.t; drawMap(g, dots); }
    // câmera: atrás do kart; na chegada, dá a volta nele
    const p = g.p, tall = st.canvas.clientHeight > st.canvas.clientWidth, back = tall ? 9.5 : 6.6, up = tall ? 5.6 : 3.7, a = g.finish != null ? p.h + (isCalm() ? 2.6 : st.t * .5) : p.h;
    cam ??= { h: a }; cam.h += Math.atan2(Math.sin(a - cam.h), Math.cos(a - cam.h)) * (1 - Math.exp(-dt * 5)); const far = back + (g.boost ? 1.4 : 0); cam.far = (cam.far ?? far) + (far - (cam.far ?? far)) * Math.min(1, dt * 5);
    const from = new T.Vector3(p.x - Math.sin(cam.h) * cam.far, up, p.z - Math.cos(cam.h) * cam.far); at.set(p.x + Math.sin(cam.h) * 5, .9, p.z + Math.cos(cam.h) * 5); if (g.finish != null) at.set(p.x, 1, p.z); st.chase = [from, at];
    const left = Math.ceil(3 - g.t), place = ahead + 1, end = g.limit - g.t;
    if (!g.started) c.hud(String(Math.max(1, left)), info.name, '#ffd21f');
    else if (g.t < 3.8) c.hud('JÁ!', info.name, '#2fe04f');
    else c.hud(`${place}º`, g.finish != null ? 'Você chegou!' : end < 21 ? `Acaba em ${Math.max(0, Math.ceil(end))} s` : `Volta ${Math.min(g.laps, Math.max(1, Math.floor(g.prog) + 1))} de ${g.laps}`, place === 1 ? '#ffd21f' : '#ffffff');
    c.item?.(g.done ? null : g.item);
  } };
}
