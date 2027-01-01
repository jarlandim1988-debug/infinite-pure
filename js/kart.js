// Lógica da corrida de kart, sem nada de tela: o desenho fica em race.js e os modelos em karts.js.
import { rng, DURATION } from './rules.js';
import { clamp } from './kit.js';
import { track, TRACKS, LAPS, HALF, WALL } from './track.js';

// Itens das caixas: nome e desenho aparecem no botão da tela.
export const ITEMS = {
  turbo: { name: 'Turbo', icon: '🚀', tip: 'dispara na frente' },
  casca: { name: 'Casca', icon: '🍌', tip: 'fica na pista atrás de você' },
  foguete: { name: 'Foguete', icon: '🎯', tip: 'persegue quem está logo à frente' },
  escudo: { name: 'Escudo', icon: '🛡️', tip: 'segura uma pancada' },
  raio: { name: 'Raio', icon: '⚡', tip: 'encolhe todo mundo à sua frente' },
};
// Botão da contagem regressiva: dá para pedir pelo nome, mas não entra na lista de itens.
Object.defineProperty(ITEMS, 'largada', { value: { name: 'Largada', icon: '🚦', tip: 'aperte bem na hora do JÁ!' } });

// Chance de cada item para quem está em [primeiro, no meio, em último]: na frente vem defesa, atrás vem jeito de alcançar.
const ODDS = { turbo: [1, 3, 4], casca: [5, 2.2, .3], foguete: [0, 2.6, 3.2], escudo: [4, 1.6, .5], raio: [0, .5, 1.5] };
export function odds(place, count) {
  const f = count > 1 ? clamp((place - 1) / (count - 1), 0, 1) * 2 : 1, out = {};
  for (const k of Object.keys(ODDS)) { const [a, b, c] = ODDS[k]; out[k] = f < 1 ? a + (b - a) * f : b + (c - b) * (f - 1); }
  return out;
}
export function drawItem(place, count, rand) {
  const w = odds(place, count), keys = Object.keys(w); let at = rand() * keys.reduce((s, k) => s + w[k], 0);
  return keys.find(k => (at -= w[k]) < 0) ?? 'turbo';
}

