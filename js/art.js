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
export function buddy(c, x, y, r, i, { mood = 'feliz', squash = 0, tilt = 0, look = 0 } = {}) {
  const col = BUDDIES[i]?.color ?? '#fff';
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
