// Pistas da corrida: pontos de uma curva fechada, medida em metros do mundo 3D.
export const LAPS = 3, HALF = 3.8, WALL = 2; // meia largura da pista e folga até o muro
// pads: setas de turbo; boxes: fileiras de caixas. Os dois em fração da volta, sempre fora das curvas fechadas.
export const TRACKS = [
  { name: 'Praia Maluca', theme: 'praia', pads: [[.12, 0], [.36, 1.6], [.72, -1.6], [.94, 0]], boxes: [.25, .5, .83], pts: [[0, 0], [0, 38], [10, 60], [34, 68], [54, 54], [50, 30], [62, 10], [86, 4], [94, -22], [74, -42], [46, -34], [24, -48], [4, -32]] },
  { name: 'Pico Gelado', theme: 'gelo', pads: [[.07, 0], [.36, 1.6], [.71, -1.6], [.95, 0]], boxes: [.26, .49, .79], pts: [[0, 0], [0, 34], [-14, 56], [4, 78], [32, 74], [38, 48], [58, 34], [82, 40], [96, 18], [84, -8], [54, -10], [40, -34], [12, -32]] },
  { name: 'Vulcão do Caos', theme: 'vulcao', pads: [[.11, 0], [.38, 1.6], [.71, -1.6], [.86, 0]], boxes: [.27, .53, .78], pts: [[0, 0], [0, 30], [16, 50], [8, 74], [28, 92], [52, 80], [48, 54], [66, 40], [88, 50], [104, 30], [92, 4], [66, 2], [52, -20], [24, -30], [4, -22]] },
  // um coração
  { name: 'Doce Delírio', theme: 'doce', pads: [[.09, 0], [.39, 1.6], [.56, -1.6], [.88, 0]], boxes: [.23, .48, .72], pts: [[0, 0], [0, 26], [5, 48], [21, 62], [38, 58], [47, 46], [57, 41.5], [67, 46], [76, 58], [93, 62], [109, 47], [111, 22], [99, -4], [80, -26], [57, -40], [30, -37], [7, -23]] },
  // quarteirões, com esquinas de verdade
  { name: 'Cidade Neon', theme: 'neon', pads: [[.08, 0], [.38, 1.6], [.58, -1.6], [.85, 0]], boxes: [.22, .5, .7], pts: [[0, 0], [0, 18.8], [0, 37.6], [3.8, 47.9], [14.1, 51.7], [26.3, 51.7], [35.7, 47], [39.5, 37.6], [39.5, 26.3], [43.2, 16.9], [52.6, 13.2], [62, 16.9], [65.8, 26.3], [65.8, 41.4], [69.6, 51.7], [79.9, 55.5], [90.2, 51.7], [94, 41.4], [94, 18.8], [94, -3.8], [90.2, -14.1], [79.9, -17.9], [65.8, -17.9], [56.4, -22.6], [52.6, -32], [47.9, -41.4], [37.6, -45.1], [20.7, -45.1], [7.5, -42.3], [0, -33.8], [0, -16.9]] },
];
const built = [];
export function track(k) {
  if (built[k]) return built[k];
  const { pts } = TRACKS[k], n = pts.length, M = n * 40, at = i => pts[(i + n) % n];
  let X = new Float64Array(M), Z = new Float64Array(M), X2 = new Float64Array(M), Z2 = new Float64Array(M);
  for (let i = 0; i < n; i++) for (let j = 0; j < 40; j++) {
    const t = j / 40, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
    X[i * 40 + j] = f(0); Z[i * 40 + j] = f(1);
  }
  // alisa as curvas mais fechadas
  for (let pass = 0; pass < 260; pass++) {
    for (let i = 0; i < M; i++) { const a = i ? i - 1 : M - 1, b = i < M - 1 ? i + 1 : 0; X2[i] = (X[a] + X[i] * 2 + X[b]) / 4; Z2[i] = (Z[a] + Z[i] * 2 + Z[b]) / 4; }
    [X, X2] = [X2, X]; [Z, Z2] = [Z2, Z];
  }
  // pontos a cada ~1 m, para distância na lista valer distância na pista
  const sum = [0]; for (let i = 0; i < M; i++) { const b = (i + 1) % M; sum.push(sum[i] + Math.hypot(X[b] - X[i], Z[b] - Z[i])); }
  const len = sum.at(-1), N = Math.round(len), out = []; let k0 = 0;
  for (let i = 0; i < N; i++) { const s = i / N * len; while (sum[k0 + 1] < s) k0++; const f = (s - sum[k0]) / (sum[k0 + 1] - sum[k0]), b = (k0 + 1) % M; out.push({ x: X[k0] + (X[b] - X[k0]) * f, z: Z[k0] + (Z[b] - Z[k0]) * f }); }
  out.forEach((p, i) => { const a = out[(i - 1 + N) % N], b = out[(i + 1) % N], l = Math.hypot(b.x - a.x, b.z - a.z); p.fx = (b.x - a.x) / l; p.fz = (b.z - a.z) / l; });
  // quanto a pista vira em cada ponto (1 / raio): positivo é curva para a direita
  const bend = out.map((_, i) => { const a = out[(i - 4 + N) % N], b = out[(i + 4) % N]; return Math.asin(Math.max(-1, Math.min(1, a.fx * b.fz - a.fz * b.fx))) / 8; });
  return built[k] = {
    list: out, n: N, len, bend,
    spot: (i, side = 0) => { const p = out[((Math.round(i) % N) + N) % N]; return { x: p.x - p.fz * side, z: p.z + p.fx * side, h: Math.atan2(p.fx, p.fz) }; },
    // quantos metros para a direita (ou esquerda, negativo) do meio da pista
    side: (i, x, z) => { const p = out[((Math.round(i) % N) + N) % N]; return (z - p.z) * p.fx - (x - p.x) * p.fz; },
    near: (x, z) => { let best = 1e9, at = 0; for (let i = 0; i < N; i++) { const e = (out[i].x - x) ** 2 + (out[i].z - z) ** 2; if (e < best) { best = e; at = i; } } return at; },
  };
}
