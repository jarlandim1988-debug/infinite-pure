// Arenas 3D: cada uma monta a cena e devolve update(jogo, dt), que desenha o estado criado em games.js.
import * as T from '../vendor/three.js';
import { Hero, HEROES } from './heroes.js';
import { prop, island, log, fence } from './props.js';
import { actor, label, isCalm } from './stage.js';
import { stands } from './crowd.js';
import { FIELD, TILE_COLORS } from './games.js';
import { race } from './race.js';
import { install } from './arenas2.js';
import { installBrawl } from './arenas3.js';

export const INFO = {
  desvia: { name: 'Desvia!', hint: 'Corra e fuja das sombras: vai cair coisa do céu', bg: '#38b6ff', sky: '#a5e3ff' },
  batata: { name: 'Batata-bomba!', hint: 'Pegou a bomba? Aperte rápido para passar', bg: '#ff7a1a', sky: '#ffc46b' },
  naoaperta: { name: 'Não aperta!', hint: 'Só aperte quando o botão ficar VERDE', bg: '#7a4dff', sky: '#c3a8ff' },
  pega: { name: 'Pega tudo!', hint: 'Pegue as moedas e fuja das caveiras', bg: '#12b886', sky: '#9ff0cf' },
  esmaga: { name: 'Esmaga!', hint: 'Aperte o mais rápido que conseguir', bg: '#ffcc12', sky: '#fff0a0' },
  pula: { name: 'Pula!', hint: 'Aperte para pular os obstáculos', bg: '#19cfd6', sky: '#b8f7ef' },
  equilibra: { name: 'Equilibra!', hint: 'Segure para o lado contrário da queda', bg: '#ff6b6b', sky: '#ffc9b8' },
  conta: { name: 'Conta aí!', hint: 'Conte só os personagens pedidos', bg: '#a6dc2e', sky: '#e6f9a0' },
  acha: { name: 'Acha o diferente!', hint: 'Toque em quem não combina com os outros', bg: '#ff93cb', sky: '#ffd6ec' },
  mira: { name: 'Na mosca!', hint: 'Aperte quando o alvo estiver no meio', bg: '#7f9bff', sky: '#cdd9ff' },
  bandeiras: { name: 'Bandeiras!', hint: 'De que país é essa bandeira?', bg: '#1fb3a6', sky: '#c9fff2' },
  corcerta: { name: 'Cor certa!', hint: 'Corra para a cor pedida', bg: '#8a5cff', sky: '#d9c9ff' },
  batatinha: { name: 'Batatinha 1, 2, 3!', hint: 'Corra só quando o vigia não olhar', bg: '#ff8f3d', sky: '#ffe0a8' },
  memoria: { name: 'Memória!', hint: 'Repita a sequência de cores', bg: '#3657d6', sky: '#a9bcff' },
  contas: { name: 'Faz a conta!', hint: 'Quanto dá?', bg: '#2fae7a', sky: '#c4f5da' },
  corrida: { name: 'Corrida!', hint: 'Três voltas: chegue na frente', bg: '#4db8ff', sky: '#d8f3ff' },
};

// Tela de tutorial: objetivo, dica e comandos no PC e no celular.
const PUSH = { pc: [['← ↑ ↓ →', 'mexer'], ['Espaço', 'empurrar']], cel: [['Direcional', 'mexer'], ['EMPURRAR', 'dar um encontrão']] };
const MOVE = { pc: [['← ↑ ↓ →', 'mexer'], ['Mouse', 'ir até o cursor']], cel: [['Direcional', 'mexer'], ['Arraste o dedo', 'ir até ele']] }, PRESS = (o, cel) => ({ pc: [['Espaço', o], ['Clique', o]], cel: [[cel, o]] });
export const GUIDE = {
  desvia: { goal: 'Seja o último de pé.', tip: 'As sombras mostram onde vai cair. Empurre os outros para baixo de um piano!', ...PUSH },
  batata: { goal: 'Não esteja com a bomba quando ela explodir.', tip: 'Quando a bomba cair em você, aperte várias vezes para passar. Ninguém sabe a hora da explosão!', ...PRESS('passar a bomba', 'Botão PASSAR') },
  naoaperta: { goal: 'Seja o mais rápido a apertar quando aparecer JÁ! no botão verde.', tip: 'O jogo mente! Ignore as outras cores e frases. Apertou cedo, perdeu.', ...PRESS('apertar', 'Botão APERTAR') },
  pega: { goal: 'Pegue mais moedas que os outros.', tip: 'Moeda vale +1 e caveira vale -2. Quem leva empurrão derruba uma moeda.', ...PUSH },
  esmaga: { goal: 'Dê o máximo de marteladas na melancia.', tip: 'Passe do mínimo que aparece na tela, senão não vale.', ...PRESS('martelar sem parar', 'Botão MARTELAR') },
  pula: { goal: 'Seja o último a tropeçar.', tip: 'Pule quando o tronco ou a cerca estiver bem perto. Os obstáculos vão chegando mais juntos.', ...PRESS('pular', 'Botão PULAR') },
  equilibra: { goal: 'Seja o último com a pilha de pratos de pé.', tip: 'A pilha tomba para um lado? Empurre para o outro. As setas na tela ajudam.', pc: [['← →', 'equilibrar'], ['Mouse', 'lado da tela']], cel: [['Botões ◀ ▶', 'equilibrar']] },
  conta: { goal: 'Descubra quantos personagens pedidos estão na arena.', tip: 'Eles não param quietos e somem logo. Quem acerta mais rápido ganha mais.', pc: [['1 2 3 4', 'escolher'], ['Clique', 'na resposta']], cel: [['Toque', 'na resposta']] },
  acha: { goal: 'Ache o personagem diferente o máximo de vezes.', tip: 'Pode ser outro personagem, alguém de costas ou com chapéu. Errar trava você um instante.', pc: [['Clique', 'no diferente'], ['← ↑ ↓ → e Espaço', 'escolher']], cel: [['Toque', 'no diferente']] },
  mira: { goal: 'Jogue 3 tomates bem no meio do alvo.', tip: 'Aperte quando o alvo passar na linha tracejada. Precisa de 100 pontos no total.', ...PRESS('jogar o tomate', 'Botão JOGAR') },
  bandeiras: { goal: 'Acerte de que país é cada bandeira, o máximo que conseguir.', tip: 'Precisa de 3 acertos. Errar faz você perder tempo.', pc: [['1 2 3 4', 'escolher'], ['Clique', 'na resposta']], cel: [['Toque', 'na resposta']] },
  corcerta: { goal: 'Esteja na cor pedida quando o resto do chão cair.', tip: 'A placa gigante no fundo mostra a cor e o símbolo. Empurre quem quiser dividir a placa com você!', ...PUSH },
  batatinha: { goal: 'Chegue à linha de chegada primeiro.', tip: 'Quando o vigia olhar, solte na hora! Quem for visto correndo volta para trás.', pc: [['Segure Espaço', 'correr'], ['Solte', 'virar estátua']], cel: [['Segure CORRER', 'correr'], ['Solte', 'virar estátua']] },
  memoria: { goal: 'Decore as cores que acendem e repita na mesma ordem.', tip: 'A cada acerto, a sequência cresce. Precisa de 2 acertos.', pc: [['Clique', 'na cor'], ['1 2 3 4', 'escolher']], cel: [['Toque', 'na cor']] },
  contas: { goal: 'Acerte o máximo de contas que conseguir.', tip: 'Precisa de 3 acertos. Errar faz você perder tempo.', pc: [['1 2 3 4', 'escolher'], ['Clique', 'na resposta']], cel: [['Toque', 'na resposta']] },
  corrida: { goal: 'Complete 3 voltas e chegue na frente.', tip: 'O kart acelera sozinho. Segure a curva até sair faísca e solte para ganhar turbo. Pegue caixas de item e passe nas setas azuis. Na largada, aperte o item no finzinho da contagem.', pc: [['← →', 'virar (segure para derrapar)'], ['↓', 'frear'], ['Espaço', 'usar o item']], cel: [['Botões ◀ ▶', 'virar (segure para derrapar)'], ['FREIO', 'frear'], ['Botão do item', 'usar']] },
};
export const TOUCH = { desvia: ['anda', 'EMPURRAR'], pega: ['anda', 'EMPURRAR'], corcerta: ['anda', 'EMPURRAR'], equilibra: ['lados'], corrida: ['volante', 'freio'], pula: ['PULAR'], esmaga: ['MARTELAR'], batata: ['PASSAR'], naoaperta: ['APERTAR'], mira: ['JOGAR'], batatinha: ['CORRER'] };
export const MOD_TIP = { invertido: 'esquerda vira direita', girando: 'a câmera não para', gelo: 'você escorrega', gigante: 'tudo maior' };

