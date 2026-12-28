// Desenha cada minigame a partir do estado criado em games.js.
import { W, H } from './games.js';
import { buddy, thing, star, word, INK, shape } from './art.js';

export const INFO = {
  desvia: { name: 'Desvia!', hint: 'Mexa para os lados e fuja do que cai', bg: '#38b6ff', dark: '#1f9be6' },
  batata: { name: 'Batata-bomba!', hint: 'Pegou a bomba? Aperte rápido para passar', bg: '#ff7a1a', dark: '#e8660a' },
  naoaperta: { name: 'Não aperta!', hint: 'Só aperte quando o botão ficar VERDE', bg: '#7a4dff', dark: '#6839f0' },
  pega: { name: 'Pega tudo!', hint: 'Pegue as moedas e fuja das caveiras', bg: '#12b886', dark: '#0ea577' },
  esmaga: { name: 'Esmaga!', hint: 'Aperte o mais rápido que conseguir', bg: '#ffcc12', dark: '#f5b800' },
};
export const MOD_INFO = {
  invertido: { name: 'Controles invertidos', games: ['desvia', 'pega'] },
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
    buddy(c, p.x, p.y, p.r * 1.1, me.avatar, { mood: g.dead ? 'tonto' : 'panico', squash: g.dead ? .55 : 0, tilt: g.dead ? 0 : p.vx / 3500, look: Math.sign(p.vx) });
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
    buddy(c, g.p.x, g.p.y, g.p.r * 1.1, me.avatar, { tilt: g.p.vx / 3500, look: Math.sign(g.p.vx) });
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
    buddy(c, x, 150, 95, me.avatar, { mood: g.early || g.late ? 'tonto' : g.ms != null ? 'feliz' : 'panico' });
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
    buddy(c, W / 2, hit ? 720 - r * .72 : 420, 95, me.avatar, { squash: hit ? .3 : 0, mood: ok ? 'feliz' : 'panico' });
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
      buddy(c, x, y, r * (has ? 1.15 : 1), p.avatar, { mood: dead ? 'tonto' : has ? 'panico' : 'feliz', tilt: has && !dead ? Math.sin(g.t * 25) * .1 : 0 });
      word(c, p.id === me.id ? 'VOCÊ' : p.name, x, y < cy - 50 ? y - r - 42 : y + r + 32, 46, p.id === me.id ? '#ffd21f' : '#fff', 260);
      c.globalAlpha = 1;
    });
    const k = list.findIndex(p => p.id === g.holder);
    if (k >= 0) {
      const [hx, hy] = at(k), bx = hx + (W / 2 - hx) * .38, by = hy + (cy - hy) * .38;
      if (g.bx == null || isCalm()) { g.bx = bx; g.by = by; } else { g.bx += (bx - g.bx) * .3; g.by += (by - g.by) * .3; }
      if (g.boom != null) { const e = g.t - g.boomAt, rr = Math.min(1, e * 5) * 430; star(c, hx, hy, rr, '#ff4b4b', 14, .2); star(c, hx, hy, rr * .68, '#ffd21f', 12); buddy(c, hx, hy, 100, list[k].avatar, { mood: 'tonto' }); }
      else { const big = (g.big ? 95 : 72) * (1 + Math.sin(g.t * (6 + g.t)) * .07); thing(c, 'bomba', g.bx, g.by, big, Math.sin(g.t * 9) * .15); star(c, g.bx + big * .5, g.by - big * 1.3, 26 + Math.sin(g.t * 40) * 8, '#ffd21f', 6, g.t * 5); }
    }
    if (g.boom != null) word(c, 'BUUUM!', W / 2, cy, 230, '#fff');
    else if (mine) word(c, g.taps >= g.need ? 'PASSOU!' : `APERTA ${g.need - g.taps}x`, W / 2, cy, 170, '#fff', 620);
  },
};
