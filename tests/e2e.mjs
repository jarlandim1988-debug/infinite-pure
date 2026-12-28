// Partida real entre três navegadores. Uso: node tests/e2e.mjs <pasta node_modules com "peer"> <pasta das capturas>
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const [, , mods, out, port = '8123'] = process.argv, MODE = process.argv[5] ?? 'minigames', ROUNDS = MODE === 'corrida' ? 1 : 2, req = createRequire(mods + '/x.js');
const { PeerServer } = req('peer'); const { chromium } = createRequire('/usr/lib/node_modules/')('playwright');
const root = new URL('..', import.meta.url).pathname, mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' };
const web = http.createServer(async (q, r) => { const p = q.url.split('?')[0]; try { const b = await readFile(root + (p === '/' ? 'index.html' : p)); r.setHeader('content-type', mime[p === '/' ? 'html' : p.split('.').pop()] ?? 'text/plain'); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(+port);
const broker = PeerServer({ host: '127.0.0.1', port: +port + 1000, path: '/' });
const b = await chromium.launch({ args: ['--disable-background-timer-throttling', '--disable-features=WebRtcHideLocalIpsWithMdns'] }), errors = [];
const url = 'http://localhost:' + port + '/?broker=' + (+port + 1000);
async function open(name, vp, hash = '') { const x = await b.newContext({ viewport: vp, hasTouch: vp.width < 500 }); const p = await x.newPage(); await p.addInitScript(() => localStorage.setItem('ip-config', JSON.stringify({ quality: 'leve' }))); p.on('pageerror', e => errors.push(name + ': ' + e.stack)); if (name === 'Ana') await p.addInitScript(() => { localStorage.setItem('ip-missoes', '{"vitorias":3}'); localStorage.setItem('ip-skin', '11'); }); await p.goto(url + hash); await p.fill('#name', name); return p; }
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
try {
  const ana = await open('Ana', { width: 900, height: 620 }), bia = await open('<b>Bia</b>', { width: 390, height: 844 });
  await ana.waitForTimeout(700); await shot(ana, '1-inicio-pc'); await shot(bia, '1-inicio-cel');
  await bia.fill('#code', 'ZZZZ'); await bia.click('#joinForm button'); await bia.waitForFunction(() => /Não achei/.test(document.querySelector('#error').textContent)); console.log('ok sala inexistente');
  await ana.click('#create'); await ana.waitForSelector('#lobby:not([hidden])'); const code = await ana.textContent('#roomCode');
  assert.ok(await ana.isDisabled('#start'));
  await bia.fill('#code', code.toLowerCase()); await bia.click('#joinForm button'); await bia.waitForSelector('#lobby:not([hidden])');
  const caio = await open('Caio', { width: 390, height: 844 }, '#' + code); assert.equal(await caio.inputValue('#code'), code); await caio.click('#joinForm button'); await caio.waitForSelector('#lobby:not([hidden])');
  await ana.waitForFunction(() => document.querySelectorAll('#players li').length === 3); console.log('ok 3 na sala', code);
  assert.match(await ana.textContent('#players'), /<b>Bia<\/b>/);
  if (MODE === 'corrida') { await ana.click('[data-mode=corrida]'); await bia.waitForFunction(() => /corridas/.test(document.querySelector('#roundsTitle').textContent)); }
  await ana.click('#rounds button:nth-child(' + ROUNDS + ')'); await bia.waitForFunction(n => document.querySelector('#rounds [aria-pressed=true]').textContent === String(n), ROUNDS);
  await shot(ana, '2-sala-pc'); await shot(bia, '2-sala-cel');
  await ana.click('#start');
  const tarde = await open('Tarde', { width: 390, height: 844 }, '#' + code); await tarde.click('#joinForm button'); await tarde.waitForFunction(() => /já começou/.test(document.querySelector('#error').textContent)); console.log('ok recusa com partida em andamento'); await tarde.context().close();
  for (let n = 1; n <= ROUNDS; n++) {
    for (const p of n === 1 ? [ana, bia, caio] : [ana, bia]) await p.waitForSelector('#tutorial:not([hidden])', { timeout: 30000 });
    if (n === 1) { await ana.waitForTimeout(1500); await shot(ana, '7-tutorial-pc'); await shot(bia, '7-tutorial-cel'); }
    for (const p of n === 1 ? [ana, bia, caio] : [ana, bia]) await p.click('#ready');
    for (const p of [ana, bia]) await p.waitForFunction(n => document.querySelector('#roundNo').textContent.includes(` ${n} de `) && document.querySelector('#gameName').textContent, n, { timeout: 40000 });
    const g = await ana.textContent('#gameName'); assert.equal(g, await bia.textContent('#gameName'));
    if (n === 1) await shot(bia, '3-ordem-cel');
    if (n === 2) await shot(ana, '3-ordem-caos-pc');
    await ana.waitForFunction(() => !document.querySelector('#overlay').textContent);
    const slug = g.replace(/\W/g, ''), t0 = Date.now(); let pic = false;
    while (!(await ana.isVisible('#board')) && Date.now() - t0 < (MODE === 'corrida' ? 14000 : 25000)) {
      const T = Date.now() - t0;
      if (!g.startsWith('Não')) await Promise.all([ana.keyboard.press('Space'), bia.touchscreen.tap(195, 420)]).catch(() => {});
      if (g.startsWith('Pega')) await ana.keyboard.press(['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'][Math.floor(T / 400) % 4], { delay: 300 });
      if (!pic && T > 1500) { pic = true; await shot(ana, `4-${n}-${slug}-pc`); await shot(bia, `4-${n}-${slug}-cel`); }
      await ana.waitForTimeout(40);
    }
    if (MODE === 'corrida') { assert.ok(await ana.isVisible('#map')); assert.match(await bia.textContent('#hud'), /º(Volta|Acaba)/); console.log('ok corrida', await ana.textContent('#hud')); break; }
    for (const p of [ana, bia]) await p.waitForSelector('#board:not([hidden])', { timeout: 8000 });
    if (n === 1) { await shot(bia, '5-placar-cel'); await caio.context().close(); }
    const rows = p => p.$$eval('#rows li', l => l.map(x => x.textContent)); assert.deepEqual(await rows(ana), await rows(bia)); console.log('ok rodada', n, g, await rows(ana));
  }
  if (MODE !== 'corrida') {
  await ana.waitForSelector('#podium canvas', { timeout: 9000 }); await ana.waitForTimeout(1500); await shot(ana, '6-final-pc'); await shot(bia, '6-final-cel');
  await ana.click('#again'); await bia.waitForSelector('#lobby:not([hidden])'); assert.equal(await bia.locator('#players li').count(), 2); console.log('ok jogar de novo, Caio saiu');
  await ana.click('#start'); await bia.waitForSelector('#play:not([hidden])');
  } await ana.click('#play .leave'); await bia.waitForFunction(() => /criou a sala saiu/.test(document.body.innerText), null, { timeout: 10000 }); console.log('ok anfitrião saiu');
  for (const p of [ana, bia]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
} finally { console.log('erros:', errors); await b.close(); web.close(); process.exitCode = errors.length ? 1 : process.exitCode; setTimeout(() => process.exit(), 300); }
