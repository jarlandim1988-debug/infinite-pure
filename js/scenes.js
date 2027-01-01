// Cenas 3D das telas: início, sala, guarda-roupa e pódio.
import * as T from '../vendor/three.js';
import { Hero, HEROES, COLORS } from './heroes.js';
import { prop, island } from './props.js';
import { actor, label, isCalm } from './stage.js';
import { sky } from './arenas.js';
import { stands } from './crowd.js';
import { kartModel } from './karts.js';

const own = m => { m.userData.own = true; return m; }, ease = (dt, k) => 1 - Math.exp(-dt * k);
const PARTY = ['#ffd21f', '#ff3d8b', '#38b6ff', '#2fe04f', '#ffffff'];
// Balão com emoji que sobe da cabeça de quem mandou a reação
function bubble(e) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.strokeStyle = '#1c1230'; x.lineWidth = 8; x.beginPath(); x.arc(64, 56, 46, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.moveTo(50, 98); x.lineTo(64, 122); x.lineTo(78, 98); x.fill(); x.stroke(); x.fillRect(50, 88, 28, 12); x.font = '54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1c1230'; x.fillText(e, 64, 60); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const s = own(new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, toneMapped: false }))); s.renderOrder = 12; return s; }

export function homeScene(st, look) {
  st.clear(); st.set.add(island(13, 6.4, '#ff9ecb', '#ff86bb', { side: '#c92a72' })); const clouds = sky(st, [['palmeira', -6.1, .9, 1.3], ['presente', 5.9, 1.4, 1.1], ['arvore', 6.3, -1.4, 1.1]]), people = stands(st, { z: -4.6, y: .1, w: 12, rows: 4, color: '#8a5cff' });
  let hero = null, now = null, cheer = 0; const friends = [0, 1, 2, 3].map(i => { const h = new Hero((look.avatar + 2 + i * 3) % HEROES.length, 0), x = [-3.9, 3.9, -2.3, 2.3][i], z = i < 2 ? -.5 : -1.7; h.root.position.set(x, 0, z); h.root.rotation.y = -x * .09; h.root.scale.setScalar(i < 2 ? .92 : .84); st.set.add(h.root); return h; });
  const rain = ['moeda', 'bomba', 'moeda', 'tomate', 'moeda'].map((k, i) => { const o = prop(k); st.set.add(o); return [o, (i - 2) * 2.6, i * 1.7]; }); const size = () => { const b = st.canvas.parentNode, tall = b.clientHeight > b.clientWidth * .8; st.look([0, tall ? 2 : 1.75, 0], [0, .17, 1], tall ? 4.9 : 9.6, tall ? 5 : 5.9); }; size();
  // trocar de personagem não monta a cena de novo
  const set = l => { const key = [l.avatar, l.skin, l.dance].join(); if (key === now) return; now = key; const turn = hero; if (hero) st.set.remove(hero.root); hero = new Hero(l.avatar, l.skin, { dance: l.dance }); hero.root.scale.setScalar(1.42); hero.root.position.set(0, turn ? 1.2 : 0, .5); hero.drop = turn ? 0 : 1; st.set.add(hero.root); if (turn) { st.burst(0, 1.6, .5, PARTY, 22, 4); cheer = 2.4; } }; set(look);
  const tick = dt => { size(); clouds(st.t); people(dt); cheer = Math.max(0, cheer - dt); const p = hero.root.position; p.y += (0 - p.y) * ease(dt, 12); hero.pose(dt, cheer > 0 || st.t % 9 < 2.6 ? 'win' : 'idle'); friends.forEach((h, i) => h.pose(dt, (st.t + i * 2.3) % 10 < 1.8 ? 'win' : 'idle')); for (const [o, x, q] of rain) { const k = ((st.t * .3 + q) % 2) / 2; o.position.set(x, 6.6 - k * 9, -3.4); o.rotation.set(st.t * 2 + q, st.t * 1.5, 0); } };
  tick.set = set; return tick;
}

// Vitrine que gira: personagem, skin, rastro, dança ou kart
export function showScene(st, { avatar, skin = 0, trail = 0, dance = 0, kart = 0, kind = 'skin' }) {
  st.clear(); st.set.add(island(4.4, 0, '#ffe880', '#ffd84a', { round: true, side: '#d99a1f' })); const h = new Hero(avatar, skin, { dance }), g = new T.Group(); st.set.add(g); g.add(h.root); let car = null;
  if (kind === 'kart') { car = kartModel(kart, COLORS[2]); car.scale.setScalar(.95); g.add(car); h.root.scale.setScalar(.72); h.root.position.set(0, .34, -.16); st.look([0, 1.05, 0], [0, .34, 1], 3.5, 3.2); } else st.look([0, 1.5, 0], [0, .2, 1], kind === 'trail' ? 4.4 : 3.1, 3.7);
  return dt => { if (kind === 'trail') { const a = st.t * 2.1, o = g.position; o.set(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25); g.rotation.y = -a; h.pose(dt, 'run'); if (trail) st.trails?.emit(trail, o.x, .35, o.z, dt, 2.6); } else { g.rotation.y = isCalm() || kind === 'dance' ? .25 : st.t * .8; h.pose(dt, kind === 'dance' ? 'dance' : kind === 'kart' ? 'drive' : 'idle'); } };
}

