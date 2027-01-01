// Textos que aparecem em mais de uma tela.
import { h } from './dom.js';
import { GUIDE, MORE, INFO } from './arenas.js';
import { TRACKS } from './track.js';
import { SURVIVAL } from './rules.js';

const num = (v, n) => v.toFixed(n).replace('.', ',');
export const clock = t => `${Math.floor(t / 60)}:${num(t % 60, 1).padStart(4, '0')}`;
export const titleOf = round => round.game === 'corrida' ? TRACKS[round.track]?.name ?? 'Corrida' : INFO[round.game].name;
// Como foi a rodada de alguém, em poucas palavras.
export function detail(r, game) {
  if (r.gone) return 'Saiu'; if (r.waiting) return 'Entra na próxima'; if (r.score == null) return 'Não jogou';
  if (SURVIVAL.has(game)) return r.failed ? `Aguentou ${num(Math.max(0, r.score), 1)} s` : 'Último de pé';
  const m = MORE[game]; if (m) return r.failed ? typeof m.bad === 'function' ? m.bad(r.score) : m.bad : m.ok(r.score);
  const secs = n => `${num(-r.score / 1000, n)} s`;
  if (r.failed) return { batata: 'Explodiu', naoaperta: 'Errou a hora', pega: 'Ficou sem moedas', esmaga: 'Fraquinho', conta: 'Errou a conta', acha: 'Achou poucos', bandeiras: 'Acertou poucas', contas: 'Errou as contas', memoria: 'Esqueceu tudo', batatinha: 'Não chegou', corrida: 'Ficou para trás', mira: 'Mira ruim' }[game];
  return { batata: 'Escapou', naoaperta: secs(2), pega: `${r.score} moedas`, esmaga: `${r.score} toques`, conta: `Acertou em ${secs(1)}`, acha: `Achou ${r.score}`, bandeiras: `${r.score} bandeiras`, contas: `${r.score} contas`, memoria: `${r.score} sequências`, batatinha: r.score > 500 ? `Chegou em ${num(1000 - r.score, 1)} s` : 'Quase chegou', corrida: r.score > 500 ? clock(1000 - r.score) : 'Não terminou', mira: `${r.score} pontos` }[game];
}
// Recorde guardado, em texto.
export const recordText = (game, score) => score == null ? null : SURVIVAL.has(game) ? `${num(score, 1)} s` : detail({ score, failed: false }, game).replace(/^(Chegou|Acertou|Saiu) em /, '').replace(/^Errou por /, 'erro de ').replace(/^Achou /, '');
export function keysBlock(game, touch) {
  const g = GUIDE[game], block = (title, list, cls) => h('div' + cls, h('h4', title), list.map(([k, v]) => h('p', h('kbd', k), ` ${v}`)));
  return touch ? [block('No celular', g.cel, '.mine'), block('No computador', g.pc, '')] : [block('No computador', g.pc, '.mine'), block('No celular', g.cel, '')];
}
