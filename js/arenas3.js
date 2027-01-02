// Arenas dos jogos de empurrão (brawl.js).
import * as T from '../vendor/three.js';
import { Part, G, meshOf } from './heroes.js';
import { prop, island } from './props.js';
import { label, isCalm } from './stage.js';
import { stands } from './crowd.js';
import { FLOOR, PILLARS, LANE, GRID } from './brawl.js';
import { COLORS } from './heroes.js';

const H = Math.PI / 2, { box, cyl, ring, cone } = G;
const canvasTex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; };
const keep = {}; // geometrias e materiais que valem para todas as partidas
const once = (k, make) => keep[k] ??= make();

export function installBrawl({ sky, field, movers, closer, ease, own, disc, X, Z, PUSH }) {
  const clockText = t => `Aguentou ${t.toFixed(1).replace('.', ',')} s`;
  // água com ondinhas, embaixo das ilhas
  const water = (st, y, color = '#2aa9ee', r = 60) => { const m = own(new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshStandardMaterial({ color, roughness: .18, metalness: .05 }))); m.rotation.x = -H; m.position.y = y; m.receiveShadow = true; st.set.add(m); return m; };
  const splash = (st, h, y, colors, sfx) => { const o = h.root.position; if (h.wet || o.y > y) return; h.wet = true; st.burst(o.x, y + .2, o.z, colors, 30, 7); st.cheer = 1; sfx?.(); };

  const GAMES = {
    empurra: { name: 'Empurra!', hint: 'Jogue todo mundo para fora da ilha', bg: '#1ea7e0', sky: '#c5f1ff', goal: 'Seja o último em cima da ilha.', tip: 'A ilha encolhe, anda e gira. Dê o encontrão na direção da beirada, e fuja da faixa vermelha: ela vai sumir!', keys: PUSH, touch: ['anda', 'EMPURRAR'], ok: () => 'Ficou na ilha', bad: clockText,
      arena(st, c) {
        const clouds = sky(st), people = stands(st, { z: -8.2, y: -.9, w: 11, rows: 4, color: '#ff8a3d' }), sea = water(st, -2.6), turn = new T.Group();
        const top = own(new T.Mesh(new T.CircleGeometry(1, 64), new T.MeshStandardMaterial({ roughness: .75, map: once('disco', () => canvasTex(512, 512, (x, w) => { x.fillStyle = '#ffe59a'; x.fillRect(0, 0, w, w); for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#ffd25e' : '#fff0bd'; x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, 256, i * Math.PI / 6, (i + 1) * Math.PI / 6); x.fill(); } x.lineWidth = 16; x.strokeStyle = '#ff7a4d'; for (const r of [248, 128]) { x.beginPath(); x.arc(256, 256, r, 0, 7); x.stroke(); } x.fillStyle = '#ff7a4d'; x.beginPath(); x.arc(256, 256, 36, 0, 7); x.fill(); })) }))); top.material.map.userData = { keep: true };
        const risk = disc(1, '#ff2440'), rock = meshOf(once('rocha', () => { const p = new Part(); p.add(cyl(1, .97, .5, 56), '#ffb347', [0, -.26, 0]).add(cyl(.96, .5, 2.1, 40), '#b06a3c', [0, -1.5, 0]).add(cyl(.5, .2, 1.4, 24), '#8a4f2c', [0, -3, 0]); return p.build(); }));
        top.rotation.x = -H; top.position.y = .012; risk.position.y = .006; top.receiveShadow = true; turn.add(top, risk, rock); st.set.add(turn);
        const m = movers(st, c, { scale: .66 }); let a = 0; st.look([0, .2, 0], [0, 1.15, 1], 10.4, 9.4);
        return { hit: m.hit, point(px, py) { const p = st.ground(px, py); return p && { x: p.x * 100 + 500, y: p.z * 100 + 380 }; }, update(g, dt) {
          clouds(st.t); people(dt); sea.position.y = -2.6 + Math.sin(st.t * 1.3) * .08; const R = g.radius(g.t) / 100, soon = Math.min(R, g.radius(g.t + 1.7) / 100), q = g.center(g.t); a += g.spin(g.t) * dt;
          turn.position.set(X(q.x), 0, Z(q.y)); turn.rotation.y = -a; rock.scale.set(R, 1, R); risk.scale.setScalar(R); top.scale.setScalar(soon); risk.visible = R - soon > .03; risk.material.color.set(isCalm() || Math.sin(st.t * 18) > 0 ? '#ff2440' : '#ffffff');
          m.walk(g, dt, { ko: false, poses: (h, d) => d[2] < -20 || d[3] === 3 ? 'hurt' : null }); for (const h of m.acts) splash(st, h, -2.4, ['#ffffff', '#9fe0ff', '#4dbcf5'], c.sfx.splash); for (const h of m.acts) if (h.wet) h.root.visible = false;
          const tall = st.canvas.clientHeight > st.canvas.clientWidth * .95, w = Math.max(tall ? 5.4 : 6.6, R * 2 + (tall ? .9 : 2)), v = st.view; v.w += (w - v.w) * ease(dt, 1.5); v.h += (w * .92 - v.h) * ease(dt, 1.5); v.at = [X(q.x) * .6, .2, Z(q.y) * .6];
          c.hud(g.dead || g.drop ? 'SPLASH!' : risk.visible ? 'VAI ENCOLHER!' : '', '', g.dead || g.drop ? '#8fe0ff' : '#ff5a5a');
        } };
      } },
    chaocai: { name: 'Chão que cai!', hint: 'Pisou, caiu. Não pare!', bg: '#6a3df0', sky: '#e3cdff', goal: 'Seja o último a cair dos três andares.', tip: 'Cada placa cai logo depois de você pisar. Caiu um andar? Continue no de baixo. A investida pula buracos e empurra!', keys: PUSH, touch: ['anda', 'EMPURRAR'], ok: () => 'Não caiu', bad: clockText,
      arena(st, c) {
        const { c: C, r: R, size, fuse, levels, high } = FLOOR, n = C * R, Y = high / 100, clouds = sky(st), people = stands(st, { z: -7.2, w: 10.5, color: '#ff6fae' });
        const geo = once('placa', () => new T.RoundedBoxGeometry(size / 100 * .94, .34, size / 100 * .94, 3, .09)), mat = once('placaMat', () => new T.MeshStandardMaterial({ roughness: .45 })), PAL = [['#ffd84a', '#ffe98f'], ['#4ad0ff', '#9be6ff'], ['#ff7ac0', '#ffb3da']].map(p => p.map(k => new T.Color(k))), hot = new T.Color('#ff3b3b'), col = new T.Color(), at = new T.Matrix4(), pos = new T.Vector3(), rot = new T.Quaternion(), one = new T.Vector3(1, 1, 1), axis = new T.Vector3(.7, .2, .5).normalize();
        const floors = Array.from({ length: levels }, (_, l) => { const m = new T.InstancedMesh(geo, mat, n); m.userData.crowd = true; m.receiveShadow = m.castShadow = true; for (let i = 0; i < n; i++) m.setColorAt(i, PAL[l][(i % C + Math.floor(i / C)) % 2]); st.set.add(m); return m; });
        const goo = water(st, -Y * levels - 1.2, '#ff5fa8'); goo.material.emissive.set('#7a1048'); let level = 0;
        const m = movers(st, c, { scale: .6, base: d => -(d[4] ?? 0) * Y }); st.look([0, .2, 0], [0, 1.3, 1], 11, 9.2);
        return { hit: m.hit, point(px, py) { const p = st.ground(px, py, -level * Y); return p && { x: p.x * 100 + 500, y: p.z * 100 + 380 }; }, update(g, dt) {
          clouds(st.t); people(dt); const now = Math.min(levels - 1, g.level ?? 0); level += (now - level) * ease(dt, 7);
          floors.forEach((f, l) => { f.visible = l >= level - .6; if (!f.visible) return; for (let i = 0; i < n; i++) {
            const k = l * n + i, q = g.mid(k), t = g.tiles[k]; let y = -l * Y - .17, e = t == null ? -1 : g.t - t, x = X(q.x); rot.identity();
            if (e >= 0) { if (e < fuse) { if (!isCalm()) { x += Math.sin(st.t * 70 + i) * .035; y -= e * .12; } } else { const f = e - fuse; y -= f * f * 11; rot.setFromAxisAngle(axis, f * (2 + i % 3)); } }
            f.setMatrixAt(i, at.compose(pos.set(x, e > fuse + 1.3 ? -99 : y, Z(q.y)), rot, one)); col.copy(PAL[l][(i % C + Math.floor(i / C)) % 2]); if (e >= 0) col.lerp(hot, Math.min(1, e / fuse) * .85); if (l > now) col.multiplyScalar(.72); f.setColorAt(i, col);
          } f.instanceMatrix.needsUpdate = f.instanceColor.needsUpdate = true; });
          m.walk(g, dt, { ko: false, poses: (h, d) => d[2] < -15 ? 'jump' : null }); for (const h of m.acts) { splash(st, h, -Y * levels - .9, ['#ff8fc4', '#ffffff', '#ff5fa8'], c.sfx.splash); if (h.wet) h.root.visible = false; const d = h.mine ? g.snap() : c.peers[h.p.id]; if (d && !h.wet) h.root.visible = (d[4] ?? 0) >= level - .6; }
          closer(st, m.acts, dt, { full: 11, w: 8.2 }); st.view.at[1] = .2 - level * Y;
          c.hud(g.dead ? 'GOSMA!' : g.drop ? 'CAIU!' : '', g.dead ? '' : `Andar ${now + 1} de ${levels}`, g.dead ? '#ff9ed0' : '#ffd21f');
        } };
      } },
    pegabomba: { name: 'Pega-bomba!', hint: 'Está com você? Encoste em alguém!', bg: '#ff6a2b', sky: '#ffd9a0', goal: 'Não esteja com a bomba quando ela explodir.', tip: 'Com a bomba você corre mais: encoste em alguém para passar. Sem ela, fuja e use as colunas para despistar. O último que sobrar vence.', keys: PUSH, touch: ['anda', 'EMPURRAR'], ok: () => 'Escapou de todas', bad: clockText,
      arena(st, c) {
        st.set.add(island(10, 7.6, '#ffcf8a', '#ffc06b', { side: '#b0562a' })); const clouds = sky(st, [['presente', -6.6, 3.2], ['palmeira', 6.9, 3.2, 1.2]]), people = stands(st, { z: -6.4, w: 9.5, color: '#ff4f6e' });
        const wall = meshOf(once('cerca', () => { const p = new Part(); for (const [x, z, w, d] of [[0, -3.95, 10.5, .22], [-5.15, 0, .22, 8], [5.15, 0, .22, 8]]) p.add(box(w, .42, d, .08), '#ff5a5a', [x, .2, z]); p.add(box(10.5, .2, .22, .08), '#ff5a5a', [0, .08, 3.95]); for (const q of PILLARS) { const x = X(q.x), z = Z(q.y); p.add(cyl(.52, .58, .95, 24), '#ffffff', [x, .47, z]); for (const y of [.3, .68]) p.add(cyl(.545, .56, .17, 24), '#ff3d6e', [x, y, z]); p.ball('#ffd21f', [x, 1.02, z], .3); } return p.build(); })); st.set.add(wall);
        const m = movers(st, c, { scale: .64, start: (i, k) => ({ x: 500 + (k > 1 ? Math.cos(i / k * 6.283) * 190 : 0), y: 380 + (k > 1 ? Math.sin(i / k * 6.283) * 190 : 0) }) }), bomb = prop('bomba'), spark = prop('faisca'), halo = own(new T.Mesh(new T.RingGeometry(.62, .86, 40), new T.MeshBasicMaterial({ color: '#ff2440', transparent: true, opacity: .8, toneMapped: false, depthWrite: false })));
        spark.position.set(.17, .9, 0); bomb.add(spark); bomb.visible = halo.visible = false; halo.rotation.x = -H; st.set.add(bomb, halo); let holder = null, from = null, k = 1, boomed = null, told = -9; st.look([0, .3, 0], [0, 1.2, 1], 11.2, 9.2);
        return { hit: m.hit, point(px, py) { const p = st.ground(px, py); return p && { x: p.x * 100 + 500, y: p.z * 100 + 380 }; }, update(g, dt) {
          clouds(st.t); people(dt); closer(st, m.acts, dt, { w: 8.9 }); m.walk(g, dt, { ko: false, poses: (h, d) => h.boom ? 'ko' : h.p.color === g.holder && d[3] !== 2 ? 'hold' : null });
          const h = m.acts.find(a => a.p.color === g.holder); if (h && h !== holder) { from = holder ? bomb.position.clone() : null; holder = h; k = from ? 0 : 1; told = st.t; } if (g.holder == null) holder = null;
          bomb.visible = halo.visible = !!holder; c.sfx.fuse(!!holder && !g.done);
          if (holder) { k = Math.min(1, k + dt * 6); const o = holder.root.position, hot = Math.min(1, (g.t - (g.fresh ?? g.t)) / 9), y = o.y + 2.55; if (from && k < 1) { bomb.position.set(from.x + (o.x - from.x) * k, from.y + (y - from.y) * k + Math.sin(k * Math.PI) * .9, from.z + (o.z - from.z) * k); } else bomb.position.set(o.x, y, o.z); bomb.scale.setScalar(.92 + Math.sin(st.t * (8 + hot * 26)) * (.05 + hot * .1)); bomb.rotation.y += dt * 2; spark.scale.setScalar(.8 + Math.random() * .7); spark.rotation.x += dt * 20; halo.position.set(o.x, .05, o.z); halo.scale.setScalar(1 + Math.sin(st.t * 10) * .12); holder.tag.visible = false; if (Math.random() < dt * 22) st.burst(bomb.position.x + .17, bomb.position.y + .8, bomb.position.z, ['#ffd21f', '#ff7a1a'], 1, 1.4); }
          for (const a of m.acts) if (a !== holder) a.tag.visible = !a.boom;
          if (g.boom && g.boom !== boomed) { boomed = g.boom; const b = m.acts.find(a => a.p.color === g.boom.color); if (b) { const o = b.root.position; st.burst(o.x, 1.4, o.z, ['#ff3d1f', '#ffd21f', '#3a2f3a', '#ffffff'], 80, 9); b.burn(); b.boom = true; b.out = st.t; st.cheer = 1; } st.shake = 1.1; }
          for (const a of m.acts) if (a.boom && st.t - a.out > 1.6) { a.root.scale.multiplyScalar(Math.exp(-dt * 7)); a.root.visible = a.root.scale.x > .05; }
          const mine = g.mine && !g.done; c.hud(g.dead ? 'BUUUM!' : mine ? 'PASSE A BOMBA!' : holder && st.t - told < 1 ? 'FUJA!' : '', '', g.dead ? '#ff7a4d' : mine ? '#ffd21f' : '#ffffff', mine);
        } };
      } },
    pista: { name: 'Pista maluca!', hint: 'Corra, pule e não caia', bg: '#22b8a0', sky: '#d2fff0', goal: 'Chegue ao fim da pista primeiro.', tip: 'Ande para frente e pule barras, buracos e bolas. Cair só faz voltar ao começo do trecho. Algumas portas são falsas!', keys: { pc: [['← ↑ →', 'correr'], ['Espaço', 'pular']], cel: [['Direcional', 'correr'], ['PULAR', 'pular']] }, touch: ['anda', 'PULAR'], ok: s => `Chegou em ${(1000 - s).toFixed(1).replace('.', ',')} s`, bad: s => `Fez ${Math.round(s)}% da pista`,
      arena(st, c) {
        const W = LANE.half / 50, z = y => -y / 100, x = v => (v - 500) / 100, clouds = [], parts = [], people = []; let built = false, goal = 47, cam = null, place = 0;
        const solid = (geo, color, rough = .5) => { const m = own(new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: rough }))); m.castShadow = m.receiveShadow = true; return m; };
        const m = movers(st, c, { scale: .6, px: x, pz: z, start: (i, n) => ({ x: 500 + (i - (n - 1) / 2) * 84, y: 90 }) }); for (const h of m.acts) h.root.rotation.y = Math.PI;
        water(st, -5.5, '#2fc0e8', 90).position.z = -24;
        const build = g => {
          built = true; goal = g.goal / 100; const TONE = { barras: ['#ffd15c', '#ffdf8f'], pistoes: ['#ff9db0', '#ffb9c6'], vaos: ['#a6e36a', '#bdee8c'], gelo: ['#bdefff', '#def8ff'], esteiras: ['#8f8aa8', '#a29dbb'], bolas: ['#ffb26b', '#ffc78f'], portas: ['#c3a3ff', '#d6c0ff'] };
          const floor = new Part(), slab = (a, b, tone, w = W, cx = 0) => { const len = (b - a) / 100, n = Math.max(1, Math.round(len / 1.9)), k = Math.max(1, Math.round(w / 1.9)); floor.add(box(w, .7, len, .12), tone[0], [cx, -.36, z((a + b) / 2)]); const t = new T.BoxGeometry(w / k * .985, .02, len / n * .985); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) if ((i + j) % 2) floor.add(t, tone[1], [cx + (j + .5) * w / k - w / 2, 0, z(a + (i + .5) * (b - a) / n)]); };
          slab(-60, LANE.start, ['#ffffff', '#e5ecff']); slab(g.goal - 62, g.goal + LANE.end, ['#ffffff', '#ffe9a6']);
          for (const s of g.parts) {
            const p = { s, g: new T.Group() }, tone = TONE[s.kind]; st.set.add(p.g); parts.push(p);
            if (s.kind === 'vaos') { let a = s.y; for (const [u, v] of s.gaps) { slab(a, u, tone); floor.add(box(W, .08, .28, .03), '#ffffff', [0, .02, z(u) + .16]); a = v; } slab(a, s.end, tone); }
            else if (s.kind === 'gelo') { for (let i = 0; i < 20; i++) { const a = s.y + i * 29, b = a + 29.5; slab(a, b, tone, 3.3, x(g.bendX(s, a + 14))); } }
            else slab(s.y, s.end, tone);
            if (s.kind === 'barras') p.hubs = s.hubs.map(h => { const q = new T.Group(), rod = solid(new T.CylinderGeometry(.17, .17, h.len / 50, 16), '#ff3d5a'); rod.rotation.z = H; rod.position.y = .36; const hub = solid(new T.CylinderGeometry(.42, .5, .9, 24), '#6a3df0'); hub.position.y = .42; q.add(rod, hub); for (const k of [-1, 1]) for (const d of [.9, 1.9, 2.8]) { const r = solid(new T.CylinderGeometry(.185, .185, .3, 16), '#ffffff'); r.rotation.z = H; r.position.set(k * d, .36, 0); q.add(r); } q.position.set(x(h.x), 0, z(h.y)); p.g.add(q); return q; });
            if (s.kind === 'pistoes') p.rams = s.rams.map(q => { const o = new T.Group(), head = solid(new T.RoundedBoxGeometry(.7, 1.15, 1.1, 3, .15), '#ff3d5a'), rod = solid(new T.CylinderGeometry(.16, .16, 4.7, 14), '#c9cfe0'), glove = solid(new T.SphereGeometry(.56, 20, 14), '#ff5a6e'); rod.rotation.z = H; rod.position.set(q.side * 2.6, .6, 0); head.position.y = .6; glove.position.set(-q.side * .42, .62, 0); glove.scale.set(.8, 1, 1); o.add(head, rod, glove); const house = solid(new T.RoundedBoxGeometry(1.5, 1.7, 1.5, 3, .18), '#5a4a9e'); house.position.set(q.side * (W / 2 + .95), .6, z(q.y)); p.g.add(house); o.position.z = z(q.y); p.g.add(o); return o; });
            if (s.kind === 'esteiras') { p.belts = s.belts.map((v, i) => { const t = canvasTex(64, 128, (k, w, h) => { k.fillStyle = v > 0 ? '#2fd07a' : '#ff6b6b'; k.fillRect(0, 0, w, h); k.fillStyle = '#ffffffcc'; for (const o of [0, 64]) { k.beginPath(); if (v > 0) { k.moveTo(8, o + 44); k.lineTo(32, o + 14); k.lineTo(56, o + 44); k.lineTo(56, o + 58); k.lineTo(32, o + 30); k.lineTo(8, o + 58); } else { k.moveTo(8, o + 16); k.lineTo(32, o + 46); k.lineTo(56, o + 16); k.lineTo(56, o + 4); k.lineTo(32, o + 32); k.lineTo(8, o + 4); } k.fill(); } }); t.wrapS = t.wrapT = T.RepeatWrapping ?? 1000; t.repeat.set(1, 3); const q = own(new T.Mesh(new T.PlaneGeometry(W / 3 - .18, LANE.section / 100 - .3), new T.MeshStandardMaterial({ map: t, roughness: .6 }))); q.rotation.x = -H; q.position.set((i - 1) * W / 3, .025, z((s.y + s.end) / 2)); q.receiveShadow = true; p.g.add(q); return { t, v }; }); }
            if (s.kind === 'bolas') p.balls = s.lanes.map(q => { const b = prop('bola'); b.scale.setScalar(.62); b.position.x = x(q.x); p.g.add(b); return b; });
            if (s.kind === 'portas') p.walls = s.walls.map(w => { const fr = meshOf(once('batente', () => { const f = new Part(); for (let i = 0; i <= 4; i++) f.add(box(.24, 2.1, .4, .06), '#6a3df0', [-W / 2 + i * W / 4, 1.05, 0]); f.add(box(W + .3, .36, .5, .1), '#ffd21f', [0, 2.2, 0]); return f.build(); })); fr.position.z = z(w.y); p.g.add(fr); return w.real.map((_, d) => { const o = solid(new T.RoundedBoxGeometry(W / 4 - .3, 1.95, .2, 2, .06), ['#ff5a8a', '#3dbdff', '#5fd96a', '#ffb13d'][d]); o.position.set(-W / 2 + (d + .5) * W / 4, 1, z(w.y)); p.g.add(o); return o; }); });
          }
          for (let i = 0; i <= 12; i++) for (const j of [0, 1]) floor.add(new T.BoxGeometry(W / 13, .03, .34), (i + j) % 2 ? '#1c1230' : '#ffffff', [(i - 6) * W / 13, .015, -goal - j * .34]);
          for (const k of [-1, 1]) { floor.add(cyl(.2, .24, 4.4, 16), '#ff3d8b', [k * (W / 2 + .1), 2.2, -goal]); floor.add(cyl(.2, .24, 3.4, 16), '#38b6ff', [k * (W / 2 + .1), 1.7, -1.9]); } floor.add(box(W + .9, .9, .4, .12), '#ffd21f', [0, 4.3, -goal]); floor.add(box(W + .9, .6, .34, .1), '#ffffff', [0, 3.3, -1.9]);
          const ground = meshOf(floor.build()); ground.traverse(o => { o.userData.geo = true; }); st.set.add(ground); const l = label('CHEGADA', '#ffffff', .95); l.position.set(0, 4.32, -goal + .4); l.material.depthTest = true; st.set.add(l);
          people.push(stands(st, { z: -goal - 4.4, w: 9, rows: 4, color: '#ff4f9e' }), stands(st, { x: -7.4, z: -4, w: 7, rows: 3, turn: H, color: '#3dbdff' }), stands(st, { x: 7.4, z: -4, w: 7, rows: 3, turn: -H, color: '#ffb13d' }));
          for (let i = 0; i < 9; i++) { const q = prop('nuvem'), k = i % 2 ? 1 : -1; q.position.set(k * (9 + i % 3 * 3), -2 + (i * 7 % 5), -4 - i * 5.6); q.scale.setScalar(1.3); q.traverse(o => { o.castShadow = false; }); st.set.add(q); const t = prop(i % 3 ? 'palmeira' : 'presente'), b = island(2.4, 2.4, '#8be05a', '#75cf46', { round: true }); b.position.set(-k * (7.2 + i % 2), -1.6, -7 - i * 5.1); t.position.copy(b.position); t.scale.setScalar(1.1); st.set.add(b, t); }
        };
        return { hit: m.hit, point(px, py) { const p = st.ground(px, py); return p && { x: p.x * 100 + 500, y: -p.z * 100 }; }, update(g, dt) {
          if (!built) build(g); for (const q of people) q(dt); const me = m.acts.find(h => h.mine)?.root.position ?? { x: 0, y: 0, z: 0 };
          for (const p of parts) { const s = p.s, near = z(s.y) > me.z - 24 && z(s.end) < me.z + 9; p.g.visible = near; if (!near) continue;
            p.hubs?.forEach((q, i) => { q.rotation.y = -g.arm(s.hubs[i]) * -1; });
            p.rams?.forEach((o, i) => { const q = s.rams[i]; o.position.x = q.side * (W / 2 - g.reach(q) * 4.7 + .25); });
            p.belts?.forEach(b => { b.t.offset.y = (b.v > 0 ? -1 : 1) * (g.t * Math.abs(b.v) / 190) % 1; });
            p.balls?.forEach((b, i) => { const y = g.ballY(s, s.lanes[i]); b.position.set(x(s.lanes[i].x), .62, z(y)); b.rotation.x = y / 62; b.visible = y > s.y - 40 && y < s.end + 50; });
            p.walls?.forEach((w, i) => w.forEach((o, d) => { const open = s.walls[i].open[d]; if (open && !o.userData.hit) { o.userData.hit = true; st.burst(o.position.x, 1, o.position.z, ['#ffffff', '#ffd21f', '#' + o.material.color.getHexString()], 24, 6); c.sfx.crash?.(); } if (open) { o.rotation.x -= dt * 7; o.position.y -= dt * 3; o.position.z -= dt * 7; if (o.position.y < -3) o.visible = false; } }));
          }
          m.walk(g, dt, { ko: false, poses: (h, d, v) => h.mine && g.finish != null || d[3] === 4 ? 'win' : d[2] < -20 ? 'hurt' : null });
          for (const h of m.acts) if (h.root.position.y < -4.6 && !h.sunk) { h.sunk = true; st.burst(h.root.position.x, -5, h.root.position.z, ['#ffffff', '#9fe0ff'], 20, 7); c.sfx.splash?.(); } else if (h.root.position.y > -1) h.sunk = false;
          const tall = st.canvas.clientHeight > st.canvas.clientWidth, back = tall ? 7.6 : 6.4, up = tall ? 7.8 : 5.4, cx = me.x * (tall ? .75 : .5), cy = Math.max(0, me.y) * .25, want = Math.min(me.z, .5); cam ??= { z: want, x: cx }; cam.z += (want - cam.z) * ease(dt, 7); cam.x += (cx - cam.x) * ease(dt, 6);
          st.chase = g.finish != null ? [new T.Vector3(cam.x + Math.sin(st.t * .5) * 5, 3.4, cam.z + 5.4), new T.Vector3(me.x, 1, me.z)] : [new T.Vector3(cam.x, up + cy, cam.z + back), new T.Vector3(cam.x, .4 + cy, cam.z - 3.4)];
          const ahead = c.players.filter(p => p.id !== c.me.id && !p.gone && (c.peers[p.id]?.[4] ?? 0) / 1000 > g.prog).length; place = ahead + 1; const end = g.limit - g.t;
          if (g.finish != null && !this.won) { this.won = true; st.burst(me.x, 2, me.z, ['#ffd21f', '#ff3d8b', '#38b6ff', '#2fe04f', '#ffffff'], 60, 8); st.cheer = 1; }
          c.hud(g.finish != null ? 'CHEGOU!' : g.drop ? 'OPA!' : c.players.length > 1 ? `${place}º` : '', g.finish != null ? '' : end < 13 ? `Acaba em ${Math.max(0, Math.ceil(end))} s` : `${Math.round(g.prog * 100)}% da pista`, g.finish != null ? '#2fe04f' : g.drop ? '#8fe0ff' : place === 1 ? '#ffd21f' : '#ffffff');
        } };
      } },
    morro: { name: 'Rei do morro!', hint: 'Fique dentro do círculo dourado', bg: '#8a5cff', sky: '#dccfff', goal: 'Fique dentro do círculo dourado para ganhar pontos.', tip: 'Sozinho lá dentro, você ganha o dobro: empurre todo mundo para fora! O círculo muda de lugar e vai encolhendo.', keys: PUSH, touch: ['anda', 'EMPURRAR'], tally: 4, ok: s => `${s} pontos`, bad: s => `Só ${s} pontos`,
      arena(st, c) {
        const f = field(st, c, ['#a98bff', '#9a78ff']), glow = disc(1, '#ffd21f', .55), edge = own(new T.Mesh(new T.RingGeometry(.93, 1.03, 56), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }))), beam = own(new T.Mesh(new T.CylinderGeometry(1, 1, 2.4, 40, 1, true), new T.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false, toneMapped: false }))), crown = meshOf(crownGeo());
        edge.rotation.x = -H; glow.position.y = .03; edge.position.y = .04; beam.position.y = 1.2; st.set.add(glow, edge, beam, crown); let was = 0;
        return { hit: f.hit, point: f.point, update(g, dt) {
          f.walk(g, dt, false); const z = g.zone(g.t), x = X(z.x), q = Z(z.y), r = z.r / 100, soon = z.next - g.t < 1.1 && z.next - g.t > 0; for (const o of [glow, edge, beam]) { o.position.x = x; o.position.z = q; } glow.scale.setScalar(r); edge.scale.setScalar(r); beam.scale.set(r, 1, r);
          glow.material.color.set(g.own === 2 ? '#2fe04f' : soon && !isCalm() && Math.sin(st.t * 20) > 0 ? '#ffffff' : '#ffd21f'); beam.material.opacity = .16 + Math.sin(st.t * 4) * .05; crown.position.set(x, 2.5 + Math.sin(st.t * 3) * .12, q); crown.rotation.y = st.t * 1.6; crown.scale.setScalar(.8);
          const n = Math.floor(g.pts / 10); if (n > was) { was = n; st.burst(X(g.p.x), 1.4, Z(g.p.y), ['#ffd21f', '#fff6c0'], 8, 3); }
          c.hud(String(Math.floor(g.pts)), g.own === 2 ? 'Sozinho: vale o dobro!' : g.own ? 'Tem gente com você!' : soon ? 'O círculo vai mudar!' : 'Corra para o círculo', g.own === 2 ? '#2fe04f' : g.own ? '#ffd21f' : '#ffffff');
        } };
      } },
    pinta: { name: 'Pinta tudo!', hint: 'Ande e deixe o chão da sua cor', bg: '#ff8f3d', sky: '#ffe2c2', goal: 'Deixe mais placas da sua cor do que os outros.', tip: 'Você pinta por onde anda, até em cima da cor dos outros. Pegue o balde de tinta para pintar tudo em volta.', keys: PUSH, touch: ['anda', 'EMPURRAR'], tally: 4, ok: s => `${s} placas`, bad: s => `Só ${s} placas`,
      arena(st, c) {
        const f = field(st, c, null), n = GRID.c * GRID.r, geo = once('ladrilho', () => new T.RoundedBoxGeometry(GRID.w / 100 * .95, .3, GRID.h / 100 * .95, 3, .07)), mat = once('ladrilhoMat', () => new T.MeshStandardMaterial({ roughness: .4 })), m = new T.InstancedMesh(geo, mat, n), at = new T.Matrix4(), blank = ['#ffffff', '#efe9f7'].map(k => new T.Color(k)), ink = COLORS.map(k => new T.Color(k === '#ffffff' ? '#8d86a8' : k)), now = Array.from({ length: n }, (_, i) => blank[(i % GRID.c + Math.floor(i / GRID.c)) % 2].clone()), pots = new Map();
        m.receiveShadow = true; m.castShadow = true; for (let i = 0; i < n; i++) m.setColorAt(i, now[i]); const base = own(new T.Mesh(new T.BoxGeometry(10.4, .7, 8), new T.MeshStandardMaterial({ color: '#b0562a', roughness: .8 }))); base.position.y = -.66; st.set.add(m, base);
        return { hit: f.hit, point: f.point, update(g, dt) {
          f.walk(g, dt, false);
          for (let i = 0; i < n; i++) { const q = g.mid(i), e = g.t - g.stamp[i], k = e < .35 ? Math.sin(e / .35 * Math.PI) : 0, o = g.owner[i]; if (o != null) now[i].lerp(ink[o], ease(dt, 16)); m.setColorAt(i, now[i]); m.setMatrixAt(i, at.makeTranslation(X(q.x), -.15 + k * .14, Z(q.y))); } m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
          for (const b of g.buckets) { let o = pots.get(b); if (g.on(b) && !o) { o = meshOf(once('balde', () => new Part().add(cyl(.42, .32, .62, 22), '#dfe6f2', [0, .31, 0]).add(ring(.42, .045), '#8c95ab', [0, .62, 0], { r: [H, 0, 0] }).add(cyl(.38, .38, .06, 22), '#ff3d8b', [0, .6, 0]).ball('#ff3d8b', [.3, .48, .2], [.1, .2, .08]).build())); const q = g.mid(b.i); o.position.set(X(q.x), 0, Z(q.y)); st.set.add(o); pots.set(b, o); } if (!o) continue; if (b.used && o.visible) { o.visible = false; st.burst(o.position.x, .6, o.position.z, COLORS, 34, 6); c.sfx.splat(); } o.position.y = .05 + Math.abs(Math.sin(st.t * 4)) * .2; o.rotation.y = st.t * 2; }
          const count = c.players.map(p => g.owner.filter(o => o === p.color).length), me = g.mine, place = 1 + count.filter(k => k > me).length; c.hud(String(me), c.players.length > 1 ? `${place}º lugar` : 'placas suas', place === 1 && me ? '#ffd21f' : '#ffffff');
        } };
      } },
    coroa: { name: 'Rouba-coroa!', hint: 'Pegue a coroa e fuja', bg: '#e0486b', sky: '#ffd0da', goal: 'Fique com a coroa o máximo de tempo.', tip: 'Quem está com a coroa ganha pontos, mas corre mais devagar. Dê um encontrão no rei para roubar a coroa dele!', keys: PUSH, touch: ['anda', 'EMPURRAR'], tally: 4, ok: s => `${s} pontos`, bad: s => s ? `Só ${s} pontos` : 'Não foi rei',
      arena(st, c) {
        const f = field(st, c, ['#ff9fb2', '#ff8ba2']), crown = meshOf(crownGeo()), halo = disc(.85, '#ffd21f', .6); halo.position.y = .035; st.set.add(crown, halo); let holder = null, from = null, k = 1, told = -9;
        return { hit: f.hit, point: f.point, update(g, dt) {
          f.walk(g, dt, false); const h = f.acts.find(a => a.p.color === g.holder) ?? null; if (h !== holder) { from = crown.position.clone(); k = 0; holder = h; told = st.t; if (h) { st.burst(h.root.position.x, 2, h.root.position.z, ['#ffd21f', '#fff6c0', '#ffffff'], 22, 5); st.cheer = 1; } }
          k = Math.min(1, k + dt * 5); const to = h ? { x: h.root.position.x, y: h.root.position.y + (h.high ?? 2.6) * .62 + .35, z: h.root.position.z } : { x: X(g.spot.x), y: .75 + Math.sin(st.t * 3) * .1, z: Z(g.spot.y) };
          if (from && k < 1) crown.position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * 1.2, from.z + (to.z - from.z) * k); else crown.position.set(to.x, to.y, to.z); crown.rotation.y += dt * (h ? 1.2 : 2.4); crown.scale.setScalar(h ? .62 : .95); halo.position.x = to.x; halo.position.z = to.z; halo.scale.setScalar(1 + Math.sin(st.t * 6) * .1); for (const a of f.acts) a.tag.visible = a !== h;
          c.hud(String(Math.floor(g.pts)), g.mine ? 'Você é o rei! Fuja!' : h ? st.t - told < 1.4 ? `${h.p.name} pegou a coroa!` : 'Empurre o rei!' : 'Pegue a coroa!', g.mine ? '#ffd21f' : '#ffffff', g.mine);
        } };
      } },
  };
  return GAMES;
}
const crownGeo = () => once('coroa', () => { const p = new Part().add(cyl(.6, .54, .34, 30), '#ffd21f', [0, 0, 0]).add(ring(.57, .07), '#f0a500', [0, -.17, 0], { r: [H, 0, 0] }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = Math.sin(a) * .54, z = Math.cos(a) * .54; p.add(cone(.15, .42, 4), '#ffd21f', [x, .36, z]).ball(['#ff3d5a', '#38b6ff', '#2fe04f', '#ffffff'][i % 4], [x, .6, z], .085); } return p.build(); });