const X = x => (x - FIELD.w / 2) / 100, Z = y => (y - FIELD.h / 2) / 100;
const ease = (dt, k = 12) => 1 - Math.exp(-dt * k);
const own = m => { m.userData.own = true; return m; };
const disc = (r, color, opacity = 1) => { const m = own(new T.Mesh(new T.CircleGeometry(r, 36), new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false, depthWrite: false }))); m.rotation.x = -Math.PI / 2; return m; };

export function sky(st, list = []) {
  const clouds = [[-9, 4, -9], [10, 5, -11], [-13, 1, -4], [13, 0, -2], [2, 7, -14]].map(([x, y, z], i) => { const c = prop('nuvem'); c.position.set(x, y, z); c.scale.setScalar(1 + i % 3 * .35); c.traverse(m => { m.castShadow = false; }); st.set.add(c); return [c, x, i]; });
  for (const [kind, x, z, s = 1, y = 0] of list) { const o = prop(kind); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = x * 3; st.set.add(o); }
  return t => clouds.forEach(([c, x, i]) => { c.position.x = x + Math.sin(t * .25 + i) * .8; });
}
// Fileira com você no meio e os outros dos lados.
function row(st, c, gap, z, scale, turn = 0) {
  const others = c.players.filter(p => p.id !== c.me.id), list = [c.me, ...others].map((p, i) => {
    const h = actor(p, c.me.id, scale); h.home = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * gap; h.root.position.set(h.home, 0, z); h.root.rotation.y = turn; st.set.add(h.root); return h;
  });
  return list;
}
const data = (c, h, g) => h.p.id === c.me.id ? g.snap() : c.peers[h.p.id];
const big = c => c.round.mods.includes('gigante');

// No celular em pé, a câmera chega mais perto e acompanha você para os lados: assim os personagens não ficam minúsculos.
function closer(st, acts, dt, { full = 11.2, w = 8.2 } = {}) {
  const b = st.canvas.parentNode, tall = b && b.clientHeight - st.under > b.clientWidth * .95, me = acts.find(h => h.mine)?.root.position, v = st.view; if (!me) return;
  const want = tall ? w : full, room = tall ? (full - 1.2 - w) / 2 : 0, x = Math.max(-room, Math.min(room, me.x * .8)); v.w += (want - v.w) * ease(dt, 4); v.at = [v.at[0] + (x - v.at[0]) * ease(dt, 5), v.at[1], v.at[2]];
}
// Gente andando livre: posição, altura, pose, empurrões, rastro e quedas. Cada jogo diz onde fica cada coordenada.
function movers(st, c, { scale = .62, px = X, pz = Z, base = () => 0, start = () => null } = {}) {
  const n = c.players.length, acts = c.players.map((p, i) => {
    const h = actor(p, c.me.id, scale), at = start(i, n) ?? { x: FIELD.w / 2 + (n > 1 ? Math.cos(i / n * 6.283) * 230 : 0), y: FIELD.h / 2 + (n > 1 ? Math.sin(i / n * 6.283) * 170 : 0) };
    h.root.position.set(px(at.x), 0, pz(at.y)); h.mine = p.id === c.me.id; h.was = 0; st.set.add(h.root); return h;
  });
  return {
    acts,
    // alguém levou um empurrão: estrelas e tremida
    hit({ to }) { const h = acts.find(h => h.p.color === to); if (!h) return; const o = h.root.position; st.burst(o.x, o.y + 1.1, o.z, ['#ffffff', '#ffd21f', '#ff7a1a'], 12, 4); if (h.mine) st.shake = Math.max(st.shake, .5); },
    walk(g, dt, { ko = true, poses } = {}) {
      for (const h of acts) {
        const d = data(c, h, g), o = h.root.position; if (!d) { h.pose(dt, 'idle'); continue; }
        const q = h.mine ? 1 : ease(dt, 12), dx = (px(h.mine ? g.p.x : d[0]) - o.x) * q, dz = (pz(h.mine ? g.p.y : d[1]) - o.z) * q, y = base(d, h) + (h.mine ? g.p.z : d[2]) / 100, state = d[3];
        o.x += dx; o.z += dz; o.y += (y - o.y) * (h.mine ? 1 : ease(dt, 18));
        const v = Math.hypot(dx, dz) / Math.max(dt, .001);
        if (v > .6 && state !== 2) { const a = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(a - h.root.rotation.y), Math.cos(a - h.root.rotation.y)); h.lean = (h.lean ?? 0) + (Math.max(-1, Math.min(1, turn * 1.5)) - (h.lean ?? 0)) * ease(dt, 9); h.root.rotation.y += turn * ease(dt, 16); }
        const out = state === 3; if (out && ko && !h.dead) { h.dead = true; st.burst(o.x, .6, o.z, ['#ffffff', '#ffd21f', '#ff3d5a'], 16); st.cheer = 1; }
        if (state === 1) { if (h.was !== 1) st.burst(o.x, .3, o.z, ['#ffffff', '#e8eefc'], 6, 2); h.root.scale.z = scale * 1.12; } else h.root.scale.z = scale;
        h.was = state; if (v > 1 && !out) st.trails?.emit(h.p.trail ?? 0, o.x, o.y + .35, o.z, dt, v);
        h.pose(dt, poses?.(h, d, v) ?? (out && ko ? 'ko' : state === 4 ? 'win' : state === 2 ? 'hurt' : state === 1 ? 'shove' : o.y - base(d, h) > .25 ? 'jump' : v > .6 ? 'run' : 'idle'), { speed: Math.min(1.2, .5 + v / 8), lean: h.lean });
      }
    },
  };
}
// Arena retangular de andar.
function field(st, c, colors, { scale = big(c) ? .78 : .62, decor = true, near = !['entrega', 'labirinto'].includes(c.round.game) } = {}) {
  const ice = c.round.mods.includes('gelo');
  if (colors) st.set.add(island(10, 7.6, ...(ice ? ['#d9f6ff', '#b5e6fa'] : colors)));
  const clouds = sky(st, decor ? [['arvore', -6.6, -4.6, 1.1], ['arvore', 6.7, -4.4, 1.3], ['palmeira', -6.8, 3.6], ['presente', 6.7, 3.4, 1.1]] : []), people = stands(st, { z: -6.4, w: 9.5, haze: INFO[c.round.game].sky, fog: .3 });
  st.look([0, .3, 0], [0, 1.2, 1], 11.2, 9.2);
  const m = movers(st, c, { scale });
  return { acts: m.acts, hit: m.hit, point(px, py) { const p = st.ground(px, py); return p && { x: p.x * 100 + FIELD.w / 2, y: p.z * 100 + FIELD.h / 2 }; }, walk(g, dt, ko) { clouds(st.t); people(dt); m.walk(g, dt, { ko }); if (near) closer(st, m.acts, dt); } };
}

