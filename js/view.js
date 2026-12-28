// Desenha cada minigame a partir do estado criado em games.js.
import { W, H } from './games.js';
import { buddy, thing, star, word, INK, shape } from './art.js';

export const INFO = {
  desvia: { name: 'Desvia!', hint: 'Mexa para os lados e fuja do que cai', bg: '#38b6ff', dark: '#1f9be6' },
  batata: { name: 'Batata-bomba!', hint: 'Pegou a bomba? Aperte rápido para passar', bg: '#ff7a1a', dark: '#e8660a' },
  naoaperta: { name: 'Não aperta!', hint: 'Só aperte quando o botão ficar VERDE', bg: '#7a4dff', dark: '#6839f0' },
  pega: { name: 'Pega tudo!', hint: 'Pegue as moedas e fuja das caveiras', bg: '#12b886', dark: '#0ea577' },
  esmaga: { name: 'Esmaga!', hint: 'Aperte o mais rápido que conseguir', bg: '#ffcc12', dark: '#f5b800' },
  pula: { name: 'Pula!', hint: 'Aperte para pular os obstáculos', bg: '#19cfd6', dark: '#0fbac2' },
  equilibra: { name: 'Equilibra!', hint: 'Segure para o lado contrário da queda', bg: '#ff6b6b', dark: '#f25555' },
  conta: { name: 'Conta aí!', hint: 'Conte só os bonecos pedidos', bg: '#a6dc2e', dark: '#95cc1c' },
  acha: { name: 'Acha o diferente!', hint: 'Toque no boneco que não combina', bg: '#ff93cb', dark: '#fb7fbf' },
  mira: { name: 'Na mosca!', hint: 'Aperte quando o alvo estiver no meio', bg: '#7f9bff', dark: '#6b89f7' },
};
export const MOD_INFO = {
  invertido: { name: 'Controles invertidos', games: ['desvia', 'pega', 'equilibra'] },
  girando: { name: 'Tela girando', games: Object.keys(INFO) },
  gelo: { name: 'Gelo no chão', games: ['desvia', 'pega'] },
  gigante: { name: 'Tudo gigante', games: Object.keys(INFO) },
};
const COLORS = { vermelho: '#ff4b4b', amarelo: '#ffd21f', azul: '#38b6ff', roxo: '#e05cff', verde: '#2fe04f' };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const isCalm = () => calm.matches;

// Encaixa o mundo na tela. A mesma conta serve para desenhar e para ler o dedo.
export function fit(w, h, mods, t) {
  const spin = mods.includes('girando');
  const tilt = spin ? (isCalm() ? 0.06 : 0.26) : 0, co = Math.cos(tilt), si = Math.sin(tilt);
  const angle = Math.sin(t * 1.3) * tilt;
  // reserva espaço para a inclinação máxima, sem cortar as bordas
  const s = Math.min(w / (W * co + H * si), h / (H * co + W * si));
  return { s, angle, cx: w / 2, cy: h / 2 };
}
export function toWorld(v, x, y) {
  const dx = x - v.cx, dy = y - v.cy, c = Math.cos(-v.angle), s = Math.sin(-v.angle);
  return { x: (dx * c - dy * s) / v.s + W / 2, y: (dx * s + dy * c) / v.s + H / 2 };
}

