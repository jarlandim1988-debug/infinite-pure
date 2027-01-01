// provisório até juntar o trabalho da corrida
import * as T from '../vendor/three.js';
export const KARTS = [{ name: 'Clássico' }];
export function kartModel(id, color) { const g = new T.Group(); const m = new T.Mesh(new T.BoxGeometry(1.2, .5, 1.8), new T.MeshStandardMaterial({ color })); m.position.y = .4; g.add(m); return g; }
