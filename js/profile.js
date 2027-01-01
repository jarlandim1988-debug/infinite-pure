// Progresso do jogador neste navegador: moedas, nível, roupas, recordes, prêmio do dia e missões do dia. Nada de tela.
import { rng, shuffle, BUDDIES, GAMES } from './rules.js';
import { ITEMS, find, priceOf } from './catalog.js';
import { MISSIONS, isDone, hasSkin } from './missions.js';

export const SAVE = 'ip-perfil';
export const today = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const dayBefore = day => { const [y, m, d] = day.split('-').map(Number); return today(new Date(y, m - 1, d - 1, 12)); };
const count = v => Number.isFinite(v) && v > 0 ? Math.min(1e7, Math.floor(v)) : 0;
const kinds = ['skin', 'trail', 'dance', 'kart'];

// old: o que as versões antigas guardavam ({avatar, skin, stats})
export function loadProfile(text, old = {}) {
  let raw = null; try { raw = JSON.parse(text); } catch {}
  const first = !raw || typeof raw !== 'object'; if (first) raw = {};
  const done = old.stats ? MISSIONS.filter(m => isDone(old.stats, m)).length : 0, ids = (kind, v) => Array.isArray(v) ? [...new Set(v.filter(id => find(kind, id)))] : [];
  const p = {
    coins: first ? 300 + done * 80 : count(raw.coins), xp: first ? done * 60 : count(raw.xp), own: Object.fromEntries(kinds.map(k => [k, ids(k, raw.own?.[k])])), look: {},
    daily: { last: typeof raw.daily?.last === 'string' ? raw.daily.last : '', streak: count(raw.daily?.streak) % 8 },
    quests: { day: typeof raw.quests?.day === 'string' ? raw.quests.day : '', list: Array.isArray(raw.quests?.list) ? raw.quests.list.filter(q => QUESTS[q?.id]).map(q => ({ id: q.id, have: count(q.have), paid: !!q.paid })) : [], games: Array.isArray(raw.quests?.games) ? raw.quests.games.filter(g => GAMES.includes(g)) : [] },
    dare: { day: typeof raw.dare?.day === 'string' ? raw.dare.day : '', best: Number.isFinite(raw.dare?.best) ? raw.dare.best : null, tries: count(raw.dare?.tries) }, records: {}, seen: {}, matches: count(raw.matches), wins: count(raw.wins), pushes: count(raw.pushes), fresh: first && !old.stats,
  };
  for (const [k, v] of Object.entries(raw.records ?? {})) if ((GAMES.includes(k) || k.startsWith('pista')) && Number.isFinite(v)) p.records[k] = v;
  for (const g of GAMES.concat('corrida')) if (count(raw.seen?.[g])) p.seen[g] = count(raw.seen[g]);
  const want = raw.look ?? { avatar: old.avatar, skin: old.skin };
  p.look.avatar = Number.isInteger(want.avatar) && want.avatar >= 0 && want.avatar < BUDDIES ? want.avatar : 0;
  for (const k of kinds) p.look[k] = owns(p, old.stats, k, want[k]) ? want[k] : 0;
  return p;
}
export const owns = (p, stats, kind, id) => id === 0 || p.own[kind]?.includes(id) || (kind === 'skin' && id > 0 && id <= 31 && !!stats && hasSkin(stats, id));

// ---------- desafio do dia: o mesmo jogo, com o mesmo sorteio, para todo mundo ----------
const DARES = ['torre', 'esmaga', 'mira', 'balao', 'acha', 'contas', 'bandeiras', 'memoria', 'danca', 'crono', 'pescaria', 'lenhador', 'letra', 'cortrocada', 'labirinto', 'naoaperta', 'pula', 'voa', 'giragira', 'equilibra'];
export const DARE_COINS = 80;
const hash = (day, n) => [...day].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261 + n);
export function dare(day = today()) { const [y, m, d] = day.split('-').map(Number), n = Math.round(Date.UTC(y, m - 1, d) / 864e5), lap = shuffle(DARES, rng(Math.floor(n / DARES.length) + 11)); return { game: lap[n % DARES.length], seed: hash(day, 1) % 2 ** 31, track: 0, speed: 1.1, daily: day }; }
export const dareBest = (p, day = today()) => p.dare.day === day ? p.dare.best : null;
// Guarda a melhor tentativa do dia e paga só na primeira.
export function playedDare(p, { score, failed }, survival, day) {
  if (p.dare.day !== day) p.dare = { day, best: null, tries: 0 }; p.dare.tries++; const ok = score != null && (survival || !failed); let coins = 0;
  const better = ok && (p.dare.best == null || score > p.dare.best); if (better) { if (p.dare.best == null) { coins = DARE_COINS; p.coins += coins; } p.dare.best = Math.round(score * 100) / 100; } return { coins, better };
}

// ---------- nível ----------
export function levelOf(xp) { let level = 1, need = 120; while (xp >= need) { xp -= need; level++; need = 120 + (level - 1) * 45; } return { level, have: xp, need }; }
// Soma experiência e devolve quanto de moeda os níveis novos deram.
export function gainXp(p, n) { const a = levelOf(p.xp).level; p.xp += Math.max(0, Math.round(n)); const b = levelOf(p.xp).level; let coins = 0; for (let l = a + 1; l <= b; l++) coins += 50 + l * 10; p.coins += coins; return { from: a, to: b, coins }; }

