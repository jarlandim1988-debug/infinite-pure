// O palco 3D é um só e muda de lugar na página. Cada tela pede a cena dela.
import { Stage } from './stage.js';

export let stage = null;
try { stage = new Stage(); } catch { /* aparelho sem WebGL: app.js avisa */ }
let idle = null, frame = null, before = performance.now(), rest = 0;
// build(stage) monta a cena e devolve a função que a anima.
export function scene(el, build) { idle = null; if (!stage) return null; stage.under = 0; stage.mount(el); return idle = build(stage); }
export function noScene() { idle = null; }
// Quem está jogando recebe todos os quadros.
export function play(fn) { frame = fn; if (fn) idle = null; }
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, now - before) / 1000); before = now;
  if (!stage) return;
  if (frame) frame(now, dt);
  else if (idle && (rest += dt) > 0.03) { const d = Math.min(0.1, rest); rest = 0; if (idle.self) idle(d); else { idle(d); stage.render(d, false); } } // vitrines a 30 quadros, para poupar bateria
}
requestAnimationFrame(loop);
