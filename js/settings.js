// Configurações do jogador, guardadas sozinhas neste navegador.
import { $, h } from './dom.js';

export const DEFAULT = { size: 100, opacity: 95, sense: 100, swap: false, vibrate: true, music: 55, sound: 90, voice: 90, quality: 'auto', skip: false };
const LIMITS = { size: [60, 160], opacity: [30, 100], sense: [60, 160], music: [0, 100], sound: [0, 100], voice: [0, 100] };
export function clean(raw) {
  const s = { ...DEFAULT };
  if (!raw || typeof raw !== 'object') return s;
  if (Number.isFinite(raw.volume) && raw.sound == null) raw = { ...raw, sound: raw.volume, voice: raw.volume, music: raw.volume * 0.6 }; // versões antigas tinham um volume só
  for (const [k, [a, b]] of Object.entries(LIMITS)) if (Number.isFinite(raw[k])) s[k] = Math.max(a, Math.min(b, Math.round(raw[k])));
  for (const k of ['swap', 'vibrate', 'skip']) if (typeof raw[k] === 'boolean') s[k] = raw[k];
  if (['auto', 'alta', 'leve'].includes(raw.quality)) s.quality = raw.quality;
  return s;
}
export const settings = (() => { try { const s = clean(JSON.parse(localStorage.getItem('ip-config'))); if (localStorage.getItem('ip-mudo') === '1' && !localStorage.getItem('ip-config')) s.music = s.sound = s.voice = 0; return s; } catch { return clean(); } })();
export const buzz = ms => { if (settings.vibrate) try { navigator.vibrate?.(ms); } catch {} };

const ranges = { music: 'Música', sound: 'Efeitos', voice: 'Narrador', size: 'Tamanho dos botões', opacity: 'Visibilidade dos botões', sense: 'Sensibilidade do direcional' };
export function setupSettings({ onChange, onTry = () => {} }) {
  const box = $('settings'), out = {}, inp = {}, checks = {};
  const range = k => h('div.field', h('label', { for: 'cfg-' + k }, ranges[k], out[k] = h('output')), inp[k] = h('input', { id: 'cfg-' + k, type: 'range', min: LIMITS[k][0], max: LIMITS[k][1], step: 5, oninput: e => set({ [k]: +e.target.value }), onchange: () => onTry(k) }));
  const check = (k, text) => h('label.check', checks[k] = h('input', { id: 'cfg-' + k, type: 'checkbox', onchange: e => { set({ [k]: e.target.checked }); buzz(30); } }), text);
  const quality = h('div.chips', { id: 'cfg-quality' }, [['auto', 'Automática'], ['alta', 'Alta'], ['leve', 'Leve']].map(([q, t]) => h('button', { data: { q }, onclick: () => set({ quality: q }) }, t)));
  box.replaceChildren(
    h('h2', { id: 'cfgTitle' }, 'Configurações'),
    h('section', h('h3', 'Som'), range('music'), range('sound'), range('voice')),
    h('section', h('h3', 'Botões do celular'),
      h('div', { id: 'cfg-demo', 'aria-hidden': 'true' }, h('button.left', { tabindex: -1 }, '◀'), h('button.act', { tabindex: -1 }, 'PULAR')),
      range('size'), h('div.chips', { id: 'cfg-presets' }, [[75, 'Pequeno'], [100, 'Normal'], [130, 'Grande'], [160, 'Enorme']].map(([n, t]) => h('button', { data: { size: n }, onclick: () => set({ size: n }) }, t))),
      range('opacity'), range('sense'), check('swap', 'Trocar os botões de lado (canhoto)'), check('vibrate', 'Vibrar ao tocar')),
    h('section', h('h3', 'Jogo'), h('span.cap', 'Qualidade do 3D'), quality, check('skip', 'Pular o tutorial dos jogos que já joguei')),
    h('div.row', h('button.big.white', { id: 'cfg-reset', onclick: () => set(DEFAULT) }, 'Padrão'), h('button.big.green', { id: 'cfg-close', onclick: () => box.close() }, 'Pronto')),
    h('p.fine', 'Tudo é salvo sozinho neste navegador. Música, efeitos e narração feitos com ', h('a', { href: 'https://elevenlabs.io', target: '_blank', rel: 'noopener' }, 'ElevenLabs'), '.'));
  const paint = () => {
    const r = document.documentElement.style; r.setProperty('--b', settings.size / 100); r.setProperty('--o', settings.opacity / 100); document.body.classList.toggle('swap', settings.swap);
    for (const k in ranges) { inp[k].value = settings[k]; out[k].textContent = settings[k] + '%'; }
    for (const k in checks) checks[k].checked = settings[k];
    for (const b of quality.children) b.setAttribute('aria-pressed', b.dataset.q === settings.quality);
    onChange(settings);
  };
  const set = change => { Object.assign(settings, clean({ ...settings, ...change })); try { localStorage.setItem('ip-config', JSON.stringify(settings)); } catch {} paint(); };
  for (const b of document.querySelectorAll('.openSettings')) b.onclick = () => { box.showModal(); box.scrollTop = 0; };
  paint();
}
