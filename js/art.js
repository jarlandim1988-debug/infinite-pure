// Desenhos feitos por código. Cada boneco cabe em um círculo de raio 1.
export const INK = '#1c1230';
export const BUDDIES = [
  { name: 'Sapo', color: '#4fd14b' }, { name: 'Gato', color: '#ff9b3d' }, { name: 'Fantasma', color: '#ffffff' }, { name: 'Tomate', color: '#ff4b4b' },
  { name: 'Robô', color: '#8fd3ff' }, { name: 'Pintinho', color: '#ffe14a' }, { name: 'Polvo', color: '#c77dff' }, { name: 'Porco', color: '#ff9ecb' },
];
export function shape(c, fill, path, lw = 0.1) {
  c.beginPath(); path(c); c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK;
  if (fill) { c.fillStyle = fill; c.fill(); }
  c.stroke();
}
const dot = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); };
const circ = (x, y, r) => c => c.arc(x, y, r, 0, Math.PI * 2);
const poly = (...p) => c => { p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
const box = (x, y, w, h, r) => c => c.roundRect(x, y, w, h, r);

// mood: feliz | panico | tonto
export function buddy(c, x, y, r, i, { mood = 'feliz', squash = 0, tilt = 0, look = 0, skin = 0 } = {}) {
  const col = skin === 12 ? '#ffc928' : BUDDIES[i]?.color ?? '#fff';
  c.save(); c.translate(x, y); c.rotate(tilt); c.translate(0, squash * r); c.scale(r * (1 + squash * 0.6), r * (1 - squash));
  let ey = -0.12;
  if (i === 1) { shape(c, col, poly([-.85, -.3], [-.78, -1.15], [-.15, -.8])); shape(c, col, poly([.85, -.3], [.78, -1.15], [.15, -.8])); }
  if (i === 7) { shape(c, col, poly([-.85, -.4], [-.9, -1], [-.3, -.85])); shape(c, col, poly([.85, -.4], [.9, -1], [.3, -.85])); }
  if (i === 4) { shape(c, null, poly([0, -.7], [0, -1.15])); shape(c, '#ff4b4b', circ(0, -1.2, .14)); }
  if (i === 6) for (const k of [-.72, -.25, .25, .72]) shape(c, col, circ(k, .75, .27));
  if (i === 5) { shape(c, null, c => { c.moveTo(0, -.9); c.lineTo(-.18, -1.25); c.moveTo(0, -.9); c.lineTo(.12, -1.3); }); }
  // corpo
  if (i === 2) shape(c, col, c => { c.moveTo(-.85, .95); c.lineTo(-.85, -.1); c.arc(0, -.1, .85, Math.PI, 0); c.lineTo(.85, .95); c.lineTo(.5, .65); c.lineTo(.2, .95); c.lineTo(-.2, .65); c.lineTo(-.5, .95); c.closePath(); });
  else if (i === 4) shape(c, col, box(-.85, -.75, 1.7, 1.6, .25));
  else if (i === 0) { shape(c, col, c => c.ellipse(0, .15, .98, .8, 0, 0, 7)); shape(c, col, circ(-.45, -.6, .34)); shape(c, col, circ(.45, -.6, .34)); ey = -.6; }
  else shape(c, col, circ(0, 0, .92));
  if (i === 3) shape(c, '#2fae4a', poly([0, -.62], [-.5, -.75], [-.2, -.95], [0, -1.25], [.2, -.95], [.5, -.75]), .08);
  // olhos
  const ex = i === 0 ? .45 : .34;
  for (const s of [-1, 1]) {
    if (mood === 'tonto') { c.lineWidth = .1; c.strokeStyle = INK; c.beginPath(); c.moveTo(s * ex - .13, ey - .13); c.lineTo(s * ex + .13, ey + .13); c.moveTo(s * ex + .13, ey - .13); c.lineTo(s * ex - .13, ey + .13); c.stroke(); }
    else { shape(c, '#fff', circ(s * ex, ey, mood === 'panico' ? .25 : .21), .07); dot(c, s * ex + look * .08, ey + .02, mood === 'panico' ? .07 : .11, INK); }
  }
  // boca ou bico
  if (i === 5) shape(c, '#ff8a1f', poly([-.2, .12], [.2, .12], [0, .42]), .07);
  else if (i === 7) { shape(c, '#ff6fae', c => c.ellipse(0, .25, .32, .22, 0, 0, 7), .07); dot(c, -.11, .25, .06, INK); dot(c, .11, .25, .06, INK); }
  else if (mood === 'panico') shape(c, '#7a1030', c => c.ellipse(0, .38, .2, .25, 0, 0, 7), .07);
  else if (mood === 'tonto') shape(c, null, c => { c.moveTo(-.25, .42); c.quadraticCurveTo(0, .2, .25, .42); }, .08);
  else shape(c, '#7a1030', c => { c.moveTo(-.32, .22); c.quadraticCurveTo(0, .75, .32, .22); c.closePath(); }, .07);
  if (skin) wear(c, skin, [-.82, -.72, -.84, -.72, -.68, -.84, -.84, -.8][i] ?? -.8, ex, ey);
  c.restore();
}

// Skins, desenhadas por cima do boneco. top: alto da cabeça; ex, ey: olhos.
function wear(c, skin, top, ex, ey) {
  c.save();
  if (skin === 1) { c.translate(0, top); shape(c, '#ff3d5a', c => { c.moveTo(-.62, .12); c.bezierCurveTo(-.62, -.62, .62, -.62, .62, .12); c.closePath(); }); shape(c, '#c81f3c', box(.1, 0, .95, .2, .1), .08); shape(c, '#fff', circ(0, -.44, .08), .06); }
  if (skin === 2) { c.translate(0, top); shape(c, '#38b6ff', poly([-.48, .1], [.48, .1], [0, -1])); c.save(); c.beginPath(); poly([-.48, .1], [.48, .1], [0, -1])(c); c.clip(); c.fillStyle = '#ffd21f'; for (const k of [-.15, -.55]) c.fillRect(-1, k, 2, .16); c.restore(); shape(c, '#ff3d8b', circ(0, -1, .17), .08); }
  if (skin === 3) { c.translate(0, top); shape(c, '#ffb400', c => { c.arc(0, .1, .68, Math.PI, 0); c.closePath(); }); shape(c, '#ffd86b', box(-.13, -.68, .26, .72, .1), .07); shape(c, '#ffb400', box(-.95, .02, 1.9, .2, .1), .09); }
  if (skin === 4) { c.translate(0, top); shape(c, '#33284d', box(-.5, -.9, 1, 1, .08)); c.fillStyle = '#ffd21f'; c.fillRect(-.45, -.18, .9, .2); shape(c, '#33284d', box(-.88, .02, 1.76, .18, .09), .08); }
  if (skin === 5) { const y = Math.max(top + .2, ey - .42); shape(c, '#ff3d3d', poly([.8, y + .05], [1.4, y - .3], [1.3, y + .02], [1.45, y + .3]), .08); shape(c, '#ff3d3d', box(-.93, y - .1, 1.86, .24, .08), .08); shape(c, '#e8e8f5', box(-.24, y - .13, .48, .3, .06), .07); }
  if (skin === 6) { for (const s of [-1, 1]) { shape(c, '#1c1230', box(s * ex - .29, ey - .17, .58, .38, .13), .06); c.fillStyle = '#ffffff88'; c.fillRect(s * ex - .16, ey - .08, .12, .07); } shape(c, null, poly([-ex, ey - .13], [ex, ey - .13]), .1); }
  if (skin === 7) { c.translate(0, top); ['#ff3d8b', '#ff7a1a', '#2fe04f', '#ff7a1a', '#ff3d8b'].forEach((k, n) => { c.save(); c.translate((n - 2) * .22, Math.abs(n - 2) * .06); c.rotate((n - 2) * .22); shape(c, k, poly([-.2, .2], [.2, .2], [0, n === 2 ? -.9 : -.7]), .08); c.restore(); }); }
  if (skin === 8) { shape(c, null, poly([-.85, ey - .3], [.85, ey + .02]), .09); shape(c, '#1c1230', c => { c.moveTo(ex - .28, ey - .22); c.lineTo(ex + .28, ey - .14); c.quadraticCurveTo(ex + .26, ey + .3, ex, ey + .3); c.quadraticCurveTo(ex - .26, ey + .26, ex - .28, ey - .22); }, .05); }
  if (skin === 9) { c.translate(0, top); for (const [x, k] of [[-.42, '#ff8fc7'], [.42, '#8fd3ff'], [-.22, '#c77dff'], [.22, '#ffe14a']]) shape(c, k, circ(x, .04, .2), .07); shape(c, '#fff3c4', poly([-.17, 0], [.17, 0], [.06, -1.05]), .08); c.lineWidth = .06; for (const k of [-.25, -.5]) { c.beginPath(); c.moveTo(-.1, k + .06); c.lineTo(.13, k - .06); c.stroke(); } }
  if (skin === 10) { shape(c, null, c => c.arc(0, -.05, 1.02, Math.PI * 1.08, Math.PI * 1.92), .3); c.strokeStyle = '#7a4dff'; c.lineWidth = .15; c.beginPath(); c.arc(0, -.05, 1.02, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); for (const s of [-1, 1]) shape(c, '#2fe04f', box(s * .98 - .17, -.35, .34, .62, .15), .09); }
  if (skin === 11) { c.translate(0, top); shape(c, '#ffd21f', poly([-.6, .14], [-.7, -.6], [-.33, -.25], [0, -.78], [.33, -.25], [.7, -.6], [.6, .14])); for (const [x, y, k] of [[-.32, -.02, '#ff3d5a'], [0, -.08, '#38b6ff'], [.32, -.02, '#2fe04f']]) shape(c, k, circ(x, y, .1), .05); }
  if (skin === 12) { shape(c, null, c => c.ellipse(0, top - .42, .55, .17, 0, 0, 7), .26); c.strokeStyle = '#fff3a0'; c.lineWidth = .13; c.beginPath(); c.ellipse(0, top - .42, .55, .17, 0, 0, 7); c.stroke(); for (const [x, y, r] of [[-.95, -.6, .24], [.98, -.3, .2], [-.9, .7, .18], [.8, .75, .26]]) star(c, x, y, r, '#fff', 5, .3); }
  c.restore();
}

export function thing(c, kind, x, y, r, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(r, r);
  if (kind === 'bigorna') {
    shape(c, '#5b6480', poly([-1.05, -.6], [1, -.6], [.95, -.2], [.4, .1], [.35, .4], [.75, .8], [-.75, .8], [-.35, .4], [-.4, .05], [-1.05, -.25]));
    c.fillStyle = '#8e98b8'; c.fillRect(-.8, -.5, 1.5, .14);
  } else if (kind === 'piano') {
    shape(c, '#7b2d1e', box(-1, -.85, 2, 1.7, .15)); shape(c, '#fff', box(-.85, .05, 1.7, .5, .05), .07);
    c.fillStyle = INK; for (let k = 0; k < 6; k++) c.fillRect(-.66 + k * .24, .05, .12, .3);
    shape(c, '#a8452f', box(-.8, -.65, 1.6, .45, .08), .06);
  } else if (kind === 'vaca') {
    shape(c, '#fff', c => c.ellipse(0, 0, 1, .72, 0, 0, 7)); 
    c.fillStyle = INK; c.beginPath(); c.ellipse(-.45, -.28, .28, .2, .4, 0, 7); c.ellipse(.1, .35, .3, .18, 0, 0, 7); c.fill();
    for (const k of [-.55, -.2, .25, .55]) shape(c, '#fff', box(k - .08, .6, .17, .4, .05), .07);
    shape(c, '#fff', circ(.82, -.38, .4)); shape(c, '#ff9ecb', c => c.ellipse(.95, -.2, .25, .17, 0, 0, 7), .06);
    dot(c, .72, -.5, .07, INK); dot(c, .98, -.5, .07, INK);
  } else if (kind === 'moeda') {
    shape(c, '#ffd21f', circ(0, 0, .92), .12); shape(c, '#ffeb85', circ(0, 0, .58), .07); c.fillStyle = INK; c.fillRect(-.08, -.32, .16, .64);
  } else if (kind === 'falsa') {
    shape(c, '#8d7fa8', circ(0, 0, .92), .12); dot(c, -.33, -.15, .2, INK); dot(c, .33, -.15, .2, INK);
    c.fillStyle = INK; for (const k of [-.36, -.1, .16]) c.fillRect(k, .3, .18, .3);
  } else if (kind === 'bomba') {
    shape(c, '#33284d', circ(0, .1, .85), .1); shape(c, '#33284d', box(-.22, -.95, .44, .3, .05), .08);
    c.fillStyle = '#ffffff55'; c.beginPath(); c.ellipse(-.35, -.25, .2, .12, -.7, 0, 7); c.fill();
    shape(c, null, c => { c.moveTo(0, -.95); c.quadraticCurveTo(.1, -1.4, .5, -1.3); }, .1);
  } else if (kind === 'cacto') {
    for (const s of [-1, 1]) shape(c, '#1f9e4a', box(s * .62 - .2, -.45, .4, .75, .2)), shape(c, '#1f9e4a', box(Math.min(0, s * .62), .05, .62, .3, .12));
    shape(c, '#2fc25d', box(-.36, -1, .72, 2, .34)); c.strokeStyle = '#146b32'; c.lineWidth = .07; for (const x of [-.12, .12]) { c.beginPath(); c.moveTo(x, -.7); c.lineTo(x, .85); c.stroke(); }
  } else if (kind === 'pedra') {
    shape(c, '#9aa0b8', poly([-1, 1], [-.85, .1], [-.4, -.75], [.25, -.9], [.8, -.2], [1, 1])); c.fillStyle = '#c4c9dc'; c.beginPath(); poly([-.55, .1], [-.25, -.5], [.1, -.55], [-.1, .05])(c); c.fill();
  } else if (kind === 'tomate') {
    shape(c, '#ff4b4b', circ(0, .05, .9)); shape(c, '#2fae4a', poly([0, -.5], [-.5, -.65], [-.15, -.85], [0, -1.15], [.15, -.85], [.5, -.65]), .08);
  } else if (kind === 'prato') {
    shape(c, '#fff', c => c.ellipse(0, 0, 1, .2, 0, 0, 7), .07); shape(c, '#8fd3ff', c => c.ellipse(0, -.03, .55, .08, 0, 0, 7), .04);
  } else if (kind === 'melancia') {
    shape(c, '#2fae4a', c => c.ellipse(0, 0, 1, .85, 0, 0, 7), .07);
    c.strokeStyle = '#176b30'; c.lineWidth = .12; for (const k of [-.55, 0, .55]) { c.beginPath(); c.ellipse(0, 0, Math.abs(k) || .01, .76, 0, k < 0 ? Math.PI / 2 : -Math.PI / 2, k < 0 ? Math.PI * 1.5 : Math.PI / 2); c.stroke(); }
  }
  c.restore();
}
export function star(c, x, y, r, col, spikes = 10, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(r, r);
  shape(c, col, c => { for (let i = 0; i < spikes * 2; i++) { const a = i * Math.PI / spikes, q = i % 2 ? .62 : 1; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); }, .05);
  c.restore();
}
export function word(c, text, x, y, size, fill = '#fff', maxW = 940) {
  c.font = `${size}px "Lilita One", "Arial Black", sans-serif`;
  const w = c.measureText(text).width;
  if (w > maxW) c.font = `${size * maxW / w}px "Lilita One", "Arial Black", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = INK; c.lineWidth = size * .2; c.strokeText(text, x, y + size * .05); c.fillStyle = fill; c.fillText(text, x, y);
}
