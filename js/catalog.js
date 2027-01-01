// O que existe para vestir e quanto custa. Skins 1 a 31 vêm das missões; o resto se compra com moedas do jogo.
import { rng, shuffle } from './rules.js';

const shop = list => list.map(([id, name, price]) => ({ id, name, price }));
export const ITEMS = {
  skin: shop([[32, 'Hélice', 350], [33, 'Ovo frito', 300], [34, 'Patinho', 350], [35, 'Laço gigante', 300], [36, 'Abajur', 450], [37, 'Bolo', 450], [38, 'Sorvete', 400], [39, 'Hambúrguer', 400], [40, 'Vaso de planta', 350], [41, 'Rosquinha', 400], [42, 'Bombeiro', 450], [43, 'Detetive', 500], [47, 'Chocolate', 900], [44, 'Arco-íris', 1500], [45, 'Galáxia', 1800], [46, 'Holograma', 2000]]),
  trail: shop([[1, 'Estrelas', 300], [2, 'Corações', 300], [4, 'Bolhas', 350], [5, 'Notas musicais', 400], [7, 'Confete', 450], [3, 'Fogo', 600], [8, 'Raios', 700], [6, 'Arco-íris', 900]]),
  dance: shop([[1, 'Passinho', 300], [2, 'Robozinho', 300], [10, 'Bate-cabeça', 350], [5, 'Helicóptero', 400], [6, 'Sambadinha', 400], [3, 'Minhoca', 450], [7, 'Cambalhota', 450], [4, 'Moonwalk', 500], [9, 'Coreografia', 500], [8, 'Levitar', 600]]),
  kart: shop([[1, 'Banheira', 500], [2, 'Carrinho de mercado', 500], [5, 'Sofá', 600], [6, 'Abóbora', 700], [3, 'Fórmula P', 800], [4, 'Disco voador', 1000], [7, 'Foguetinho', 1200]]),
};
export const KINDS = { skin: 'Skins', trail: 'Rastros', dance: 'Danças', kart: 'Karts' };
export const NONE = { skin: 'Sem skin', trail: 'Sem rastro', dance: 'Da personagem', kart: 'Clássico' };
export const find = (kind, id) => ITEMS[kind]?.find(i => i.id === id) ?? null;

// Três ofertas por dia, iguais para todo mundo.
export const OFF = 0.3;
const number = day => [...day].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
export function offers(day) {
  const rand = rng(number(day)), pick = kind => { const list = shuffle(ITEMS[kind], rand); return { kind, ...list[0] }; };
  return ['skin', ...shuffle(['trail', 'dance', 'kart'], rand).slice(0, 2)].map(pick).map(i => ({ ...i, was: i.price, price: Math.round(i.price * (1 - OFF) / 10) * 10 }));
}
export const priceOf = (kind, id, day) => offers(day).find(o => o.kind === kind && o.id === id)?.price ?? find(kind, id)?.price ?? null;
