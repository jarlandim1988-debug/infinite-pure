"""Troca o número da versão em todo lugar e refaz a lista de módulos da página.
Uso: python3 tools/versao.py 11. Aumente sempre que publicar: quem está numa versão antiga não entra em sala nova."""
import json, os, re, sys
n, root = int(sys.argv[1]), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); os.chdir(root)
def swap(p, *subs):
    s = open(p).read()
    for a, b in subs:
        s, k = re.subn(a, b, s); assert k, (p, a)
    open(p, 'w').write(s)
mods = ['vendor/three.js'] + sorted('js/' + f for f in os.listdir('js') if f.endswith('.js') and f != 'app.js')
tag = '<script type="importmap">' + json.dumps({'imports': {f'./{m}': f'./{m}?v={n}' for m in mods}}, separators=(',', ':')) + '</script>\n'
pre = ''.join(f'<link rel="modulepreload" href="{m}?v={n}">' for m in mods + ['js/app.js']) + '\n' # baixa tudo junto, sem esperar um arquivo pedir o outro
s = re.sub(r'<link rel="modulepreload".*\n', '', re.sub(r'<script type="importmap">.*?</script>\n', '', open('index.html').read(), flags=re.S)); s = s.replace('<link rel="stylesheet" href="css/', tag + pre + '<link rel="stylesheet" href="css/', 1); open('index.html', 'w').write(s)
swap('index.html', (r'(css/style\.css|js/app\.js)\?v=\d+', rf'\1?v={n}')); swap('js/net.js', (r'infinite-pure-v\d+-', f'infinite-pure-v{n}-'), (r'peerjs\.min\.js\?v=\d+', f'peerjs.min.js?v={n}')); swap('sw.js', (r"'ip-\d+'", f"'ip-{n}'"))
print('versão', n, len(mods), 'módulos')
