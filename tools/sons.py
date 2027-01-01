"""Prepara os sons: corta silêncios, iguala o volume, acha o ponto de repetição das músicas e grava audio/*.mp3 e js/sounds.js.
Uso: python3 tools/sons.py <pasta com os originais .mp3>"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

SRC, ROOT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = os.path.join(ROOT, 'audio'); SR = 44100
LOOPS = {'kart', 'fuse'}
QUIET = {'ui_tap': -24, 'ui_back': -24, 'ui_whoosh': -25, 'tick': -22, 'ui_error': -20, 'ready': -20, 'join': -20, 'leave': -21, 'coin': -19, 'dash': -20, 'kart': -22, 'fuse': -24, 'cheer': -19, 'aww': -20, 'boom': -13, 'punch': -15, 'thud': -16, 'go': -19, 'jump': -20}
LONGEST = {'ui_tap': .35, 'ui_back': .4, 'tick': .25, 'coin': .7, 'dash': .5, 'jump': .7, 'punch': .6, 'thud': .8, 'chop': .6, 'pop': .5, 'correct': .9, 'wrong': .9, 'ui_whoosh': .7, 'ready': 1.1, 'go': .9, 'splat': .8, 'squash': .9}

def read(f, ch): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, ch).copy()
def write(name, x, rate): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(x.shape[1]), '-ar', str(SR), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', rate, os.path.join(OUT, name + '.mp3')], input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)
def loud(x, win=.2):
    m = (x.mean(1) ** 2); n = max(1, int(win * SR)); c = np.concatenate([[0], np.cumsum(m)]); n = min(n, len(m)); return 10 * np.log10((c[n:] - c[:-n]).max() / n + 1e-12)
def level(x, target, win=.2): g = 10 ** ((target - loud(x, win)) / 20); return x * min(g, .97 / (np.abs(x).max() + 1e-9))
def trim(x, db, tail=.06):
    e = np.abs(x).max(1); on = np.flatnonzero(e > e.max() * 10 ** (db / 20)); return x[max(0, on[0] - int(.004 * SR)):min(len(x), on[-1] + int(tail * SR))]
def fade(x, a=.002, b=.03): a, b = int(a * SR), min(len(x) // 2, int(b * SR)); x[:a] *= np.linspace(0, 1, a)[:, None]; x[-b:] *= np.linspace(1, 0, b)[:, None] ** 1.5; return x

def loop(x, shortest, win):
    """Procura o trecho [a, b) que, repetido, emenda melhor: compara o que soa em volta de a com o que soa em volta de b."""
    hop, mono = 512, x.mean(1); n = (len(mono) - 2048) // hop; f = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(mono, 2048)[::hop][:n] * np.hanning(2048), axis=1))
    edges = np.unique(np.geomspace(2, 700, 49).astype(int)); b = np.log1p(np.stack([f[:, i:j].sum(1) for i, j in zip(edges, edges[1:])], 1)); b = (b - b.mean(0)) / (b.std(0) + 1e-6); b = np.hstack([b, 1.5 * np.maximum(0, np.diff(b, axis=0, prepend=b[:1]))])
    w, best = int(win * SR / hop), (-9, 0, 0); fps = SR / hop
    for L in range(int(shortest * fps), n - 2 * w - int(.1 * fps)):
        d = (b[:n - L] * b[L:]).sum(1); k = np.concatenate([[0], np.cumsum(d)]); p = np.concatenate([[0], np.cumsum((b[:n - L] ** 2).sum(1))]); q = np.concatenate([[0], np.cumsum((b[L:] ** 2).sum(1))]); W = 2 * w
        s = (k[W:] - k[:-W]) / np.sqrt((p[W:] - p[:-W]) * (q[W:] - q[:-W]) + 1e-9); s = s[int(.1 * fps):int(6 * fps)] if len(s) > int(.1 * fps) else s[:0]
        if len(s) and s.max() + L / n * .06 > best[0]: i = int(s.argmax()); best = (s.max() + L / n * .06, i + int(.1 * fps) + w, L)
    a, e = best[1] * hop, (best[1] + best[2]) * hop; m, r = int(.05 * SR), int(.03 * SR); ref = mono[a - m:a + m]; c = [float(np.dot(ref, mono[e + k - m:e + k + m])) for k in range(-r, r)]; e += int(np.argmax(c)) - r
    c = int(.04 * SR); t = np.linspace(0, 1, c)[:, None]; y = x[:e].copy(); y[e - c:e] = y[e - c:e] * np.cos(t * np.pi / 2) + x[a - c:a] * np.sin(t * np.pi / 2)
    return np.concatenate([y, x[a:a + int(.5 * SR)]]), a / SR, e / SR, best[0]

def make(f):
    name = f[:-4]; path = os.path.join(SRC, f)
    if name.startswith('music_'): x, a, b, q = loop(read(path, 2), 30 if name != 'music_podium' else 12, 1.6); write(name, level(x, -17, 3), '96k'); return name, [name + '.mp3', 1, round(a, 4), round(b, 4)], round(q, 2)
    x = read(path, 1)
    if name in LOOPS: x, a, b, q = loop(x, 1, .12); write(name, level(x, QUIET[name], .4), '64k'); return name, [name + '.mp3', 1, round(a, 4), round(b, 4)], round(q, 2)
    if name.startswith('v_'): write(name, fade(level(trim(x, -38, .08), -16, .35)), '64k'); return name, [name + '.mp3'], len(x) / SR
    x = trim(x, -40); x = x[:int(LONGEST.get(name, 3) * SR)]; write(name, fade(level(x, QUIET.get(name, -18 if name.startswith('c_') else -17)), b=.08), '64k'); return name, [name + '.mp3'], round(len(x) / SR, 2)

def croak():
    """O coaxar do sapo, feito aqui mesmo: duas rajadas graves."""
    t = np.arange(int(.2 * SR)) / SR; rng = np.random.default_rng(3); one = np.sign(np.sin(2 * np.pi * (150 - 120 * t) * t)) * (.5 + .5 * np.sign(np.sin(2 * np.pi * 42 * t))) + rng.normal(0, .15, len(t)); k = np.hanning(33); one = np.convolve(one * np.minimum(1, t * 60) * np.exp(-t * 7), k / k.sum(), 'same')
    x = np.concatenate([one, np.zeros(int(.07 * SR)), one * 1.1])[:, None]; write('c_11', fade(level(x, -18)), '64k'); return 'c_11', ['c_11.mp3'], .47

with ThreadPoolExecutor(3) as p: done = sorted(p.map(make, sorted(f for f in os.listdir(SRC) if f.endswith('.mp3'))))
if not any(n == 'c_11' for n, _, _ in done): done = sorted(done + [croak()])
with open(os.path.join(ROOT, 'js', 'sounds.js'), 'w') as o:
    o.write('// Gerado por tools/sons.py. Arquivos de som que existem em audio/; o que faltar aqui toca no sintetizador.\n// nome: [arquivo, volume, início da repetição, fim da repetição]\nexport const SOUNDS = {\n' + ''.join(f'  {n}: {json.dumps(v)},\n' for n, v, _ in done) + '};\n')
print(len(done), 'sons', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'KB'); print([(n, v[2:], q) for n, v, q in done if len(v) > 2])
