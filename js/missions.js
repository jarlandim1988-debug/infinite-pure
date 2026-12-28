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
  { id: 18, skin: 'Congelado', title: 'Sangue frio', desc: 'Termine 3 corridas na pista Pico Gelado', key: 'gelo', goal: 3 },
  { id: 19, skin: 'Neon', title: 'Calculadora humana', desc: 'Acerte o Conta aí! 5 vezes', key: 'contas', goal: 5 },
  { id: 20, skin: 'Pirata', title: 'Lobo do mar', desc: 'Pesque 15 peixes na Pescaria!', key: 'peixes', goal: 15 },
  { id: 21, skin: 'Mago', title: 'Nada na manga', desc: 'Passe pelo jogo dos Copos! 3 vezes', key: 'copos', goal: 3 },
  { id: 22, skin: 'Caubói', title: 'Rodeio', desc: 'Fique de pé no Gira-gira! 3 vezes', key: 'giras', goal: 3 },
  { id: 23, skin: 'Gorro de Natal', title: 'Entrega especial', desc: 'Faça 15 entregas na Entrega rápida!', key: 'entregas', goal: 15 },
  { id: 24, skin: 'Anjo', title: 'Nas nuvens', desc: 'Chegue ao fim do Voa! 3 vezes', key: 'voos', goal: 3 },
  { id: 25, skin: 'Diabinho', title: 'Pé na tábua', desc: 'Fique em 1º em 3 corridas', key: 'corridas', goal: 3 },
  { id: 26, skin: 'Abelha', title: 'Fôlego de aço', desc: 'Faça 240 pontos em um Balão!', key: 'balao', goal: 240 },
  { id: 27, skin: 'Formatura', title: 'Aluno nota 10', desc: 'Acerte 40 perguntas nos jogos de bandeiras, capitais, contas e letras', key: 'respostas', goal: 40 },
  { id: 28, skin: 'Flores', title: 'Pé de valsa', desc: 'Acerte 16 passos em uma Dança!', key: 'passos', goal: 16 },
  { id: 29, skin: 'Lava', title: 'Arranha-céu', desc: 'Empilhe 10 blocos em uma Torre!', key: 'andares', goal: 10 },
  { id: 30, skin: 'Chiclete', title: 'Relógio suíço', desc: 'Erre por até 0,10 s no Cronômetro!', key: 'crono', goal: 1 },
  { id: 31, skin: 'Sombra', title: 'Senso de direção', desc: 'Ache a saída do Labirinto! 3 vezes', key: 'labirintos', goal: 3 },
  { id: 12, skin: 'Lenda dourada', title: 'Lenda', desc: 'Complete todas as outras missões', key: 'outras', goal: 30 },
];
const KEYS = [...new Set(MISSIONS.map(m => m.key))].filter(k => k !== 'outras');

export function loadStats(text) {
  let raw = {};
  try { raw = JSON.parse(text) ?? {}; } catch {}
  const stats = Object.fromEntries(KEYS.map(k => [k, Number.isFinite(raw[k]) && raw[k] > 0 ? raw[k] : 0]));
  // quem já era Lenda quando havia menos missões continua sendo
  stats.lenda = raw.lenda === 1 || MISSIONS.every(m => m.id === 12 || m.id > 19 || progress(stats, m) >= m.goal) ? 1 : 0;
  return stats;
}
export function progress(stats, m) {
  if (m.key === 'outras' && stats.lenda) return m.goal;
  const v = m.key === 'outras' ? MISSIONS.filter(o => o !== m && isDone(stats, o)).length : stats[m.key];
  return Math.min(m.goal, v);
}
export const isDone = (stats, m) => progress(stats, m) >= m.goal;
export const hasSkin = (stats, id) => id === 0 || MISSIONS.some(m => m.id === id && isDone(stats, m));

// Aplica uma mudança e devolve as missões que acabaram de ser completadas.
function track(stats, change) {
  const before = MISSIONS.filter(m => isDone(stats, m));
  change(stats);
  if (progress(stats, MISSIONS.find(m => m.id === 12)) >= 30) stats.lenda = 1;
  return MISSIONS.filter(m => isDone(stats, m) && !before.includes(m));
}
export const afterRound = (stats, game, { score, failed, spot }, iceTrack = false) => track(stats, s => {
  if (failed) { s.falhas++; return; }
  if (spot === 1) s.primeiros++;
  if (iceTrack && score > 500) s.gelo++;
  if (game === 'pula') s.pulos++;
  if (game === 'equilibra') s.pratos++;
  if (game === 'conta') s.contas++;
  if (game === 'desvia') s.desvios++;
  if (game === 'batata') s.escapes++;
  if (game === 'pega') s.moedas += Math.max(0, score);
  if (game === 'naoaperta' && -score <= 350) s.raio++;
  if (game === 'esmaga') s.toques = Math.max(s.toques, score);
  if (game === 'acha') s.achados = Math.max(s.achados, score);
  if (game === 'pescaria') s.peixes += score;
  if (game === 'entrega') s.entregas += score;
  if (['bandeiras', 'capitais', 'contas', 'letra'].includes(game)) s.respostas += score;
  if (game === 'copos') s.copos++;
  if (game === 'giragira') s.giras++;
  if (game === 'voa') s.voos++;
  if (game === 'labirinto') s.labirintos++;
  if (game === 'corrida' && spot === 1) s.corridas++;
  if (game === 'balao') s.balao = Math.max(s.balao, score);
  if (game === 'danca') s.passos = Math.max(s.passos, score);
  if (game === 'torre') s.andares = Math.max(s.andares, score);
  if (game === 'crono' && -score <= 100) s.crono++;
  if (game === 'mira') s.mira = Math.max(s.mira, score);
});
export const afterMatch = (stats, { rounds, won, humans }) => track(stats, s => {
  s.partidas++;
  if (rounds === 10) s.maratonas++;
  if (won) s.vitorias++;
  if (humans >= 3) s.turma++;
});