const ARENAS = {
  desvia(st, c) {
    const f = field(st, c, ['#8be05a', '#75cf46']), live = new Map();
    return { point: f.point, hit: f.hit, update(g, dt) {
      f.walk(g, dt, true);
      for (const d of g.drops) {
        const on = g.t >= d.t && g.t < d.land + .55; let o = live.get(d);
        if (!on) { if (o) { st.set.remove(o.m, o.s, o.e); live.delete(d); } continue; }
        if (!o) {
          o = { m: prop(d.kind), s: disc(d.r / 100, '#1c1230', .45), e: own(new T.Mesh(new T.RingGeometry(d.r / 100 * .93, d.r / 100 * 1.06, 36), new T.MeshBasicMaterial({ color: '#ff2440', toneMapped: false }))) };
          o.m.scale.setScalar(d.r / 88); o.s.position.set(X(d.x), .035, Z(d.y)); o.e.position.set(X(d.x), .045, Z(d.y)); o.e.rotation.x = -Math.PI / 2; st.set.add(o.m, o.s, o.e); live.set(d, o);
        }
        const k = (g.t - d.t) / d.fall, h = d.kind === 'bigorna' ? .5 : .75;
        if (k < 1) { o.m.position.set(X(d.x), h + 13 * (1 - k * k), Z(d.y)); o.m.rotation.set(Math.sin(d.turn) * (1 - k), d.turn, Math.cos(d.turn) * (1 - k)); o.s.scale.setScalar(.25 + .75 * k); }
        else {
          if (!o.hit) { o.hit = true; st.set.remove(o.s, o.e); st.shake = Math.max(st.shake, .25); st.burst(X(d.x), .2, Z(d.y), ['#fff3c4', '#cfe8a0', '#ffffff'], 9, 3); c.sfx[{ vaca: 'moo', piano: 'piano', bigorna: 'anvil' }[d.kind] ?? 'thud'](); }
          const e = (g.t - d.land) / .55; o.m.position.y = h + Math.sin(Math.min(1, e * 2) * Math.PI) * .35; o.m.rotation.x = 0; o.m.rotation.z = 0; o.m.scale.setScalar(d.r / 88 * (e > .6 ? Math.max(.01, 1 - (e - .6) / .4) : 1));
        }
      }
      c.hud(g.dead ? 'ACHATADO!' : '', '', '#ff4b4b');
    } };
  },
  pega(st, c) {
    const f = field(st, c, ['#ffd98a', '#f7c766']), live = new Map();
    return { point: f.point, hit: f.hit, update(g, dt) {
      f.walk(g, dt, false);
      for (const i of g.items) {
        const on = g.t >= i.t && g.t < i.t + i.life && !i.got; let o = live.get(i);
        if (!on) { if (o) { if (i.got) { st.burst(o.position.x, .8, o.position.z, i.fake ? ['#8b5fd6', '#1c1230'] : ['#ffd21f', '#fff6c0'], 12); const l = label(i.fake ? '-2' : '+1', i.fake ? '#ff4b4b' : '#ffd21f', .9); l.position.copy(o.position); l.position.y = 2; l.userData.until = st.t + .6; st.set.add(l); } st.set.remove(o); live.delete(i); } continue; }
        if (!o) { o = prop(i.fake ? 'falsa' : 'moeda'); o.position.set(X(i.x), .6, Z(i.y)); st.set.add(o); live.set(i, o); }
        const a = g.t - i.t, left = i.life - a, s = Math.min(1, a * 6) * (left < .3 ? left / .3 : 1) * i.r / 44 * 1.15;
        o.scale.setScalar(Math.max(.01, s)); o.position.y = .62 + Math.sin(g.t * 4 + i.x) * .1; o.rotation.y = i.fake ? Math.sin(g.t * 3 + i.x) * .5 : g.t * 3 + i.x;
      }
      for (const l of [...st.set.children]) if (l.userData.until) { l.position.y += dt * 2; if (st.t > l.userData.until) { st.set.remove(l); l.material.map.dispose(); l.material.dispose(); } }
      c.hud(String(g.coins), g.coins === 1 ? 'moeda' : 'moedas', g.coins > 0 ? '#ffd21f' : '#ff9b9b');
    } };
  },
  pula(st, c) {
    const s = big(c) ? .86 : .7, gap = 1.5, n = c.players.length, wide = Math.max(5, n * gap + 1.2), acts = row(st, c, gap, 0, s, Math.PI), g0 = new T.Group();
    const mid = n % 2 ? 0 : gap / 2; // a fileira pode ter um a mais de um lado
    for (let i = 0; i < 9; i++) { const t = island(wide, 3, i % 2 ? '#ffe29a' : '#ffd576', i % 2 ? '#ffd98a' : '#ffcb63', { tile: 1.5 }); t.position.set(mid, 0, 6 - i * 3); g0.add(t); }
    for (let i = 0; i < 8; i++) { const p = prop(i % 3 ? 'palmeira' : 'arvore'); p.position.set(mid + (i % 2 ? 1 : -1) * (wide / 2 + 1), -.4, 6 - i * 3); g0.add(p); }
    st.set.add(g0); const clouds = sky(st), live = new Map(); st.look([mid, 1, -1.2], [0, .6, 1], Math.max(6, wide), 6.6);
    return { update(g, dt) {
      clouds(st.t); g0.position.z = (g.t * 6 * c.round.speed) % 6;
      for (const b of g.blocks) {
        const z = -(g.bx(b) - g.x) / 100, on = g.t >= b.t && z < 5; let o = live.get(b);
        if (!on) { if (o) { st.set.remove(o); live.delete(b); } continue; }
        if (!o) { const h = b.h / 100; o = b.kind === 'cacto' ? fence(wide - .3, h) : log(wide - .3, h / 2); o.userData.log = b.kind !== 'cacto'; o.traverse(m => own(m)); o.traverse(m => { if (m.material) m.userData.own = false; }); o.position.set(mid, h / 2, z); st.set.add(o); live.set(b, o); }
        o.position.z = z; o.scale.setScalar(Math.min(1, (g.t - b.t) * 5 + .05)); if (o.userData.log) o.rotation.x += dt * 9;
      }
      for (const h of acts) {
        const d = data(c, h, g), dead = d?.[1]; h.root.position.y += ((d ? d[0] / 100 : 0) * .85 - h.root.position.y) * (h.p.id === c.me.id ? 1 : ease(dt, 25));
        if (dead) { if (!h.dead) { h.dead = true; st.burst(h.root.position.x, .6, 0, ['#ffffff', '#ffd21f'], 14); } h.root.position.z = Math.min(2.4, h.root.position.z + dt * 6); h.root.position.y = 0; }
        h.pose(dt, dead ? 'ko' : d?.[0] > 5 ? 'jump' : 'run', { speed: 1.1 });
      }
      c.hud(g.dead ? 'TROPEÇOU!' : '', '', '#ff4b4b');
    } };
  },
  equilibra(st, c) {
    const s = big(c) ? .85 : .72, acts = row(st, c, 2.7, 0, s); const clouds = sky(st, [['presente', -4.2, -3.5, 1.2, -1], ['presente', 4.4, -3.8, 1, -1]]);
    for (const h of acts) {
      const base = island(2, 2, '#ffffff', '#ff8f8f', { round: true, side: '#d94a4a' }); base.position.x = h.home; st.set.add(base); h.tag.position.y = -.5; if (h.arrow) h.arrow.visible = false;
      h.pile = []; let at = new T.Group(); at.position.set(h.home, 2.52 * s, 0); st.set.add(at); h.stack = at;
      for (let i = 0; i < 8; i++) { const k = new T.Group(); k.position.y = i ? .19 : 0; const o = prop(i < 7 ? 'prato' : 'vaca'); if (i < 7) o.scale.setScalar((1 - i * .06) * (big(c) ? 1.15 : 1)); else { o.position.y = .45; o.scale.setScalar(.7); } k.add(o); at.add(k); h.pile.push([k, o]); at = k; }
    }
    st.look([0, 1.95, 0], [0, .22, 1], 5.4, 5.6);
    return { update(g, dt) {
      clouds(st.t);
      for (const h of acts) {
        const mine = h.p.id === c.me.id, d = data(c, h, g) ?? [0, 0], dead = d[1]; h.a = (h.a ?? 0) + ((mine ? g.a : d[0] / 100) - (h.a ?? 0)) * (mine ? 1 : ease(dt));
        if (dead && !h.dead) { h.dead = true; h.fall = h.pile.map(([, o], i) => { const w = new T.Vector3(); o.getWorldPosition(w); st.set.attach(o); return { o, v: new T.Vector3(Math.sign(h.a) * (1.5 + i * .4), 2 + i * .2, (Math.random() - .3) * 3), r: Math.random() * 9 }; }); st.burst(h.home + Math.sign(h.a), 1.5, 0, ['#ffffff', '#a9dcff'], 20); }
        if (h.fall) for (const f of h.fall) { f.v.y -= 12 * dt; f.o.position.addScaledVector(f.v, dt); f.o.rotation.x += f.r * dt; f.o.rotation.z += f.r * dt; }
        else { h.pile.forEach(([k]) => { k.rotation.z = -h.a * .2; }); h.stack.position.x = h.home + (mine ? g.push * .12 : 0); }
        h.root.position.x = h.home + (mine ? g.push * .12 : 0); h.pose(dt, dead ? 'ko' : 'hold');
      }
      const need = Math.abs(g.a) > .28 && !g.dead; c.hud(g.dead ? 'CRÁS!' : need ? (g.a > 0 ? '←' : '→') : '', '', '#ffd21f');
    } };
  },
  conta(st, c) {
    st.set.add(island(11.4, 9.4, '#c4ec5c', '#b2df45')); const clouds = sky(st, [['arvore', -7.2, -5, 1.2], ['arvore', 7.3, -5, 1.3]]); st.look([0, .5, 0], [0, 1.1, 1], 11.4, 9.6);
    let crowd = null, star = null;
    return { update(g, dt) {
      clouds(st.t); const { plural: name, fem } = HEROES[g.target];
      crowd ??= g.crowd.map(p => { const h = new Hero(p.kind); h.root.scale.setScalar(.66); st.set.add(h.root); return h; });
      g.crowd.forEach((p, i) => {
        const h = crowd[i], a = g.t * 1.5 + p.p, x = (p.x - 500) / 88 + Math.sin(a) * .55, z = (p.y - 700) / 100 + Math.cos(a * .8) * .4, out = Math.max(0, g.t - g.look);
        h.root.rotation.y = Math.sin(a * .7) * .9; h.root.position.set(x, out ? out * 14 : Math.abs(Math.sin(g.t * 5 + p.p)) * .25, z); h.root.visible = out < 1; if (h.root.visible) h.pose(dt, p.p > 4 ? 'win' : 'run', { speed: .8 });
      });
      if (g.asking && !star) { star = new Hero(g.target); star.root.scale.setScalar(1.7); star.root.position.z = -2.4; st.set.add(star.root); }
      star?.pose(dt, g.done ? (g.result().failed ? 'ko' : 'win') : 'idle');
      if (!g.asking) c.hud(`CONTE: ${name}`, '', '#ffd21f'); else c.hud(g.late ? 'DEMOROU!' : `${fem ? 'QUANTAS' : 'QUANTOS'} ${name}?`, g.done && !g.late ? `Eram ${g.right}` : '', '#ffffff');
      c.choices(g.asking ? g : null);
    } };
  },
  acha(st, c) {
    st.set.add(island(8.2, 8.6, '#ffc1e0', '#ffaed5')); const clouds = sky(st, [['presente', -5.6, -4.6], ['presente', 5.7, -4.5, 1.2]]); st.look([0, .7, 0], [0, 1.35, 1], 8.6, 10);
    const at = i => [(i % 4 - 1.5) * 1.95, (Math.floor(i / 4) - 1.5) * 2.1], pads = [], hits = [], sel = own(new T.Mesh(new T.RingGeometry(.82, .98, 36), new T.MeshBasicMaterial({ color: '#1c1230', toneMapped: false }))); sel.rotation.x = -Math.PI / 2; st.set.add(sel);
    for (let i = 0; i < 16; i++) { const [x, z] = at(i), p = disc(.8, '#ffffff'); p.position.set(x, .03, z); const b = own(new T.Mesh(new T.BoxGeometry(1.7, 1.9, 1.2), new T.MeshBasicMaterial())); b.position.set(x, .9, z); b.visible = false; b.updateMatrixWorld(); b.userData.i = i; st.set.add(p, b); pads.push(p); hits.push(b); }
    let board = null, list = [];
    return { pick: (px, py) => st.hit(px, py, hits)?.userData.i ?? -1, update(g, dt) {
      clouds(st.t);
      if (board !== g.board) {
        if (board) { const [x, z] = at(board.odd); st.burst(x, 1, z, ['#2fe04f', '#ffffff', '#ffd21f'], 16); }
        board = g.board; for (const h of list) st.set.remove(h.root);
        list = Array.from({ length: 16 }, (_, i) => { const odd = i === board.odd, h = new Hero(odd && board.type === 'boneco' ? board.other : board.base, odd && board.type === 'skin' ? board.skin : 0), [x, z] = at(i); h.root.position.set(x, 0, z); h.root.rotation.y = odd && board.type === 'costas' ? Math.PI : 0; h.size = big(c) ? .78 : .64; st.set.add(h.root); return h; });
      }
      list.forEach((h, i) => { h.root.scale.setScalar(h.size * (isCalm() ? 1 : Math.min(1, (g.t - g.since) * 6 + .2))); h.pose(dt, 'idle'); pads[i].material.color.set(i === g.wrong ? '#ff2440' : '#ffffff'); });
      sel.visible = g.keys; if (g.keys) { const [x, z] = at(g.sel); sel.position.set(x, .05, z); }
      c.hud(String(g.found), g.found < g.need ? `mínimo ${g.need}` : 'continua!', g.found >= g.need ? '#2fe04f' : '#ffffff');
    } };
  },
  naoaperta(st, c) {
    const R = big(c) ? 2.3 : 1.85; st.set.add(island(11, 11, '#a98bff', '#9674f5', { round: true, side: '#5a35c9' })); const clouds = sky(st);
    const base = own(new T.Mesh(new T.CylinderGeometry(R * 1.12, R * 1.25, .5, 48), new T.MeshStandardMaterial({ color: '#3a2f55', roughness: .5 }))), cap = own(new T.Mesh(new T.CylinderGeometry(R * .92, R, .6, 48), new T.MeshStandardMaterial({ color: '#ff3d4d', roughness: .3 })));
    base.position.y = .25; base.castShadow = base.receiveShadow = cap.castShadow = cap.receiveShadow = true; const top = new T.Group(); top.position.set(0, 0, .9); top.add(base, cap); st.set.add(top);
    const order = [c.me, ...c.players.filter(p => p.id !== c.me.id)], acts = order.map((p, i) => { const h = actor(p, c.me.id, .72), a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .42; h.root.position.set(Math.sin(a) * 3.9, 0, 1 - Math.cos(a) * 3.7); h.root.rotation.y = -a * .5; st.set.add(h.root); return h; });
    st.look([0, 1, -.4], [0, .62, 1], 8.6, 7.4); const COL = { vermelho: '#ff2f45', amarelo: '#ffc400', azul: '#2f8cff', roxo: '#d93dff', verde: '#16e03c' }; let went = false;
    return { update(g, dt) {
      clouds(st.t); const down = g.done && !g.late; cap.material.color.set(COL[g.sign.color]); cap.material.emissive.set(g.go ? '#0a7a1c' : '#000000'); cap.position.y += ((down ? .55 : .8) - cap.position.y) * ease(dt, 25);
      if (g.go && !went) { went = true; st.burst(0, 1.4, .9, ['#2fe04f', '#ffffff'], 26, 6); }
      for (const h of acts) { const d = data(c, h, g)?.[0]; if (d && !h.did) { h.did = d; if (d === 2) st.burst(h.root.position.x, 1.5, h.root.position.z, ['#ff3d5a', '#1c1230'], 14); } h.pose(dt, d === 1 ? 'win' : d === 2 ? 'ko' : 'idle'); }
      c.hud(g.early ? 'CEDO DEMAIS!' : g.late ? 'DORMIU!' : g.ms != null ? `${(g.ms / 1000).toFixed(2).replace('.', ',')} s` : g.sign.text, '', g.early || g.late ? '#ff4b4b' : g.go ? '#2fe04f' : '#ffffff');
    } };
  },
  esmaga(st, c) {
    const s = .8, acts = row(st, c, 2.7, -.75, s), clouds = sky(st, [['arvore', -5, -4.5, 1.2], ['arvore', 5.2, -4.5, 1.4]]); st.set.add(island(Math.max(12, c.players.length * 3 + 3), 6.4, '#ffe27a', '#ffd75c'));
    for (const h of acts) { h.melon = prop('melancia'); h.melon.position.set(h.home, 0, .75); st.set.add(h.melon); const b = prop('presente'); b.scale.set(1.5, .75, 1.1); b.position.set(h.home, 0, -.75); st.set.add(b); h.root.position.y = .6; const m = prop('martelo'); m.rotation.x = Math.PI; m.position.set(.2, -.55, .12); h.armR.add(m); h.n = 0; h.last = -9; }
    st.look([0, 1.5, 0], [0, .5, 1], 5.8, 5.4);
    return { update(g, dt) {
      clouds(st.t); const need = g.need, k0 = big(c) ? .75 : .62;
      for (const h of acts) {
        const mine = h.p.id === c.me.id, n = data(c, h, g)?.[0] ?? 0; if (n !== h.n) { h.last = st.t; if (mine || Math.random() < .5) st.burst(h.home, 1.4, 1.2, ['#ff4b5c', '#ff7a85', '#3fbf52'], mine ? 7 : 3, 4); if (mine) st.shake = Math.max(st.shake, .12); h.n = n; }
        const e = st.t - h.last, sq = Math.max(0, 1 - e * 7), grow = k0 * (1 + Math.min(.35, n / 130));
        if (g.done && n >= need) { if (!h.pop) { h.pop = true; h.melon.visible = false; st.burst(h.home, 1, 1.15, ['#ff4b5c', '#ff7a85', '#3fbf52', '#ffffff'], 40, 8); for (const q of [-1, 1]) { const f = prop('fatia'); f.scale.setScalar(.7); f.position.set(h.home + q * .7, .55, 1); f.rotation.set(-.3, q * .3, Math.PI + q * .3); st.set.add(f); } } }
        else { h.melon.scale.set(grow * (1 + sq * .2), grow * (1 - sq * .35), grow * (1 + sq * .2)); h.melon.rotation.z = Math.sin(st.t * 30) * .03 * Math.min(1, n / 20); }
        h.pose(dt, g.done ? (n >= need ? 'win' : 'ko') : n ? 'pound' : 'idle', { k: e });
      }
      c.hud(String(g.taps), g.taps >= need ? 'continua!' : `mínimo ${need}`, g.taps >= need ? '#2fe04f' : '#ffffff');
    } };
  },
  mira(st, c) {
    const n = c.players.length, s = .72, gap = 1.75, acts = row(st, c, gap, 2.6, s, Math.PI), clouds = sky(st, [['arvore', -6.8, -5.4, 1.4], ['arvore', 6.9, -5.6, 1.5]]);
    st.set.add(island(Math.max(11.5, n * gap + 2), 10.4, '#a9c0ff', '#98b1fb')); const k0 = big(c) ? 1.25 : 1, target = prop('alvo'); target.scale.setScalar(1.06 * k0); st.set.add(target);
    const rail = own(new T.Mesh(new T.BoxGeometry(10.5, .22, .5), new T.MeshStandardMaterial({ color: '#8a5a34' }))); rail.position.set(0, .15, -4.2); rail.castShadow = true; st.set.add(rail);
    for (let i = 0; i < 9; i++) { const d = own(new T.Mesh(new T.PlaneGeometry(.12, .36), new T.MeshBasicMaterial({ color: '#1c1230' }))); d.rotation.x = -Math.PI / 2; d.position.set(0, .04, 1.4 - i * .6); st.set.add(d); }
    const mark = prop('seta'); mark.scale.setScalar(1.6); st.set.add(mark); st.look([0, 1.3, -1.6], [0, .62, 1], 9.8, 7.4);
    const fly = []; let shots = 0;
    const toss = (h, x) => { const m = prop('tomate'); st.set.add(m); fly.push({ m, t: 0, from: new T.Vector3(h.root.position.x, 1.7, 2.2), to: new T.Vector3(x, 2.05 * k0, -4) }); h.toss = st.t; };
    return { update(g, dt) {
      clouds(st.t); target.position.set((g.x - 500) / 100, 2.05 * k0, -4.2); mark.position.set(0, 4.1 * k0 + Math.sin(st.t * 6) * .12, -4.1);
      if (g.shots.length > shots) { shots = g.shots.length; toss(acts[0], 0); }
      for (const h of acts.slice(1)) { const d = c.peers[h.p.id]; if (d && d[0] > (h.n ?? 0)) { h.n = d[0]; toss(h, h.home * .6); } }
      for (const f of [...fly]) { f.t += dt * 3.6; const k = Math.min(1, f.t); f.m.position.lerpVectors(f.from, f.to, k); f.m.position.y += Math.sin(k * Math.PI) * 1.2; f.m.rotation.x += dt * 14; if (k === 1) { st.set.remove(f.m); fly.splice(fly.indexOf(f), 1); st.burst(f.to.x, f.to.y, -3.8, ['#ff3d34', '#ff7a6b'], 14, 3); } }
      for (const h of acts) { const e = st.t - (h.toss ?? -9), last = h.p.id === c.me.id && g.wait > 0 && g.wait < .45; h.pose(dt, e < .4 ? 'throw' : last && g.shots.at(-1) ? 'win' : 'idle', { k: e }); }
      const w = g.wait > 0 && g.wait < .5, v = g.shots.at(-1); c.hud(w ? (v ? `+${v}` : 'ERROU!') : String(g.total), w ? '' : `${3 - g.shots.length} ${3 - g.shots.length === 1 ? 'tomate' : 'tomates'}, mínimo ${g.need}`, w ? '#ffd21f' : g.total >= g.need ? '#2fe04f' : '#ffffff');
    } };
  },
  batata(st, c) {
    const list = [...c.players]; if (list.length < 2) list.push({ id: 'robo-bomba', name: 'Robô', avatar: 2, color: 7 });
    const n = list.length, R = Math.max(2.3, n * .52), k0 = big(c) ? 1.3 : 1; st.set.add(island(R * 2 + 2.6, 0, '#ffb35c', '#ffa244', { round: true, side: '#a8501a' })); const clouds = sky(st);
    const mine = list.findIndex(p => p.id === c.me.id), acts = list.map((p, i) => { const h = actor(p, c.me.id, .74 * (k0 > 1 ? 1.1 : 1)), a = (i - mine) / n * Math.PI * 2; h.root.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); h.root.rotation.y = n > 2 || a ? Math.atan2(-Math.sin(a) * .7, 1 - Math.cos(a) * .55) : 0; st.set.add(h.root); return h; });
    const bomb = prop('bomba'), spark = prop('faisca'); spark.position.set(.17, .9, 0); bomb.add(spark); bomb.visible = false; st.set.add(bomb); st.look([0, 1.1, 0], [0, .72, 1], R * 2 + 2.4, R * 2 + 3); let from = null, holder = null, k = 1;
    return { update(g, dt) {
      clouds(st.t); const h = acts.find(a => a.p.id === g.holder), left = id => c.players.find(p => p.id === id)?.gone;
      if (h && holder !== h) { from = holder ? bomb.position.clone() : null; holder = h; k = from ? 0 : 1; }
      if (h && g.boom == null) { bomb.visible = true; k = Math.min(1, k + dt * 5); const to = h.root.position.clone(); to.y = 2.95; if (from && k < 1) { bomb.position.lerpVectors(from, to, k); bomb.position.y += Math.sin(k * Math.PI) * 1.4; } else bomb.position.copy(to); const p = 1 + Math.sin(g.t * (5 + g.t)) * .1; bomb.scale.setScalar(p * k0); bomb.rotation.y += dt * 2; spark.scale.setScalar(.8 + Math.random() * .6); spark.rotation.x += dt * 20; }
      if (g.boom != null && bomb.visible) { bomb.visible = false; const b = acts.find(a => a.p.id === g.boom); if (b) { const o = b.root.position; st.burst(o.x, 1.8, o.z, ['#ff3d1f', '#ffd21f', '#3a2f3a', '#ffffff'], 90, 9); b.burn(); } st.shake = 1.3; }
      for (const a of acts) { const has = a.p.id === g.holder; a.root.visible = !left(a.p.id); a.tag.visible = g.boom != null || !has; if (a.arrow) a.arrow.visible = !has; a.pose(dt, g.boom != null ? (a.p.id === g.boom ? 'ko' : 'win') : has && k === 1 ? 'hold' : 'idle'); }
      const me = g.holder === c.me.id; c.hud(g.boom != null ? 'BUUUM!' : me ? (g.taps >= g.need ? 'PASSOU!' : `APERTA ${g.need - g.taps}x`) : '', '', me && g.boom == null ? '#ffd21f' : '#ffffff', me && g.boom == null);
    } };
  },
};
ARENAS.corrida = race;
const flags = new Map();
export function flagImage(code) { if (!flags.has(code)) { const i = new Image(); i.src = `vendor/flags/${code}.svg`; flags.set(code, i); } return flags.get(code); }
const board = draw => (st, c) => {
  const acts = c.players.map((p, i) => { const h = actor(p, c.me.id, .7), k = i % 2 ? 1 : -1; h.root.position.set(k * (3.3 + Math.floor(i / 2) * 1.35), 0, .8 - Math.floor(i / 2) * .5); h.root.rotation.y = -k * .45; st.set.add(h.root); h.n = 0; h.at = -9; return h; });
  st.set.add(island(Math.max(10, c.players.length * 1.4 + 5), 6.5, '#8be0b0', '#79d3a0')); const clouds = sky(st, [['arvore', -5.6, -2.8, 1.2, -.2], ['arvore', 5.7, -2.8, 1.3, -.2]]);
  const pole = own(new T.Mesh(new T.CylinderGeometry(.09, .11, 6.4, 16), new T.MeshStandardMaterial({ color: '#e9ecf5', roughness: .3 }))); pole.position.set(-2.35, 3.2, -1); pole.castShadow = true; const knob = own(new T.Mesh(new T.SphereGeometry(.2, 16, 12), new T.MeshStandardMaterial({ color: '#ffc21a', roughness: .3 }))); knob.position.set(-2.35, 6.5, -1);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384; const x = cv.getContext('2d'), map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace;
  const cloth = own(new T.Mesh(new T.PlaneGeometry(4.6, 3.45, 24, 8), new T.MeshBasicMaterial({ map, side: T.DoubleSide, toneMapped: false }))), pos = cloth.geometry.attributes.position, base = Float32Array.from(pos.array); cloth.position.set(.02, 4.55, -1); st.set.add(pole, knob, cloth);
  st.look([0, 3, 0], [0, .12, 1], 7.4, 7.6); let shown = null;
  return { update(g, dt) {
    clouds(st.t); if (shown !== g.q) { cloth.visible = false; if (draw(g, x, c)) { shown = g.q; cloth.visible = true; map.needsUpdate = true; } }
    for (let i = 0; i < pos.count; i++) { const u = (base[i * 3] + 2.3) / 4.6; pos.setZ(i, Math.sin(u * 7 - st.t * (isCalm() ? 1 : 5)) * .16 * u); pos.setY(i, base[i * 3 + 1] - u * u * .12); } pos.needsUpdate = true;
    for (const h of acts) { const n = data(c, h, g)?.[0] ?? 0; if (n > h.n) { h.n = n; h.at = st.t; st.burst(h.root.position.x, 2, h.root.position.z, ['#2fe04f', '#ffffff', '#ffd21f'], 10); } h.pose(dt, st.t - h.at < .7 ? 'win' : h.p.id === c.me.id && g.stun > .4 ? 'ko' : 'idle'); }
    c.hud(String(g.found), g.found < g.need ? `mínimo ${g.need}` : 'continua!', g.found >= g.need ? '#2fe04f' : '#ffffff'); c.choices(g);
  } };
};
ARENAS.bandeiras = board((g, x) => {
  const img = flagImage(g.q.code); flagImage(g.codes[(g.codes.indexOf(g.q.code) + 1) % g.codes.length]); // já busca a próxima
  if (!img.complete || !img.naturalWidth) return false;
  x.clearRect(0, 0, 512, 384); x.drawImage(img, 0, 0, 512, 384); x.strokeStyle = '#1c123055'; x.lineWidth = 4; x.strokeRect(2, 2, 508, 380); return true;
});
ARENAS.contas = board((g, x) => {
  x.fillStyle = '#1f5a44'; x.fillRect(0, 0, 512, 384); x.strokeStyle = '#c98a4a'; x.lineWidth = 26; x.strokeRect(13, 13, 486, 358);
  x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '130px "Lilita One", "Arial Black", sans-serif'; x.fillText(g.q.text, 256, 165, 440); x.fillStyle = '#ffe27a'; x.font = '84px "Lilita One", "Arial Black", sans-serif'; x.fillText('= ?', 256, 295); return true;
});
const PAINT = ['#ff3d4d', '#2f7dff', '#ffcf1a', '#22c94a', '#b04dff', '#ffffff'];
// Placa com cor e símbolo, para dar para jogar mesmo sem distinguir as cores.
function tileMat(i) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = PAINT[i]; x.fillRect(0, 0, 128, 128); x.fillStyle = x.strokeStyle = '#1c1230aa'; x.lineWidth = 13; x.beginPath();
  if (i === 0) x.arc(64, 64, 30, 0, 7); if (i === 1) x.rect(38, 38, 52, 52); if (i === 2) { x.moveTo(64, 30); x.lineTo(98, 92); x.lineTo(30, 92); x.closePath(); }
  if (i === 3) for (let k = 0; k < 10; k++) { const r = k % 2 ? 16 : 38, a = k * Math.PI / 5 - Math.PI / 2; x.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r); }
  if (i === 4) { x.moveTo(36, 36); x.lineTo(92, 92); x.moveTo(92, 36); x.lineTo(36, 92); x.stroke(); } else if (i === 5) { x.arc(64, 64, 28, 0, 7); x.stroke(); } else x.fill();
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; return new T.MeshStandardMaterial({ map, roughness: .55 });
}
let paints, slab, signBox;
ARENAS.corcerta = (st, c) => {
  const f = field(st, c, null), mats = paints ??= PAINT.map((_, i) => tileMat(i)), geo = slab ??= new T.BoxGeometry(1.94, .4, 1.84), tiles = [];
  for (let i = 0; i < 20; i++) { const m = new T.Mesh(geo, mats[0]); m.position.set((i % 5 - 2) * 2, -.2, (Math.floor(i / 5) - 1.5) * 1.9); m.receiveShadow = m.castShadow = true; st.set.add(m); tiles.push(m); }
  const sign = new T.Mesh(signBox ??= new T.BoxGeometry(2.6, 2.6, .3), mats[0]); sign.position.set(0, 2.2, -5.6); st.set.add(sign); st.look([0, .5, -.6], [0, 1.05, 1], 11.2, 10); let wave = null;
  return { point: f.point, hit: f.hit, update(g, dt) {
    f.walk(g, dt, true); const w = g.wave, left = w.drop - g.t;
    if (w !== wave) { wave = w; tiles.forEach((m, i) => { m.material = mats[w.tiles[i]]; }); sign.material = mats[w.target]; sign.scale.setScalar(.2); c.sfx.tick?.(); }
    sign.scale.setScalar(sign.scale.x + (1 - sign.scale.x) * ease(dt, 10)); sign.rotation.y = Math.sin(st.t * 2) * .25;
    tiles.forEach((m, i) => { const bad = w.tiles[i] !== w.target, fall = bad && g.t >= w.drop && g.t < w.end + .1; if (fall) { if (m.position.y > -.3) c.sfx.thud(); m.position.y -= dt * (4 - m.position.y * 5); m.visible = m.position.y > -14; } else { m.visible = true; m.position.y += (-.2 - m.position.y) * ease(dt, 14); } m.position.x = (i % 5 - 2) * 2 + (bad && left < .6 && left > 0 && !isCalm() ? Math.sin(st.t * 60 + i) * .05 : 0); });
    for (const h of f.acts) if (h.dead) { h.root.position.y -= dt * 11; h.root.visible = h.root.position.y > -14; }
    c.hud(g.dead ? 'CAIU!' : g.t >= w.drop ? 'UFA!' : TILE_COLORS[w.target], '', g.dead ? '#ff4b4b' : g.t >= w.drop ? '#2fe04f' : PAINT[w.target]);
  } };
};
ARENAS.batatinha = (st, c) => {
  const n = c.players.length, gap = 1.25, wide = Math.max(6.4, n * gap + 1.4), acts = row(st, c, gap, 4, .62, Math.PI), clouds = sky(st, [['arvore', -wide / 2 - 1.2, -4, 1.4], ['arvore', wide / 2 + 1.2, -4.4, 1.5], ['palmeira', -wide / 2 - 1.2, 1.5, 1.2], ['palmeira', wide / 2 + 1.2, 1.8, 1.2]]);
  st.set.add(island(wide, 13, '#f7d27c', '#efc465')); const line = own(new T.Mesh(new T.PlaneGeometry(wide, .45), new T.MeshBasicMaterial({ color: '#ff3d5a', toneMapped: false }))); line.rotation.x = -Math.PI / 2; line.position.set(0, .04, -4); st.set.add(line);
  const boss = new Hero((c.me.avatar + 2 + c.round.n) % HEROES.length), eye = own(new T.Mesh(new T.CircleGeometry(3.2, 40), new T.MeshBasicMaterial({ color: '#ff2440', transparent: true, opacity: .35, depthWrite: false, toneMapped: false }))); boss.root.scale.setScalar(1.45); boss.root.position.z = -5.7; eye.rotation.x = -Math.PI / 2; eye.position.set(0, .05, -5.4); st.set.add(boss.root, eye);
  st.look([0, 1, -.8], [0, .8, 1], Math.max(7.4, wide), 12); let was = false;
  return { update(g, dt) {
    clouds(st.t); const see = g.watch, warn = g.warn; if (see && !was) st.shake = .25; was = see; eye.visible = see;
    const to = see ? 0 : warn ? 1.9 : Math.PI; boss.root.rotation.y += (to - boss.root.rotation.y) * ease(dt, see ? 24 : 9); boss.pose(dt, see ? 'idle' : 'hold');
    for (const h of acts) { const d = data(c, h, g) ?? [0, 0], mine = h.p.id === c.me.id, z = 4 - d[0] / 10 * .08, o = h.root.position, dz = z - o.z; o.z += dz * (mine ? 1 : ease(dt, 11)); const moving = mine ? g.v > 1.5 && !g.done : Math.abs(dz) > .05; h.pose(dt, d[1] === 2 ? 'win' : d[1] === 1 ? 'ko' : moving ? 'run' : 'idle'); if (d[1] === 1 && !h.seen) st.burst(o.x, 1.4, o.z, ['#ff3d5a', '#ffffff'], 14); h.seen = d[1] === 1; }
    c.hud(g.finish != null ? 'CHEGOU!' : g.t < g.caught + .9 ? 'FOI VISTO!' : see ? 'PAROU!' : warn ? '1, 2, 3!' : 'CORRE!', '', see || g.t < g.caught + .9 ? '#ff4b4b' : warn ? '#ffd21f' : '#2fe04f');
  } };
};
ARENAS.memoria = (st, c) => {
  st.set.add(island(9, 8.4, '#6f8cff', '#5f7cf2', { side: '#26389a' })); const clouds = sky(st, [['presente', -5.7, -4], ['presente', 5.7, -4]]), DARK = ['#a51f2f', '#1a4aa8', '#b08a0a', '#12802c'], pads = [], hits = [];
  for (let i = 0; i < 4; i++) { const m = own(new T.Mesh(new T.RoundedBoxGeometry(3, .55, 2.5, 3, .2), new T.MeshStandardMaterial({ color: DARK[i], roughness: .35 }))); m.position.set((i % 2 - .5) * 3.4, .25, (Math.floor(i / 2) - .5) * 2.9 + .8); m.receiveShadow = m.castShadow = true; const s = label(String(i + 1), '#ffffff', .9); s.position.set(m.position.x, .9, m.position.z); st.set.add(m, s); m.updateMatrixWorld(); m.userData.i = i; pads.push(m); hits.push(m); }
  const n = c.players.length, acts = c.players.map((p, i) => { const h = actor(p, c.me.id, .62); h.root.position.set((i - (n - 1) / 2) * Math.min(1.5, 9 / n), 0, -3.2); st.set.add(h.root); h.n = 0; h.at = -9; return h; });
  st.look([0, .7, 0], [0, 1.2, 1], 9.2, 9.6);
  return { pick: (px, py) => st.hit(px, py, hits)?.userData.i ?? -1, update(g, dt) {
    clouds(st.t); const hit = g.t - g.pressAt < .22 ? g.press : -1, bad = g.t - g.wrong < .8;
    pads.forEach((m, i) => { const on = g.lit === i || hit === i; m.material.color.set(on ? PAINT[i] : DARK[i]); m.material.emissive.set(on ? PAINT[i] : g.keys && g.sel === i ? '#333366' : '#000000'); m.material.emissiveIntensity = on ? .75 : 1; m.position.y += ((hit === i ? .08 : g.lit === i ? .42 : .25) - m.position.y) * ease(dt, 25); });
    for (const h of acts) { const v = data(c, h, g)?.[0] ?? 0; if (v > h.n) { h.n = v; h.at = st.t; st.burst(h.root.position.x, 1.8, h.root.position.z, ['#2fe04f', '#ffffff', '#ffd21f'], 10); } h.pose(dt, st.t - h.at < .8 ? 'win' : bad && h.p.id === c.me.id ? 'ko' : 'idle'); }
    c.hud(bad ? 'ERROU!' : g.showing ? 'OLHA...' : 'REPETE!', `${g.found} ${g.found === 1 ? 'acerto' : 'acertos'}, mínimo ${g.need}`, bad ? '#ff4b4b' : g.showing ? '#ffd21f' : '#2fe04f');
  } };
};
// Junta os minigames de arenas2.js ao catálogo.
const kit = { sky, row, field, movers, closer, data, ease, own, disc, X, Z, board, MOVE, PUSH, PRESS };
export const MORE = { ...install(kit), ...installBrawl(kit) };
for (const [k, g] of Object.entries(MORE)) { INFO[k] = g; GUIDE[k] = { goal: g.goal, tip: g.tip, ...g.keys }; if (g.touch) TOUCH[k] = g.touch; ARENAS[k] = g.arena; }
export const ROULETTE = Object.keys(INFO).filter(g => g !== 'corrida');
export const MOD_INFO = {
  invertido: { name: 'Controles invertidos', games: ['desvia', 'pega', 'corcerta', 'equilibra', 'bolas', 'entrega', 'labirinto'] },
  girando: { name: 'Câmera maluca', games: ROULETTE },
  gelo: { name: 'Gelo no chão', games: ['desvia', 'pega', 'corcerta', 'bolas', 'entrega'] },
  gigante: { name: 'Tudo gigante', games: ['desvia', 'pega', 'batata', 'naoaperta', 'esmaga', 'pula', 'equilibra', 'acha', 'mira', 'bolas', 'entrega'] },
};
// Onde fica a plateia nos jogos que não têm a própria
const SEATS = { batata: { z: -7.4, w: 11 }, naoaperta: { z: -6.6, w: 11, rows: 4 }, esmaga: { z: -4.6, w: 13, rows: 4 }, equilibra: { z: -4.8, w: 14, rows: 5, y: -.6 }, conta: { z: -6.6 }, acha: { z: -6.2 }, mira: { z: -6.4, w: 13, rows: 4 }, bandeiras: { z: -3.4, w: 15, rows: 4 }, contas: { z: -3.4, w: 15, rows: 4 }, cortrocada: { z: -3.4, w: 15, rows: 4 }, letra: { z: -3.4, w: 15, rows: 4 }, memoria: { z: -6, w: 11 }, copos: { z: -4.8, w: 12, rows: 4 }, danca: { z: -5, w: 14, rows: 5 }, crono: { z: -4, w: 14, rows: 5 }, balao: { z: -4, w: 14, rows: 4 }, giragira: { z: -7.4, w: 12 }, pescaria: { z: -5.4, w: 14, rows: 4 }, batatinha: { z: -9.5, w: 11, rows: 4 } };
const COLOR = ['#7f6bff', '#ff6fae', '#ffb13d', '#3dbdff', '#ff5a6e'];
export function openArena(st, ctx) {
  st.clear(); st.sway = ctx.round.mods.includes('girando'); const game = ctx.round.game, a = ARENAS[game](st, ctx), seat = SEATS[game]; if (!seat) return a;
  const people = stands(st, { color: COLOR[game.length % 5], haze: INFO[game].sky, ...seat }), update = a.update; a.update = (g, dt) => { people(dt); update.call(a, g, dt); }; return a;
}

