// Configurações do jogador, guardadas neste navegador.
const DEFAULT = { size: 100, opacity: 95, swap: false, vibrate: true, volume: 100, quality: 'auto' };
const LIMITS = { size: [60, 160], opacity: [30, 100], volume: [0, 100] };
export function clean(raw) {
  const s = { ...DEFAULT };
  if (!raw || typeof raw !== 'object') return s;
  for (const [k, [a, b]] of Object.entries(LIMITS)) if (Number.isFinite(raw[k])) s[k] = Math.max(a, Math.min(b, Math.round(raw[k])));
  for (const k of ['swap', 'vibrate']) if (typeof raw[k] === 'boolean') s[k] = raw[k];
  if (['auto', 'alta', 'leve'].includes(raw.quality)) s.quality = raw.quality;
  return s;
}
export const settings = (() => { try { return clean(JSON.parse(localStorage.getItem('ip-config'))); } catch { return clean(); } })();
export const buzz = ms => { if (settings.vibrate) navigator.vibrate?.(ms); };

const $ = id => document.getElementById(id);
export function setupSettings(onChange) {
  const box = $('settings');
  const paint = () => {
    const r = document.documentElement.style; r.setProperty('--b', settings.size / 100); r.setProperty('--o', settings.opacity / 100); document.body.classList.toggle('swap', settings.swap);
    for (const k of ['size', 'opacity', 'volume']) { $('cfg-' + k).value = settings[k]; $('out-' + k).textContent = settings[k] + '%'; }
    for (const k of ['swap', 'vibrate']) $('cfg-' + k).checked = settings[k];
    for (const b of $('cfg-quality').children) b.setAttribute('aria-pressed', b.dataset.q === settings.quality);
    onChange(settings);
  };
  const set = change => { Object.assign(settings, clean({ ...settings, ...change })); try { localStorage.setItem('ip-config', JSON.stringify(settings)); } catch {} paint(); };
  for (const k of ['size', 'opacity', 'volume']) $('cfg-' + k).oninput = e => set({ [k]: +e.target.value });
  for (const k of ['swap', 'vibrate']) $('cfg-' + k).onchange = e => { set({ [k]: e.target.checked }); buzz(30); };
  for (const b of $('cfg-quality').children) b.onclick = () => set({ quality: b.dataset.q });
  for (const b of $('cfg-presets').children) b.onclick = () => set({ size: +b.dataset.size });
  $('cfg-reset').onclick = () => set(DEFAULT);
  $('cfg-close').onclick = () => box.close();
  for (const b of document.querySelectorAll('.openSettings')) b.onclick = () => box.showModal();
  paint();
}