export function drawGame(c, w, h, g, round, me, players) {
  const info = INFO[round.game], v = fit(w, h, round.mods, g.t);
  c.fillStyle = info.bg; c.fillRect(0, 0, w, h);
  c.save(); c.translate(v.cx, v.cy);
  if (!isCalm()) { const sh = shake(g); c.translate(Math.sin(g.t * 90) * sh, Math.cos(g.t * 77) * sh); }
  c.rotate(v.angle); c.scale(v.s, v.s); c.translate(-W / 2, -H / 2);
  c.fillStyle = info.dark; c.beginPath(); c.roundRect(0, 0, W, H, 40); c.fill();
  c.save(); c.beginPath(); c.roundRect(0, 0, W, H, 40); c.clip();
  VIEWS[round.game](c, g, round, me, players);
  c.restore();
  c.lineWidth = 12; c.strokeStyle = INK; c.beginPath(); c.roundRect(0, 0, W, H, 40); c.stroke();
  c.restore();
}
function shake(g) {
  if (g.dead) return 0;
  if (g.boom != null) return Math.max(0, 14 - (g.t - g.boomAt) * 14);
  if (g.lastTap >= 0) return g.t - g.lastTap < .08 ? 5 : 0;
  return 0;
}
function floor(c, round, y) {
  c.fillStyle = round.mods.includes('gelo') ? '#dff6ff' : '#6fd24a'; c.fillRect(0, y, W, H - y);
  c.fillStyle = INK; c.fillRect(0, y - 5, W, 10);
}
const VIEWS = {
  desvia(c, g, round, me) {
    c.fillStyle = '#ffffff66';
    for (const [x, y, r] of [[180, 220, 70], [260, 240, 90], [760, 420, 80], [840, 400, 60], [420, 660, 60]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    floor(c, round, H - 66);
    for (const d of g.drops) {
      if (g.t < d.t) break;
      const y = g.y(d); if (y > H + 150) continue;
      c.fillStyle = '#1c123033'; c.beginPath(); c.ellipse(d.x, H - 50, d.r * Math.max(.2, y / H), 14, 0, 0, 7); c.fill();
      thing(c, d.kind, d.x, y, d.r, Math.sin(g.t * 3 + d.spin * 3) * .25);
    }
    const p = g.p;
    buddy(c, p.x, p.y, p.r * 1.1, me.avatar, { skin: me.skin, mood: g.dead ? 'tonto' : 'panico', squash: g.dead ? .55 : 0, tilt: g.dead ? 0 : p.vx / 3500, look: Math.sign(p.vx) });
    if (g.dead) word(c, 'ACHATADO!', W / 2, H * .4, 150, '#ff4b4b');
  },
  pega(c, g, round, me) {
    if (round.mods.includes('gelo')) { c.fillStyle = '#bfeeff'; c.fillRect(0, 0, W, H); }
    c.fillStyle = '#ffffff1f'; for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) if ((x + y) % 2) c.fillRect(x * 200, y * 200, 200, 200);
    for (const i of g.items) {
      if (i.got && g.t - i.got < .5) word(c, i.fake ? '-2' : '+1', i.x, i.y - (g.t - i.got) * 160, 80, i.fake ? '#ff4b4b' : '#fff');
      if (!g.live(i)) continue;
      const age = g.t - i.t, left = i.life - age;
      const pop = Math.min(1, age * 6) * (left < .3 ? left / .3 : 1);
      c.globalAlpha = i.fake && age < .4 ? .5 : 1;
      thing(c, i.fake ? 'falsa' : 'moeda', i.x, i.y, i.r * Math.max(.05, pop), Math.sin(g.t * 4 + i.x) * .15);
      c.globalAlpha = 1;
    }
    buddy(c, g.p.x, g.p.y, g.p.r * 1.1, me.avatar, { skin: me.skin, tilt: g.p.vx / 3500, look: Math.sign(g.p.vx) });
    word(c, String(g.coins), W / 2, 90, 130, g.coins > 0 ? '#ffd21f' : '#ff9b9b');
  },
  naoaperta(c, g, round, me) {
    const s = g.sign, r = g.big ? 400 : 310, down = g.done && !g.late;
    const x = W / 2, y = H * .56;
    shape(c, '#33284d', c => c.ellipse(x, y + 70, r * 1.18, r * .95, 0, 0, 7), 12);
    shape(c, '#1c1230', c => c.ellipse(x, y + 40, r, r * .8, 0, 0, 7), 12);
    shape(c, COLORS[s.color], c => c.ellipse(x, y - (down ? -20 : 25), r, r * .8, 0, 0, 7), 12);
    if (g.go && !g.done) star(c, x, y - 25, r * .72 + Math.sin(g.t * 30) * 8, '#fff', 12, g.t);
    word(c, s.text, x, y - (down ? -20 : 25), g.go ? 200 : 125, g.go ? '#2fe04f' : '#fff', r * 1.75);
    buddy(c, x, 150, 95, me.avatar, { skin: me.skin, mood: g.early || g.late ? 'tonto' : g.ms != null ? 'feliz' : 'panico' });
    if (g.early) word(c, 'CEDO DEMAIS!', x, 1080, 140, '#ff4b4b');
    if (g.late) word(c, 'DORMIU!', x, 1080, 160, '#ffd21f');
    if (g.ms != null) word(c, `${(g.ms / 1000).toFixed(2).replace('.', ',')} s`, x, 1080, 160);
  },
  esmaga(c, g, round, me) {
    const hit = g.t - g.lastTap < .09 && g.lastTap >= 0, ok = g.taps >= g.need, r = (g.big ? 330 : 260) * (1 + Math.min(.25, g.taps / 200));
    c.save(); c.translate(W / 2, 720); c.scale(hit ? 1.15 : 1, hit ? .72 : 1); thing(c, 'melancia', 0, 0, r, Math.sin(g.t * 20) * .04 * Math.min(1, g.taps / 20)); c.restore();
    c.strokeStyle = '#ff4b4b'; c.lineWidth = 14; c.lineCap = 'round';
    for (let i = 0; i < Math.min(14, g.taps / 2.5); i++) { const a = i * 2.4; c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * 40, 720 + Math.sin(a) * 30); c.lineTo(W / 2 + Math.cos(a + .3) * r * .5, 720 + Math.sin(a + .3) * r * .4); c.lineTo(W / 2 + Math.cos(a) * r * .8, 720 + Math.sin(a) * r * .65); c.stroke(); }
    if (hit) star(c, W / 2 - 180, 560, 90, '#fff', 8, g.taps);
    buddy(c, W / 2, hit ? 720 - r * .72 : 420, 95, me.avatar, { skin: me.skin, squash: hit ? .3 : 0, mood: ok ? 'feliz' : 'panico' });
    word(c, String(g.taps), W / 2, 150, 210, ok ? '#2fe04f' : '#fff');
    word(c, ok ? 'CONTINUA!' : `MÍNIMO ${g.need}`, W / 2, 1110, 90);
  },
  batata(c, g, round, me, players) {
    const list = [...players]; if (g.holder && !list.some(p => p.id === g.holder)) list.push({ id: g.holder, name: 'Robô', avatar: 4 });
    const R = 370, cy = 600, mine = g.holder === me.id && g.boom == null;
    if (mine) { c.fillStyle = `rgba(255,40,60,${.45 + Math.sin(g.t * 18) * (isCalm() ? 0 : .2)})`; c.fillRect(0, 0, W, H); }
    const at = i => { const a = -Math.PI / 2 + i / list.length * Math.PI * 2; return [W / 2 + Math.cos(a) * R, cy + Math.sin(a) * R]; };
    list.forEach((p, i) => {
      const [x, y] = at(i), has = p.id === g.holder, dead = g.boom === p.id, r = g.big ? 98 : 78;
      c.globalAlpha = p.gone ? .3 : 1;
      buddy(c, x, y, r * (has ? 1.15 : 1), p.avatar, { skin: p.skin, mood: dead ? 'tonto' : has ? 'panico' : 'feliz', tilt: has && !dead ? Math.sin(g.t * 25) * .1 : 0 });
      word(c, p.id === me.id ? 'VOCÊ' : p.name, x, y < cy - 50 ? y - r - 42 : y + r + 32, 46, p.id === me.id ? '#ffd21f' : '#fff', 260);
      c.globalAlpha = 1;
    });
    const k = list.findIndex(p => p.id === g.holder);
    if (k >= 0) {
      const [hx, hy] = at(k), bx = hx + (W / 2 - hx) * .38, by = hy + (cy - hy) * .38;
      if (g.bx == null || isCalm()) { g.bx = bx; g.by = by; } else { g.bx += (bx - g.bx) * .3; g.by += (by - g.by) * .3; }
      if (g.boom != null) { const e = g.t - g.boomAt, rr = Math.min(1, e * 5) * 430; star(c, hx, hy, rr, '#ff4b4b', 14, .2); star(c, hx, hy, rr * .68, '#ffd21f', 12); buddy(c, hx, hy, 100, list[k].avatar, { skin: list[k].skin, mood: 'tonto' }); }
      else { const big = (g.big ? 95 : 72) * (1 + Math.sin(g.t * (6 + g.t)) * .07); thing(c, 'bomba', g.bx, g.by, big, Math.sin(g.t * 9) * .15); star(c, g.bx + big * .5, g.by - big * 1.3, 26 + Math.sin(g.t * 40) * 8, '#ffd21f', 6, g.t * 5); }
    }
    if (g.boom != null) word(c, 'BUUUM!', W / 2, cy, 230, '#fff');
    else if (mine) word(c, g.taps >= g.need ? 'PASSOU!' : `APERTA ${g.need - g.taps}x`, W / 2, cy, 170, '#fff', 620);
  },
  pula(c, g, round, me) {
    c.fillStyle = '#ffffff66'; for (let i = 0; i < 4; i++) { const x = W + 150 - ((g.t * 120 + i * 340) % 1360); c.beginPath(); c.ellipse(x, 200 + (i % 3) * 130, 110, 42, 0, 0, 7); c.fill(); }
    c.fillStyle = '#0b9aa3'; c.beginPath(); c.moveTo(0, g.floor); for (let x = 0; x <= W; x += 20) c.lineTo(x, 760 + Math.sin((x + g.t * 180) / 130) * 70); c.lineTo(W, g.floor); c.fill();
    c.fillStyle = '#ffe08a'; c.fillRect(0, g.floor, W, H); c.fillStyle = INK; c.fillRect(0, g.floor - 5, W, 10);
    c.fillStyle = '#e8be55'; for (let i = 0; i < 9; i++) c.fillRect(W + 60 - ((g.t * 600 * round.speed + i * 133) % 1200), g.floor + 50 + (i % 3) * 55, 60, 12);
    for (const b of g.blocks) { const x = g.bx(b); if (g.t >= b.t && x > -100) thing(c, b.kind, x, g.floor - b.h / 2, b.h / 2); }
    const up = g.y > 0;
    buddy(c, g.x, g.floor - g.r - g.y - (up || g.dead ? 0 : Math.abs(Math.sin(g.t * 16)) * 10), g.r * 1.08, me.avatar, { skin: me.skin, mood: g.dead ? 'tonto' : up ? 'panico' : 'feliz', tilt: up ? -.15 : .08, look: 1 });
    if (g.dead) word(c, 'TROPEÇOU!', W / 2, 400, 150, '#ff4b4b');
  },
  equilibra(c, g, round, me) {
    floor(c, { mods: [] }, H - 110);
    const s = g.big ? 1.2 : 1, y = H - 110 - 105 * s, x = W / 2 + g.push * 25;
    buddy(c, x, y, 105 * s, me.avatar, { skin: me.skin, mood: g.dead ? 'tonto' : Math.abs(g.a) > .4 ? 'panico' : 'feliz', tilt: g.a * .15, look: Math.sign(g.a) });
    c.save(); c.translate(x, y - 95 * s);
    if (g.dead) for (let i = 0; i < 6; i++) thing(c, 'prato', Math.sign(g.a) * (150 + i * 45), 150 + (i % 2) * 40 - i * 12, 80 * s, i * .7);
    else for (let i = 0; i < 7; i++) { c.rotate(g.a * .3); c.translate(0, -(i ? 62 : 25) * s); if (i < 6) thing(c, 'prato', 0, 0, (125 - i * 9) * s); else thing(c, 'vaca', 0, -25, 82 * s); }
    c.restore();
    if (!g.dead && Math.abs(g.a) > .3) word(c, g.a > 0 ? '←' : '→', g.a > 0 ? 130 : W - 130, 620, 230, '#ffd21f');
    if (g.dead) word(c, 'CRÁS!', W / 2, 400, 200, '#ffd21f');
  },
  conta(c, g, round, me) {
    const what = ['SAPOS', 'GATOS', 'FANTASMAS', 'TOMATES', 'ROBÔS', 'PINTINHOS', 'POLVOS', 'PORCOS'][g.target];
    if (!g.asking) {
      word(c, `CONTE OS ${what}!`, W / 2, 125, 110, '#ffd21f', 900);
      for (const p of g.crowd) buddy(c, p.x + Math.sin(g.t * 1.6 + p.p) * 42, p.y + Math.cos(g.t * 1.2 + p.p) * 30 - Math.abs(Math.sin(g.t * 6 + p.p)) * 22, g.big ? 84 : 70, p.kind, { tilt: Math.sin(g.t * 3 + p.p) * .12 });
      return;
    }
    word(c, `QUANTOS ${what}?`, W / 2, 125, 110, '#fff', 900); buddy(c, W / 2, 300, 95, g.target);
    g.options.forEach((n, i) => {
      const { x, y } = g.at(i), right = g.done && n === g.right, bad = g.done && i === g.pick && !right;
      shape(c, right ? '#2fe04f' : bad ? '#ff4b4b' : '#fff', c => c.roundRect(x - 205, y - 125, 410, 250, 44), g.keys && g.sel === i ? 26 : 12);
      word(c, String(n), x, y, 170, right || bad ? '#fff' : '#ffd21f');
    });
    if (g.late) word(c, 'DEMOROU!', W / 2, 1090, 120, '#ff4b4b');
  },
  acha(c, g, round) {
    const { base, type, odd, other } = g.board, pop = isCalm() ? 1 : Math.min(1, (g.t - g.since) * 7 + .3);
    word(c, `${g.found}`, W / 2, 110, 150, g.found >= g.need ? '#2fe04f' : '#fff');
    if (g.found < g.need) word(c, `MÍNIMO ${g.need}`, W / 2 + 290, 110, 60);
    for (let i = 0; i < 16; i++) {
      const { x, y } = g.at(i), is = i === odd, r = (g.big ? 92 : 76) * pop;
      c.fillStyle = i === g.wrong ? '#ff4b4b' : '#ffffff40'; c.beginPath(); c.roundRect(x - 112, y - 109, 224, 218, 30); c.fill();
      if (g.keys && g.sel === i) { c.lineWidth = 14; c.strokeStyle = INK; c.stroke(); }
      buddy(c, x, y + 6, r, is && type === 'boneco' ? other : base, { mood: is && type === 'cara' ? 'tonto' : 'feliz', tilt: is && type === 'virado' ? Math.PI : 0 });
    }
  },
  mira(c, g, round, me) {
    c.fillStyle = '#ffffff22'; for (let i = 0; i < 5; i += 2) c.fillRect(i * 200, 0, 200, H);
    const y = 420, x = g.x, n = g.shots.length, hit = g.wait > 0, fly = hit ? Math.min(1, (.75 - g.wait) * 6) : 0;
    shape(c, '#8a5a34', c => c.roundRect(40, y + 175, W - 80, 34, 12), 10);
    for (const [k, col] of [[1, '#fff'], [.74, '#ff4b4b'], [.48, '#fff'], [.24, '#ff4b4b']]) shape(c, col, c => c.arc(x, y, g.r * k, 0, 7), 10);
    c.setLineDash([18, 22]); c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(W / 2, 820); c.lineTo(W / 2, 640); c.stroke(); c.setLineDash([]);
    if (fly >= 1) star(c, W / 2, y, 75, '#ff4b4b', 9, n); else if (n < 3 || hit) thing(c, 'tomate', W / 2, 850 - fly * (850 - y), 62 - fly * 18, fly * 6);
    buddy(c, W / 2, 1010, 105, me.avatar, { skin: me.skin, mood: hit && !g.shots.at(-1) ? 'tonto' : hit ? 'feliz' : 'panico', look: Math.sign(x - W / 2) });
    word(c, String(g.total), W / 2, 120, 150, g.total >= g.need ? '#2fe04f' : '#fff');
    if (fly >= 1) word(c, g.shots.at(-1) ? '+' + g.shots.at(-1) : 'ERROU!', W / 2, 720, 130, '#ffd21f');
    for (let i = 0; i < 3 - n; i++) thing(c, 'tomate', 110 + i * 95, 1110, 36);
  },
};
