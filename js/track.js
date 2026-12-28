// Pistas da corrida: pontos de uma curva fechada, medida em metros do mundo 3D.
export const LAPS = 3, HALF = 3.8, WALL = 2; // meia largura da pista e folga até o muro
export const TRACKS = [
  { name: 'Praia Maluca', theme: 'praia', pts: [[0, 0], [0, 38], [10, 60], [34, 68], [54, 54], [50, 30], [62, 10], [86, 4], [94, -22], [74, -42], [46, -34], [24, -48], [4, -32]] },
  { name: 'Pico Gelado', theme: 'gelo', pts: [[0, 0], [0, 34], [-14, 56], [4, 78], [32, 74], [38, 48], [58, 34], [82, 40], [96, 18], [84, -8], [54, -10], [40, -34], [12, -32]] },
  { name: 'Vulcão do Caos', theme: 'vulcao', pts: [[0, 0], [0, 30], [16, 50], [8, 74], [28, 92], [52, 80], [48, 54], [66, 40], [88, 50], [104, 30], [92, 4], [66, 2], [52, -20], [24, -30], [4, -22]] },
];
const built = [];
export function track(k) {
  if (built[k]) return built[k];
  const { pts } = TRACKS[k], n = pts.length, raw = [], at = i => pts[(i + n) % n];
  for (let i = 0; i < n; i++) for (let j = 0; j < 40; j++) {
    const t = j / 40, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
    raw.push([f(0), f(1)]);
  }
  // alisa as curvas mais fechadas
  for (let pass = 0; pass < 260; pass++) { const old = raw.map(p => [...p]), m = raw.length; for (let i = 0; i < m; i++) for (const q of [0, 1]) raw[i][q] = (old[(i - 1 + m) % m][q] + old[i][q] * 2 + old[(i + 1) % m][q]) / 4; }
  // pontos a cada ~1 m, para distância na lista valer distância na pista
  const sum = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; sum.push(sum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = sum.at(-1), N = Math.round(len), out = []; let k0 = 0;
  for (let i = 0; i < N; i++) { const s = i / N * len; while (sum[k0 + 1] < s) k0++; const f = (s - sum[k0]) / (sum[k0 + 1] - sum[k0]), a = raw[k0], b = raw[(k0 + 1) % raw.length]; out.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f }); }
  out.forEach((p, i) => { const a = out[(i - 1 + N) % N], b = out[(i + 1) % N], l = Math.hypot(b.x - a.x, b.z - a.z); p.fx = (b.x - a.x) / l; p.fz = (b.z - a.z) / l; });
  return built[k] = { list: out, n: N, len, spot: (i, side = 0) => { const p = out[((Math.round(i) % N) + N) % N]; return { x: p.x - p.fz * side, z: p.z + p.fx * side, h: Math.atan2(p.fx, p.fz) }; } };
}
