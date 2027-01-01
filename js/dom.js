// Ajudantes de página: criar elementos, ícones, avisos e perguntas.
export const $ = id => document.getElementById(id);
// h('button.big.green', { onclick }, 'texto', outroElemento). Texto entra sempre como texto, nunca como HTML.
export function h(sel, ...rest) {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (tag === 'button') e.type = 'button';
  for (const r of rest.flat(Infinity)) {
    if (r == null || r === false) continue;
    if (r instanceof Node) e.append(r);
    else if (typeof r === 'object') for (const [k, v] of Object.entries(r)) {
      if (v == null) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
      else if (k === 'data') Object.assign(e.dataset, v);
      else if (typeof v === 'boolean' && !k.startsWith('aria-')) e.toggleAttribute(k, v);
      else e.setAttribute(k, v);
    } else e.append(String(r));
  }
  return e;
}
export const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const ICONS = {
  lock: '<path d="M6 10V8a6 6 0 1 1 12 0v2h1.500v11h-15V10H6Zm3 0h6V8a3 3 0 0 0-6 0v2Z"/>', check: '<path d="m4 12.500 3-3 3.500 3.500L18 5.500l3 3L10.500 19 4 12.500Z"/>', crown: '<path d="M3 7l5 4 4-7 4 7 5-4-2 12H5L3 7Z"/>',
  gift: '<path d="M4 11h7v10H4V11Zm9 0h7v10h-7V11ZM3 6h4.200A3.300 3.300 0 0 1 12 3a3.300 3.300 0 0 1 4.800 3H21v4H3V6Zm6.300-.2c.8.2 1.700.2 1.700.2S11 4.600 10.200 4.600c-.9 0-1.300.9-.9 1.200Zm3.700.2s.9 0 1.700-.2c.4-.3 0-1.200-.9-1.200C13 4.600 13 6 13 6Z"/>',
  bag: '<path d="M7 8V7a5 5 0 0 1 10 0v1h3l1 13H3L4 8h3Zm2.500 0h5V7a2.500 2.500 0 0 0-5 0v1Z"/>', pad: '<path d="M7 6h10a6 6 0 0 1 5.800 7.500l-.9 3.600a2.900 2.900 0 0 1-5.100 1L15 16H9l-1.800 2.100a2.900 2.900 0 0 1-5.100-1l-.9-3.600A6 6 0 0 1 7 6Zm0 3v2H5v2h2v2h2v-2h2v-2H9V9H7Zm9.500 1a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600Zm-2.600 2.700a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600Z"/>',
  robot: '<path d="M11 2h2v3h5a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h5V2ZM8 9.500a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600Zm8 0a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600ZM8 15v2h8v-2H8Z"/>', x: '<path d="m6.500 4 5.500 5.500L17.500 4 20 6.500 14.500 12l5.500 5.500-2.500 2.500L12 14.500 6.500 20 4 17.500 9.500 12 4 6.500 6.500 4Z"/>',
  star: '<path d="m12 2 3 6.700 7.200.7-5.400 4.900 1.600 7.200L12 17.700l-6.400 3.800 1.600-7.200L1.800 9.400 9 8.700 12 2Z"/>', flag: '<path d="M5 2h2.500v1.500H19l-2.500 4L19 11.500H7.500V22H5V2Z"/>',
};
export function icon(name) { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico">${ICONS[name]}</svg>`; return t.content.firstChild; }
export const coins = n => h('span.price', h('span.coin'), Number(n).toLocaleString('pt-BR'));

// Aviso que sobe por alguns segundos.
export function toast(title, text, pic, ms = 4200) {
  const d = h('div', pic ?? h('span.tick', icon('star')), h('span', h('b', title), text)); $('toasts').append(d);
  setTimeout(() => { d.classList.add('bye'); setTimeout(() => d.remove(), 300); }, ms);
}
// Pergunta com dois botões. Devolve true ou false.
export function ask({ title, text = '', yes = 'Sim', no = 'Agora não', pic }) {
  return new Promise(ok => {
    const box = $('ask'); $('askTitle').textContent = title; $('askText').replaceChildren(...[text].flat()); $('askPic').replaceChildren(...(pic ? [pic] : [])); $('askYes').textContent = yes; $('askNo').textContent = no; $('askNo').hidden = !no;
    let answer = false; $('askYes').onclick = () => { answer = true; box.close(); }; $('askNo').onclick = () => box.close(); box.onclose = () => ok(answer); box.showModal();
  });
}
