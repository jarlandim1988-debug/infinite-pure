// Missões e skins. O progresso fica guardado só neste aparelho.
// skin 0 = nenhuma; a skin de cada missão tem o mesmo número dela.
export const MISSIONS = [
  { id: 1, skin: 'Boné', title: 'Primeira festa', desc: 'Termine 1 partida', key: 'partidas', goal: 1 },
  { id: 2, skin: 'Chapéu de festa', title: 'Maratona', desc: 'Termine 1 partida de 10 minigames', key: 'maratonas', goal: 1 },
  { id: 3, skin: 'Capacete', title: 'Intocável', desc: 'Sobreviva ao Desvia! 3 vezes', key: 'desvios', goal: 3 },
  { id: 4, skin: 'Cartola', title: 'Cofrinho cheio', desc: 'Junte 50 moedas no Pega tudo!', key: 'moedas', goal: 50 },
  { id: 5, skin: 'Faixa ninja', title: 'Dedo nervoso', desc: 'Dê 40 toques em um Esmaga!', key: 'toques', goal: 40 },
  { id: 6, skin: 'Óculos escuros', title: 'Reflexo de raio', desc: 'Aperte em até 0,35 s no Não aperta!', key: 'raio', goal: 1 },
  { id: 7, skin: 'Moicano', title: 'Batata quente', desc: 'Escape da Batata-bomba! 5 vezes', key: 'escapes', goal: 5 },
  { id: 8, skin: 'Tapa-olho', title: 'Olho de águia', desc: 'Ache 8 diferentes em uma rodada', key: 'achados', goal: 8 },
  { id: 9, skin: 'Unicórnio', title: 'Mira perfeita', desc: 'Faça 240 pontos em um Na mosca!', key: 'mira', goal: 240 },
  { id: 10, skin: 'Fones', title: 'Turma reunida', desc: 'Termine 1 partida online com 3 pessoas', key: 'turma', goal: 1 },
  { id: 11, skin: 'Coroa', title: 'Campeão', desc: 'Vença 3 partidas', key: 'vitorias', goal: 3 },
  { id: 13, skin: 'Viking', title: 'Pernas de mola', desc: 'Chegue ao fim do Pula! 3 vezes', key: 'pulos', goal: 3 },
  { id: 14, skin: 'Chef', title: 'Garçom profissional', desc: 'Não derrube os pratos no Equilibra! 3 vezes', key: 'pratos', goal: 3 },
  { id: 15, skin: 'Super-herói', title: 'Sempre na frente', desc: 'Fique em 1º em 10 rodadas', key: 'primeiros', goal: 10 },
  { id: 16, skin: 'Astronauta', title: 'Longe demais', desc: 'Termine 10 partidas', key: 'partidas', goal: 10 },
  { id: 17, skin: 'Zumbi', title: 'Morto-vivo', desc: 'Falhe em 15 rodadas', key: 'falhas', goal: 15 },
  { id: 18, skin: 'Congelado', title: 'Sangue frio', desc: 'Passe por 3 rodadas com gelo no chão', key: 'gelo', goal: 3 },
  { id: 19, skin: 'Neon', title: 'Calculadora humana', desc: 'Acerte o Conta aí! 5 vezes', key: 'contas', goal: 5 },
  { id: 12, skin: 'Lenda dourada', title: 'Lenda', desc: 'Complete todas as outras missões', key: 'outras', goal: 18 },
];
const KEYS = [...new Set(MISSIONS.map(m => m.key))].filter(k => k !== 'outras');

export function loadStats(text) {
  let raw = {};
  try { raw = JSON.parse(text) ?? {}; } catch {}
  return Object.fromEntries(KEYS.map(k => [k, Number.isFinite(raw[k]) && raw[k] > 0 ? raw[k] : 0]));
}
export function progress(stats, m) {
  const v = m.key === 'outras' ? MISSIONS.filter(o => o !== m && isDone(stats, o)).length : stats[m.key];
  return Math.min(m.goal, v);
}
export const isDone = (stats, m) => progress(stats, m) >= m.goal;
export const hasSkin = (stats, id) => id === 0 || MISSIONS.some(m => m.id === id && isDone(stats, m));

// Aplica uma mudança e devolve as missões que acabaram de ser completadas.
function track(stats, change) {
  const before = MISSIONS.filter(m => isDone(stats, m));
  change(stats);
  return MISSIONS.filter(m => isDone(stats, m) && !before.includes(m));
}
export const afterRound = (stats, game, { score, failed, spot }, mods = []) => track(stats, s => {
  if (failed) { s.falhas++; return; }
  if (spot === 1) s.primeiros++;
  if (mods.includes('gelo')) s.gelo++;
  if (game === 'pula') s.pulos++;
  if (game === 'equilibra') s.pratos++;
  if (game === 'conta') s.contas++;
  if (game === 'desvia') s.desvios++;
  if (game === 'batata') s.escapes++;
  if (game === 'pega') s.moedas += Math.max(0, score);
  if (game === 'naoaperta' && -score <= 350) s.raio++;
  if (game === 'esmaga') s.toques = Math.max(s.toques, score);
  if (game === 'acha') s.achados = Math.max(s.achados, score);
  if (game === 'mira') s.mira = Math.max(s.mira, score);
});
export const afterMatch = (stats, { rounds, won, humans }) => track(stats, s => {
  s.partidas++;
  if (rounds === 10) s.maratonas++;
  if (won) s.vitorias++;
  if (humans >= 3) s.turma++;
});
