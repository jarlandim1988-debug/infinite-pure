// Regras puras: sorteio, dificuldade e pontuação. Nada aqui toca na tela.
import { TRACKS } from './track.js';

// Os minigames, por tipo. O anfitrião pode escolher quais entram na partida.
export const GROUPS = {
  acao: { name: 'Ação', games: ['desvia', 'pega', 'corcerta', 'bolas', 'empurra', 'chaocai', 'pegabomba', 'pista', 'morro', 'pinta', 'coroa', 'pula', 'voa', 'giragira', 'batatinha', 'entrega', 'labirinto', 'batata'] },
  habilidade: { name: 'Habilidade', games: ['esmaga', 'equilibra', 'mira', 'naoaperta', 'torre', 'balao', 'pescaria', 'lenhador', 'danca', 'crono'] },
  cabeca: { name: 'Cabeça', games: ['conta', 'acha', 'bandeiras', 'memoria', 'contas', 'cortrocada', 'letra', 'copos'] },
};
export const GAMES = Object.values(GROUPS).flatMap(g => g.games);
export const groupOf = game => Object.keys(GROUPS).find(k => GROUPS[k].games.includes(game)) ?? 'corrida';

// Quem dura mais ganha, mesmo que todo mundo caia.
export const SURVIVAL = new Set(['desvia', 'corcerta', 'bolas', 'empurra', 'chaocai', 'pegabomba', 'pula', 'voa', 'giragira', 'equilibra']);
// Os robôs jogam ao vivo no aparelho do anfitrião e reagem aos outros.
export const LIVE = new Set(['desvia', 'corcerta', 'bolas', 'pega', 'entrega', 'empurra', 'chaocai', 'pegabomba', 'pista', 'morro', 'pinta', 'coroa', 'corrida']);
// Jogos em que dá para empurrar.
export const PUSHY = new Set(['desvia', 'corcerta', 'bolas', 'pega', 'entrega', 'empurra', 'chaocai', 'pegabomba', 'pista', 'morro', 'pinta', 'coroa']);
// Quando o primeiro chega, os outros têm pouco tempo.
export const FINISH = { corrida: 20, pista: 12 };

// Caos que os minigames sabem fazer. Fora das partidas desde a versão 8, a pedido do dono do jogo.
export const MODS = ['invertido', 'girando', 'gelo', 'gigante'];
export const DURATION = {
  desvia: 20, batata: 15, naoaperta: 10, pega: 14, esmaga: 6, pula: 18, equilibra: 16, conta: 11, acha: 10, mira: 12, bandeiras: 14, corcerta: 22, batatinha: 16, memoria: 18, contas: 12, bolas: 20, entrega: 18, labirinto: 20, voa: 18, torre: 16, giragira: 20,
  balao: 14, pescaria: 15, lenhador: 10, cortrocada: 12, letra: 12, copos: 20, danca: 14, crono: 12, empurra: 40, chaocai: 40, pegabomba: 48, pista: 60, morro: 22, pinta: 22, coroa: 24, corrida: 150,
};
export const TIMES = { roulette: 1.7, grace: 3, scores: 4, tutorial: 15, rush: 6, lastOne: 1.5 };
// Nome do jogo e contagem 3, 2, 1. A corrida tem a contagem dela, na pista.
export const introOf = game => game === 'corrida' ? 1.2 : 2.7;
export const MAX_PLAYERS = 8;
export const MAX_ROUNDS = 10;
export const SKINS = 47; // de 1 a 31 por missão, de 32 a 47 na loja
export const TRAILS_MAX = 8, DANCES_MAX = 10, KARTS_MAX = 7;
export const BUDDIES = 12;
export const EMOTES = ['😂', '😱', '😡', '😭', '👏', '🔥', '💩', '❤️'];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Sorteia por "saquinho": todos os escolhidos saem uma vez antes de repetir, sem dois do mesmo tipo seguidos se der.
export function buildMatch(seed, rounds, pool = GAMES) {
  const rand = rng(seed), picked = GAMES.filter(g => pool.includes(g)), from = picked.length ? picked : GAMES, games = [];
  for (let bag = []; games.length < rounds;) {
    if (!bag.length) bag = shuffle(from, rand);
    const last = games.at(-1), other = bag.findIndex(g => g !== last && groupOf(g) !== groupOf(last));
    games.push(bag.splice(other >= 0 ? other : Math.max(0, bag.findIndex(g => g !== last)), 1)[0]);
  }
  return games.map((game, i) => ({ n: i + 1, total: rounds, game, seed: Math.floor(rand() * 2 ** 31), speed: 1.06 ** i, mods: [], double: isDouble(i, rounds) }));
}
// A última rodada vale o dobro, para ninguém desistir antes da hora.
const isDouble = (i, rounds) => rounds >= 3 && i === rounds - 1;

// Modo Corrida: cada rodada é uma pista, sem repetir seguida.
export function buildRace(seed, rounds) {
  const rand = rng(seed), list = [];
  while (list.length < rounds) { let bag = shuffle(TRACKS.map((_, i) => i), rand); if (bag[0] === list.at(-1)) bag = [...bag.slice(1), bag[0]]; list.push(...bag); }
  return list.slice(0, rounds).map((track, i) => ({ n: i + 1, total: rounds, game: 'corrida', track, seed: Math.floor(rand() * 2 ** 31), speed: 1.03 ** i, mods: [] }));
}
// Modo Misturado: a cada três minigames, uma corrida.
export function buildMixed(seed, rounds, pool) {
  const races = buildRace(seed + 1, Math.ceil(rounds / 4)); let r = 0;
  return buildMatch(seed, rounds, pool).map((round, i) => i % 4 === 2 ? { ...races[r++], n: round.n, total: rounds, double: round.double } : round);
}
export const MODES = { minigames: { name: 'Minigames', build: buildMatch, rounds: 5 }, corrida: { name: 'Corrida', build: buildRace, rounds: 3 }, misto: { name: 'Misturado', build: buildMixed, rounds: 6 } };

export const POINTS = [100, 70, 50, 35, 25, 20, 15, 10];
// results: [{id, score, failed, idle}] -> Map id -> {gained, place, win}
// Sobrevivência: conta quem durou mais. Nos outros, quem falhou fica atrás e leva metade. Quem nem tentou leva 0.
export function scoreRound(results, { survival = false, double = false } = {}) {
  const out = new Map(), rank = r => r.idle ? -1 : survival || !r.failed ? 1 : 0;
  for (const r of results) {
    const place = 1 + results.filter(o => rank(o) > rank(r) || (rank(o) === rank(r) && o.score > r.score)).length, k = rank(r);
    let gained = POINTS[Math.min(place, POINTS.length) - 1];
    if (k === 0) gained = r.score > 0 ? Math.round(gained / 10) * 5 : 0;
    if (k < 0) gained = 0;
    out.set(r.id, { gained: double ? gained * 2 : gained, place, win: place === 1 && k === 1 });
  }
  return out;
}

export function finalRank(players) {
  const ahead = (a, b) => b.total - a.total || b.wins - a.wins;
  return [...players].sort(ahead).map(p => ({
    ...p,
    place: 1 + players.filter(o => ahead(o, p) < 0).length,
  }));
}

// Sem vogais, para o sorteio nunca formar palavras.
export const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export function makeCode(rand = Math.random) {
  return Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(rand() * CODE_LETTERS.length)]).join('');
}
export const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
export const cleanName = s => [...String(s ?? '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('') || 'Sem nome';