export const START = 3, WINDOW = .35, HASTE = 1; // contagem; hora boa de apertar; quanto antes disso o kart engasga
export const DRIFT = { from: .3, blue: .9, orange: 1.8, small: .5, big: .9, most: 4.5 }; // segundos virando, turbo que cada faísca dá e o máximo antes de apagar
export const SHIELD = 6, TINY = 2.5;
export const FLAG = { shield: 1, drift: 2, tiny: 8, cough: 16 }; // sexto número da posição; drift ocupa dois bits: 1 derrapando, 2 azul, 3 laranja
const CLOCKS = ['boost', 'spin', 'shield', 'tiny', 'cough', 'safe', 'knock'], cents = v => Math.round(v * 100) / 100, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// O kart acelera sozinho; você vira, freia, derrapa e usa itens.
export function corrida({ seed, speed, track: k = 0, slot = 0, color = slot }) {
  const rand = rng(seed + slot * 97), T = track(k), info = TRACKS[k], ice = info.theme === 'gelo', row = Math.floor(slot / 2), start = T.spot(-4 - row * 3.4, slot % 2 ? 1.7 : -1.7);
  const pads = info.pads.map(([f, side]) => { const s = Math.round(f * T.n); return { s, side, ...T.spot(s, side) }; });
  const boxes = info.boxes.flatMap(f => [-2.2, 0, 2.2].map(side => ({ s: Math.round(f * T.n), side, ...T.spot(f * T.n, side), back: 0 })));
  const seen = new Map();
  let down = false, cue = null, ready = false, rush = false, off = true, bumped = -9, scraped = -9, swap = 0, back = 0, burnt = 0;
  const g = {
    T, t: 0, done: false, laps: LAPS, pads, boxes, traps: [], rockets: [], out: [], rivals: [], seen, color, limit: DURATION.corrida, finish: null, max: 18 * speed,
    item: null, boost: 0, spin: 0, shield: 0, tiny: 0, cough: 0, safe: 0, knock: 0, hold: 0, way: 0, dx: 0, place: 1, wrong: false, launch: '', zapAt: -9, event: null,
    p: { x: start.x, z: start.z, h: start.h, v: 0, vx: 0, vz: 0, kx: 0, kz: 0 }, i: (T.n - 4 - row * 3) % T.n, run: -4 - row * 3, off: false, side: slot % 2 ? 1.7 : -1.7,
    get started() { return g.t >= START; }, get prog() { return g.run / T.n; },
    get spark() { return g.hold >= DRIFT.orange ? 2 : g.hold >= DRIFT.blue ? 1 : 0; }, get drift() { return g.hold > DRIFT.from; },
    get hunted() { return g.rockets.some(q => q.to === color); },
    update(dt, input) {
      g.event = cue; cue = null; g.t += dt; watch(dt); fly(dt);
      for (const c of CLOCKS) if (g[c] > 0) g[c] = Math.max(0, g[c] - dt);
      const press = !!(input.confirm || input.item), use = press && !down; down = press;
      if (g.done) return coast(dt);
      if (!g.started) return grid(press);
      if (off) { off = false; if (rush) { g.cough = .6; g.launch = 'cedo'; g.event = 'falsa'; } else if (ready) { g.boost = 1.1; g.launch = 'boa'; g.event = 'boost'; } }
      if (use && g.item && !g.spin) fire();
      steer(dt, input.dx || 0); drive(dt, input.dy > 0); bump(dt); follow(); pick(); rank(dt);
      if (g.prog >= LAPS) { g.finish = g.t - START; g.done = true; g.place = 1 + g.rivals.filter(r => r.prog >= LAPS).length; }
      if (g.t >= g.limit) g.done = true;
    },
    // Ato de qualquer jogador, inclusive o meu de volta: [1, x, z] casca, [2, k] casca usada, [3, cor] foguete, [4] raio.
    act({ from, mine, k, d }) {
      const [code, a, b] = d;
      if (code === 1 && d.length > 2) { const i = T.near(a, b); g.traps.push({ k, x: a, z: b, i, side: T.side(i, a, b), mine, at: g.t }); if (g.traps.length > 40) g.traps.shift(); }
      if (code === 2) lift(a);
      if (code === 3) { const r = mine ? null : rival(from), run = mine ? g.run : r ? r.prog * T.n : null; if (run != null) { const q = { k, from, to: a, run, t: 0, side: r ? T.side(run, r.x, r.z) : g.side, x: 0, z: 0, h: 0 }; put(q); g.rockets.push(q); } }
      if (code === 4) {
        g.zapAt = g.t; const r = mine ? null : rival(from);
        if (r && !g.done && g.started && g.prog > r.prog && !block()) { g.tiny = TINY; g.boost = g.hold = 0; g.knock = .5; cue = 'zap'; }
      }
    },
    // x, z e rumo em centésimos; volta em milésimos; 0 normal, 1 turbo, 2 rodando, 3 encolhido; e as marcas de FLAG
    snap: () => [Math.round(g.p.x * 100), Math.round(g.p.z * 100), Math.round(g.p.h * 100), Math.round(g.prog * 1000), g.spin ? 2 : g.tiny ? 3 : g.boost ? 1 : 0,
      (g.shield ? FLAG.shield : 0) + (g.drift ? g.spark + 1 : 0) * FLAG.drift + (g.tiny ? FLAG.tiny : 0) + (g.cough ? FLAG.cough : 0)],
    result: () => raceScore(g.prog, g.finish),
  };
  const p = g.p, rival = c => { for (const r of g.rivals) if (r.color === c) return r; return null; };
  const lift = id => { const j = g.traps.findIndex(q => q.k === id); if (j >= 0) g.traps.splice(j, 1); };

  // Largada: apertar no finzinho da contagem dá turbo; com pressa demais, o motor engasga.
  function grid(press) {
    const left = START - g.t; if (!press || left > WINDOW + HASTE) return;
    if (left > WINDOW) rush = true; else ready = true;
  }
  function fire() {
    const kind = g.item; g.item = null; g.event = 'turbo';
    if (kind === 'turbo') g.boost = 1.5;
    if (kind === 'casca') { g.out.push([1, cents(p.x - Math.sin(p.h) * 2), cents(p.z - Math.cos(p.h) * 2)]); g.event = 'tick'; }
    if (kind === 'foguete') { const q = g.target(); if (q) g.out.push([3, q.color]); else g.boost = .9; } // sem ninguém na frente, o foguete empurra você
    if (kind === 'escudo') { g.shield = SHIELD; g.event = 'shield'; }
    if (kind === 'raio') { g.out.push([4]); g.event = 'zap'; }
  }
  // O próximo na minha frente que ainda está correndo.
  g.target = () => { let best = null; for (const r of g.rivals) if (r.prog > g.prog && r.prog < LAPS && (!best || r.prog < best.prog)) best = r; return best; };

  // Pancada: o escudo segura uma, e depois de rodar há um instante sem levar outra.
  function block() { if (!g.shield) return false; g.shield = 0; g.safe = .8; cue = 'shield'; return true; }
  g.strike = secs => { if (g.done || g.safe || g.spin || block()) return false; g.spin = secs; g.safe = secs + 1.2; g.boost = g.hold = 0; g.knock = 1; cue = 'slip'; return true; };

  function steer(dt, raw) {
    g.dx += (raw - g.dx) * Math.min(1, dt * 12);
    // Derrapagem: virar tudo para um lado só, rápido e na pista, solta faíscas; soltar o volante vira turbo.
    const way = Math.abs(raw) > .8 ? Math.sign(raw) : 0, road = T.list[g.i], sin = road.fx * Math.cos(p.h) - road.fz * Math.sin(p.h);
    if (way !== burnt) burnt = 0;
    if (way && !burnt && (way === g.way || !g.hold) && !g.spin && !g.cough && p.v > g.max * (g.tiny ? .4 : .58) && Math.abs(g.side) < HALF + .7) {
      const was = g.spark; g.way = way; g.hold += dt; if (g.spark > was) g.event = 'tick'; if (g.hold > DRIFT.most) { g.hold = 0; burnt = way; } // volante preso não vira piloto automático
    } else {
      if (g.spark && way !== g.way && !g.spin) { g.boost = Math.max(g.boost, g.spark > 1 ? DRIFT.big : DRIFT.small); g.event = 'boost'; }
      g.hold = 0; g.way = way;
    }
    if (g.spin) return;
    // derrapando, o kart acompanha a curva da pista em vez de fechar demais
    let rate = 2.25 * Math.min(1, p.v / 7); const slide = clamp((g.hold - DRIFT.from) / .3, 0, 1);
    if (slide) rate += (clamp(Math.max(0, T.bend[(g.i + 2) % T.n] * g.way) * p.v + (.14 - Math.max(0, g.side * g.way - .5) * .07 - sin * g.way) * 2.4, .25, 2) - rate) * slide;
    if (g.t < scraped + .1 && -sin * g.dx > 0) rate *= 1.6; // encostado no muro: ajuda a voltar
    p.h -= g.dx * rate * dt;
  }
  function drive(dt, brake) {
    const want = g.spin ? 2 : g.cough ? g.max * .22 : g.max * (g.boost ? 1.42 : 1) * (g.tiny ? .62 : 1) * (g.off && !g.boost ? .55 : 1) * (brake ? .4 : 1) * (1 - Math.abs(g.dx) * .08);
    p.v += (want - p.v) * Math.min(1, (want < p.v ? 3 : g.boost ? 4 : g.safe ? 2.2 : 1.3) * dt);
    const grip = Math.min(1, (ice ? 3.2 : g.drift ? 6 : 11) * dt); p.vx += (Math.sin(p.h) * p.v - p.vx) * grip; p.vz += (Math.cos(p.h) * p.v - p.vz) * grip;
    p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt; const fade = Math.exp(-6 * dt); p.kx *= fade; p.kz *= fade;
  }
  // Onde cada rival deve estar agora. As posições chegam aos pulos, umas dez por segundo, e às vezes atrasadas:
  // a velocidade é a média das últimas, e uma posição atrasada não puxa o kart para trás.
  function watch(dt) {
    for (const r of g.rivals) {
      let m = seen.get(r.color); if (!m) seen.set(r.color, m = { x: r.x, z: r.z, h: r.h, v: 0, vx: 0, vz: 0, w: 0, rx: r.x, rz: r.z, rh: r.h, far: 0, turn: 0, time: 0, got: g.t, at: g.t });
      if (r.x !== m.rx || r.z !== m.rz || r.h !== m.rh) {
        const far = Math.hypot(r.x - m.rx, r.z - m.rz), gap = Math.max(1 / 240, g.t - m.got);
        if (far > 14) { m.x = r.x; m.z = r.z; m.h = r.h; m.far = m.turn = m.time = m.v = m.w = 0; m.at = g.t; }
        else {
          m.far = m.far * .7 + far; m.turn = m.turn * .7 + wrap(r.h - m.rh); m.time = m.time * .7 + gap; m.v = Math.min(g.max * 1.6, m.far / m.time); m.w = clamp(m.turn / m.time, -3, 3);
          m.at = g.t - clamp(((m.x - r.x) * Math.sin(r.h) + (m.z - r.z) * Math.cos(r.h)) / Math.max(m.v, 4), 0, .3) * .9;
        }
        m.rx = r.x; m.rz = r.z; m.rh = r.h; m.got = g.t;
      }
      const k = 1 - Math.exp(-10 * dt), age = Math.min(g.t - m.at, .4), half = m.rh + m.w * age / 2, h = m.rh + m.w * age; if (g.t - m.got > .4) { m.v *= 1 - k; m.w *= 1 - k; }
      m.vx = Math.sin(h) * m.v; m.vz = Math.cos(h) * m.v; m.x += m.vx * dt; m.z += m.vz * dt;
      m.x += (m.rx + Math.sin(half) * m.v * age - m.x) * k; m.z += (m.rz + Math.cos(half) * m.v * age - m.z) * k; m.h += m.w * dt; m.h += wrap(h - m.h) * k;
    }
  }
  // Karts se empurram: cada aparelho só mexe no seu, então os dois se afastam.
  function bump(dt) {
    const fx = Math.sin(p.h), fz = Math.cos(p.h);
    for (const r of g.rivals) {
      const m = seen.get(r.color); if (!m || r.prog >= LAPS) continue;
      const x = p.x - m.x, z = p.z - m.z, along = x * fx + z * fz, across = x * fz - z * fx, e = Math.hypot(along / 2.5, across / 1.8); if (e >= 1) continue;
      const nx = (across || .01) / 3.24, nz = along / 6.25, n = Math.hypot(nx, nz), force = (1 - e) * 130 * (g.tiny ? 1.6 : 1) * dt;
      p.kx = clamp(p.kx + (fz * nx + fx * nz) / n * force, -6, 6); p.kz = clamp(p.kz + (fz * nz - fx * nx) / n * force, -6, 6); p.v = Math.max(0, p.v + Math.sign(along) * 5 * dt);
      if (g.t > bumped + 1.2 && e < .9) { bumped = g.t; g.knock = Math.max(g.knock, .35); g.event ??= 'hit'; }
    }
  }
  function follow() {
    // ponto mais perto da pista, procurando só por perto: não dá para cortar caminho
    let best = 1e9, step = 0; for (let d = -5; d <= 6; d++) { const q = T.list[(g.i + d + T.n) % T.n], e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (e < best) { best = e; step = d; } }
    g.i = (g.i + step + T.n) % T.n; g.run += step;
    const c = T.list[g.i]; g.side = (p.z - c.z) * c.fx - (p.x - c.x) * c.fz; g.off = Math.abs(g.side) > HALF;
    if (Math.abs(g.side) > HALF + WALL) {
      // raspar de leve quase não freia; bater de frente freia bastante
      const k = Math.sign(g.side) * (HALF + WALL), along = p.vx * c.fx + p.vz * c.fz, hard = Math.min(1, Math.abs(c.fx * Math.cos(p.h) - c.fz * Math.sin(p.h)) * 2); g.side = k; p.x = c.x - c.fz * k; p.z = c.z + c.fx * k; p.vx = c.fx * along; p.vz = c.fz * along; p.kx = p.kz = 0;
      if (hard > .5 && p.v > g.max * .7 && g.t > scraped + .5) { g.knock = .6; g.event ??= 'hit'; }
      scraped = g.t; p.v = Math.min(p.v, Math.max(3, g.max * (1 - hard * .6)));
    }
  }
  function pick() {
    for (const q of pads) if (g.boost < .5 && Math.hypot(q.x - p.x, q.z - p.z) < 1.9) { g.boost = .9; g.event = 'turbo'; }
    for (const q of boxes) if (g.t >= q.back && Math.hypot(q.x - p.x, q.z - p.z) < 1.5) { q.back = g.t + 5; g.event = 'moeda'; if (!g.item) { g.item = drawItem(g.place, g.rivals.length + 1, rand); if (g.item === 'raio' && g.t < 15) g.item = 'turbo'; } } // raio no comecinho pegaria todo mundo junto
    for (const q of g.traps) if ((!q.mine || g.t > q.at + 1) && !g.spin && !g.safe && Math.hypot(q.x - p.x, q.z - p.z) < 1.25) { g.strike(1.1); g.out.push([2, q.k]); lift(q.k); break; }
  }
  // Foguete: corre pelo meio da pista até o alvo. Só o aparelho do alvo decide a pancada.
  const put = q => { const c = T.list[((Math.round(q.run) % T.n) + T.n) % T.n], f = q.run - Math.round(q.run); q.x = c.x - c.fz * q.side + c.fx * f; q.z = c.z + c.fx * q.side + c.fz * f; q.h = Math.atan2(c.fx, c.fz); };
  function fly(dt) {
    for (let j = g.rockets.length - 1; j >= 0; j--) {
      const q = g.rockets[j], me = q.to === color, r = me ? null : rival(q.to); q.t += dt;
      if (me ? g.done : !r || r.prog >= LAPS || q.t > 8) { g.rockets.splice(j, 1); continue; }
      const goal = me ? g.run : r.prog * T.n, gap = Math.max(0, goal - q.run);
      q.run += Math.min(gap, Math.max(g.max * 2.2, gap / 1.6) * dt); q.side += ((me ? g.side : T.side(goal, r.x, r.z)) - q.side) * Math.min(1, dt * (gap < 14 ? 7 : 1.5)); put(q);
      if (gap < 1.4 && q.t > .2) { g.rockets.splice(j, 1); if (me) g.strike(1.3); }
    }
  }
  function rank(dt) {
    const mine = Math.round(g.prog * 1000) / 1000; let at = 1; for (const r of g.rivals) if (r.prog > mine || (r.prog === mine && r.color < color)) at++;
    swap = at === g.place ? 0 : swap + dt; if (swap > .15) { g.place = at; swap = 0; } // lado a lado, o lugar não fica piscando
    const c = T.list[g.i]; back = !g.spin && p.v > 3 && Math.sin(p.h) * c.fx + Math.cos(p.h) * c.fz < -.3 ? back + dt : 0; g.wrong = back > .7;
  }
  // Depois da chegada, ou do fim do tempo, o kart segue a pista sozinho até parar.
  function coast(dt) {
    p.v = Math.max(0, p.v - (g.finish != null ? 6.5 : 12) * dt); g.hold = 0; g.dx *= 1 - Math.min(1, dt * 6); if (!p.v) return;
    const c = T.list[(g.i + 7) % T.n], side = clamp(g.side, -2.4, 2.4), e = wrap(Math.atan2(c.x - c.fz * side - p.x, c.z + c.fx * side - p.z) - p.h); p.h += clamp(e * 4, -2.2, 2.2) * dt;
    p.vx = Math.sin(p.h) * p.v; p.vz = Math.cos(p.h) * p.v; p.x += p.vx * dt; p.z += p.vz * dt; follow();
  }
  return g;
}
export const raceScore = (prog, finish) => finish != null ? { score: 1000 - finish, failed: false } : { score: Math.max(0, prog * 100), failed: prog < 0.5 };
