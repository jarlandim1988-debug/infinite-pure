// Regras puras: sorteio, dificuldade e pontuação. Nada aqui toca na tela.
export const GAMES = ['desvia', 'batata', 'naoaperta', 'pega', 'esmaga', 'pula', 'equilibra', 'conta', 'acha', 'mira', 'bandeiras', 'corcerta', 'batatinha', 'memoria', 'contas',
  'bolas', 'entrega', 'labirinto', 'voa', 'torre', 'giragira', 'balao', 'pescaria', 'lenhador', 'cortrocada', 'letra', 'copos', 'danca', 'crono'];
// Caos que os minigames sabem fazer. Fora das partidas desde a versão 8, a pedido do dono do jogo.
export const MODS = ['invertido', 'girando', 'gelo', 'gigante'];
export const DURATION = { desvia: 12, batata: 15, naoaperta: 10, pega: 12, esmaga: 6, pula: 12, equilibra: 12, conta: 11, acha: 10, mira: 12, bandeiras: 14, corcerta: 15, batatinha: 16, memoria: 18, contas: 12, bolas: 12, entrega: 15, labirinto: 20, voa: 13, torre: 16, giragira: 13, balao: 14, pescaria: 15, lenhador: 10, cortrocada: 12, letra: 12, copos: 20, danca: 14, crono: 12, corrida: 150 };
export const TIMES = { roulette: 2, order: 1.5, grace: 3, scores: 3.5, tutorial: 20, hurry: 20 };
export const MAX_PLAYERS = 8;
export const MAX_ROUNDS = 10;
export const SKINS = 47; // de 1 a 31 por missão, de 32 a 47 na loja
export const TRAILS_MAX = 8, DANCES_MAX = 10, KARTS_MAX = 7;
export const BUDDIES = 12;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Sorteia por "saquinho": todos os minigames saem uma vez antes de repetir.
export function buildMatch(seed, rounds) {
  const rand = rng(seed);
  const games = [];
  while (games.length < rounds) {
    let bag = shuffle(GAMES, rand);
    while (bag[0] === games.at(-1)) bag = shuffle(GAMES, rand);
    games.push(...bag);
  }
  return games.slice(0, rounds).map((game, i) => ({
    n: i + 1,
    total: rounds,
    game,
    seed: Math.floor(rand() * 2 ** 31),
    speed: 1.06 ** i,
    mods: [],
  }));
}

// Modo Corrida: cada rodada é uma pista, sem repetir seguida.
export function buildRace(seed, rounds) {
  const rand = rng(seed), list = [];
  while (list.length < rounds) { let bag = shuffle([0, 1, 2], rand); if (bag[0] === list.at(-1)) bag = [...bag.slice(1), bag[0]]; list.push(...bag); }
  return list.slice(0, rounds).map((track, i) => ({ n: i + 1, total: rounds, game: 'corrida', track, seed: Math.floor(rand() * 2 ** 31), speed: 1.03 ** i, mods: [] }));
}

// results: [{id, score, failed}] -> Map id -> {gained, place}
export function scoreRound(results) {
  const out = new Map();
  const ok = results.filter(r => !r.failed);
  for (const r of results) {
    if (r.failed) { out.set(r.id, { gained: 0, place: null }); continue; }
    const place = 1 + ok.filter(o => o.score > r.score).length;
    out.set(r.id, { gained: [100, 70, 50][place - 1] ?? 30, place });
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