// ---------- loja ----------
export function buy(p, stats, kind, id, day = today()) {
  const price = priceOf(kind, id, day); if (price == null || owns(p, stats, kind, id)) return 'tem';
  if (p.coins < price) return 'falta';
  p.coins -= price; p.own[kind].push(id); return 'ok';
}
export const missing = (p, kind) => ITEMS[kind].filter(i => !p.own[kind].includes(i.id));

// ---------- prêmio do dia ----------
export const DAILY = [60, 80, 100, 130, 160, 200, 400];
export const nextStreak = (p, day = today()) => p.daily.last === dayBefore(day) ? p.daily.streak % 7 + 1 : 1;
export const canDaily = (p, day = today()) => p.daily.last !== day && p.daily.last < day; // voltar o relógio não dá prêmio de novo
export function takeDaily(p, day = today()) { if (!canDaily(p, day)) return 0; const n = nextStreak(p, day), coins = DAILY[n - 1]; p.daily = { last: day, streak: n }; p.coins += coins; return coins; }

// ---------- missões do dia ----------
export const QUESTS = {
  jogar: { text: 'Termine 3 partidas', goal: 3, coins: 90 }, vencer: { text: 'Vença 1 partida', goal: 1, coins: 110 }, primeiro: { text: 'Fique em 1º em 4 rodadas', goal: 4, coins: 120 }, empurrar: { text: 'Dê 15 empurrões', goal: 15, coins: 100 },
  online: { text: 'Termine 1 partida com amigos', goal: 1, coins: 150 }, corrida: { text: 'Termine 2 corridas', goal: 2, coins: 100 }, ultimo: { text: 'Seja o último de pé 2 vezes', goal: 2, coins: 120 }, pontos: { text: 'Some 800 pontos', goal: 800, coins: 110 },
  variar: { text: 'Jogue 8 minigames diferentes', goal: 8, coins: 100 }, recorde: { text: 'Bata 2 recordes seus', goal: 2, coins: 110 },
};
export function quests(p, day = today()) {
  if (p.quests.day !== day) { const seed = [...day].reduce((n, c) => (n * 33 + c.charCodeAt(0)) >>> 0, 5); p.quests = { day, list: shuffle(Object.keys(QUESTS), rng(seed)).slice(0, 3).map(id => ({ id, have: 0, paid: false })), games: [] }; }
  return p.quests.list.map(q => ({ ...QUESTS[q.id], id: q.id, have: Math.min(QUESTS[q.id].goal, q.have), paid: q.paid, done: q.have >= QUESTS[q.id].goal }));
}
// Conta progresso e devolve as que acabaram de ficar completas.
export function count1(p, id, n = 1, day = today()) { quests(p, day); const q = p.quests.list.find(q => q.id === id); if (!q || q.have >= QUESTS[id].goal) return null; q.have += n; return q.have >= QUESTS[id].goal ? QUESTS[id] : null; }
export function takeQuest(p, id, day = today()) { quests(p, day); const q = p.quests.list.find(q => q.id === id); if (!q || q.paid || q.have < QUESTS[id].goal) return 0; q.paid = true; p.coins += QUESTS[id].coins; return QUESTS[id].coins; }
export const waiting = (p, day = today()) => +canDaily(p, day) + quests(p, day).filter(q => q.done && !q.paid).length;

// ---------- fim de rodada e de partida ----------
export function playedRound(p, { game, track, score, failed, spot, survival, gained }, day = today()) {
  const done = []; const add = (id, n) => { const q = count1(p, id, n, day); if (q) done.push(q); };
  p.seen[game] = (p.seen[game] ?? 0) + 1;
  if (!p.quests.games.includes(game)) { p.quests.games.push(game); add('variar'); }
  if (spot === 1) add('primeiro'); if (spot === 1 && survival) add('ultimo'); if (gained > 0) add('pontos', gained); if (game === 'corrida' && score > 500) add('corrida');
  // recorde: só vale para quem conseguiu
  const key = game === 'corrida' ? 'pista' + track : game; let record = false;
  if (score != null && (survival || !failed) && !(survival && score <= 0) && (p.records[key] == null || score > p.records[key])) { record = p.records[key] != null; p.records[key] = Math.round(score * 100) / 100; if (record) add('recorde'); }
  return { record, done };
}
export function playedMatch(p, { place, total, rounds, humans, practice }, day = today()) {
  const done = []; const add = id => { const q = count1(p, id, 1, day); if (q) done.push(q); };
  p.matches++; if (place === 1) { p.wins++; add('vencer'); } add('jogar'); if (humans >= 2) add('online');
  const k = practice ? 0.5 : 1, coins = Math.round((rounds * 7 + ([60, 40, 25, 15][place - 1] ?? 10)) * (rounds < 3 ? 0.5 : 1) * k), xp = Math.round((rounds * 12 + total / 5) * (practice ? 0.7 : 1));
  p.coins += coins; const up = gainXp(p, xp); return { coins, xp, up, done };
}
