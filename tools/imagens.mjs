// Gera img/convite.jpg e os ícones a partir dos personagens do jogo. Uso: node tools/imagens.mjs
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/lib/node_modules/')('playwright'), root = new URL('..', import.meta.url).pathname, mime = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const web = http.createServer(async (q, r) => { const p = q.url.split('?')[0]; try { const b = await readFile(root + p); r.setHeader('content-type', mime[p.split('.').pop()] ?? 'text/plain'); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(8290);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 1150 } }); p.on('pageerror', e => console.log(e.message)); await p.goto('http://localhost:8290/tests/arte.html'); await p.waitForFunction(() => document.title === 'ok'); await p.evaluate(() => document.fonts.ready);
await p.evaluate(() => window.convite()); await p.locator('#c').screenshot({ path: root + 'img/convite.jpg', type: 'jpeg', quality: 86 }); await p.evaluate(() => window.icone());
const big = await p.locator('#i').screenshot(); const q = await b.newPage(); for (const n of [512, 192, 180]) { await q.setViewportSize({ width: n, height: n }); await q.setContent(`<body style="margin:0"><img style="display:block;width:${n}px" src="data:image/png;base64,${big.toString('base64')}">`); await q.screenshot({ path: `${root}img/icone-${n}.png` }); }
await b.close(); web.close();