// Sala: todo mundo em fila, com nome, pronto e reações
export function lobbyScene(st) {
  st.clear(); st.set.add(island(13, 5.4, '#8f7bff', '#7c66f5', { side: '#3f2bb0' })); const clouds = sky(st, []), people = stands(st, { z: -4.4, y: .1, w: 12.4, rows: 4, color: '#ff4f9e' }), cast = new Map(); let wide = 0;
  const tick = dt => { clouds(st.t); people(dt); for (const [, a] of cast) { const o = a.h.root.position; o.x += (a.x - o.x) * ease(dt, 7); o.z += (a.z - o.z) * ease(dt, 7); o.y += (0 - o.y) * ease(dt, 9); a.party = Math.max(0, a.party - dt); a.h.pose(dt, a.party > 0 || a.ready ? 'dance' : 'idle'); if (a.say) { const e = st.t - a.say.at; a.say.s.position.y = 4.15 + Math.min(1, e * 4) * .25; a.say.s.scale.setScalar(Math.min(1, e * 6) * 1.25); if (e > 2.4) { a.h.root.remove(a.say.s); a.say = null; } } } st.view.w += (wide - st.view.w) * ease(dt, 5); };
  tick.set = (players, me) => {
    const n = players.length, two = n > 4, per = two ? Math.ceil(n / 2) : n;
    for (const [id, a] of cast) if (!players.some(p => p.id === id)) { st.set.remove(a.h.root); st.burst(a.h.root.position.x, 1, a.h.root.position.z, ['#ffffff'], 12, 3); cast.delete(id); }
    players.forEach((p, i) => {
      const key = [p.avatar, p.skin, p.dance, p.color, p.name].join(); let a = cast.get(p.id); const row = two && i >= per ? 1 : 0, k = row ? i - per : i, len = row ? n - per : per;
      if (!a || a.key !== key) { const old = a?.h.root.position.clone(); if (a) st.set.remove(a.h.root); const h = actor(p, me, two ? .86 : 1); a = { ...(a ?? { party: 1.6 }), h, key }; if (old) { h.root.position.copy(old); a.party = 1.6; } else h.root.position.set(0, 5, 0); cast.set(p.id, a); st.set.add(h.root); if (old) st.burst(old.x, 1.4, old.z, PARTY, 16, 4); }
      a.x = (k - (len - 1) / 2) * (two ? 2.3 : 2.5); a.z = two ? row ? -1.35 : .75 : 0; a.ready = p.ready && !p.bot; a.h.ring.scale.setScalar(a.ready ? 1.2 : 1);
    });
    wide = Math.max(6.2, per * 2.4 + 1); st.view.at = [0, two ? 1.9 : 1.75, 0]; st.view.dir = [0, two ? .3 : .2, 1]; st.view.h = two ? 6.2 : 5.2;
  };
  tick.say = (id, e) => { const a = cast.get(id); if (!a) return; if (a.say) a.h.root.remove(a.say.s); const s = bubble(e); s.scale.setScalar(.01); a.h.root.add(s); a.say = { s, at: st.t }; a.party = Math.max(a.party, 1.2); };
  st.look([0, 1.75, 0], [0, .2, 1], 7, 5.2); return tick;
}

export function podiumScene(st, rows, me) {
  st.clear(); st.set.add(island(11, 5, '#a98bff', '#9677f5', { side: '#4a2fc0' })); const clouds = sky(st), people = stands(st, { z: -3.8, y: .2, w: 10.6, rows: 4, color: '#ffb13d' }); st.cheer = 1;
  const top = rows.slice(0, 3).map((r, i) => {
    const y = [1.9, 1.25, .8][i], x = [0, -2.3, 2.3][i], b = own(new T.Mesh(new T.RoundedBoxGeometry(2.1, y, 1.9, 3, .12), new T.MeshStandardMaterial({ color: ['#ffd21f', '#d5dbea', '#ff9b4a'][r.place - 1] ?? '#d5dbea', roughness: .35 }))); b.position.set(x, y / 2, 0); b.castShadow = b.receiveShadow = true;
    const h = actor({ ...r, gone: false }, me, .86); h.root.position.set(x, y, 0); h.ring.visible = false; if (h.arrow) h.arrow.visible = false; const l = label(r.place + 'º', '#ffffff', .8); l.position.set(x, y * .5, 1.1); st.set.add(b, h.root, l); return [h, r.place];
  });
  // o resto fica no chão, batendo palma
  const rest = rows.slice(3).map((r, i, all) => { const h = actor({ ...r, gone: false }, me, .6); h.root.position.set((i - (all.length - 1) / 2) * 1.35, 0, 2); h.ring.visible = false; if (h.arrow) h.arrow.visible = false; st.set.add(h.root); return h; });
  st.look([0, rest.length ? 2 : 2.3, 0], [0, .16, 1], 7.6, rest.length ? 6 : 5.5); let next = 0;
  return dt => { clouds(st.t); people(dt); if (st.t < 12) st.cheer = Math.max(st.cheer, .6); if (st.t > next && st.t < 10) { next = st.t + .35; st.burst((Math.random() - .5) * 6, 4.6, -.5, PARTY, 14, 3); } for (const [h, p] of top) h.pose(dt, p === 1 ? 'dance' : st.t % 3 < 1.4 ? 'win' : 'idle'); rest.forEach((h, i) => h.pose(dt, (st.t + i) % 4 < 1.5 ? 'win' : 'idle')); };
}
