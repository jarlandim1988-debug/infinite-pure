// (O desenho 3D fica desligado aqui, só para o relógio poder correr; a cena continua sendo montada.)
// Treino de 10 minigames com relógio acelerado, mais missões e skins. Uso: node tests/solo.mjs <pasta das capturas>
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const out = process.argv[2], RACE = process.argv[3] === 'corrida', PORT = RACE ? 8301 : 8300, { chromium } = createRequire('/usr/lib/node_modules/')('playwright');
const root = new URL('..', import.meta.url).pathname, mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' };
const web = http.createServer(async (q, r) => { const p = q.url.split('?')[0]; try { const b = await readFile(root + (p === '/' ? 'index.html' : p)); r.setHeader('content-type', mime[p === '/' ? 'html' : p.split('.').pop()] ?? 'text/plain'); r.end(p.endsWith('stage.js') ? String(b).replace('this.r.render(this.scene, this.cam)', '0') : b); } catch { r.statusCode = 404; r.end(); } }).listen(PORT);
const b = await chromium.launch(), errors = [];
try {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage(); p.on('pageerror', e => errors.push(e.stack));
  await p.clock.install(); await p.goto(`http://localhost:${PORT}/`); await p.fill('#name', 'Ana'); await p.clock.runFor(500); await p.screenshot({ path: out + '/s1-inicio.png' });
  await p.click('#openMissions'); assert.equal(await p.locator('#missionList li').count(), 20); assert.equal(await p.locator('#missionList button:enabled').count(), 1); await p.click('#missions .leave');
  let k = 0;
  if (!RACE) {
  await p.click('#practice'); await p.click('#rounds button:nth-child(10)'); await p.click('#start');
  const seen = new Set(), tuts = new Set(), toasts = new Set();
  while (k++ < 700 && !(await p.locator('#podium canvas').count())) {
    await p.clock.runFor(400);
    if (await p.locator('#ready:visible:enabled').count()) { tuts.add(await p.textContent('#tutName')); assert.ok(await p.locator('#tutKeys kbd').count() >= 2); await p.click('#ready'); }
    const g = await p.evaluate(() => document.body.classList.contains('playing') && !document.querySelector('#overlay').textContent ? document.querySelector('#gameName').textContent : '');
    for (const t of await p.locator('#toasts b').allTextContents()) toasts.add(t);
    if (!g) continue;
    if (!g.startsWith('Não')) for (let i = 0; i < 4; i++) { await p.touchscreen.tap(120 + i * 45, 330 + i * 60); await p.clock.runFor(20); }
    if (g.startsWith('Esmaga')) for (let i = 0; i < 6; i++) await p.keyboard.press('Space');
    if (!seen.has(g)) { seen.add(g); }
  }
  console.log([...seen]); assert.equal(seen.size, 10); assert.equal(tuts.size, 10);
  await p.clock.runFor(1600); for (const t of await p.locator('#toasts b').allTextContents()) toasts.add(t); console.log([...toasts]); assert.ok(toasts.has('Skin nova: Boné!') && toasts.has('Skin nova: Chapéu de festa!'));
  await p.screenshot({ path: out + '/s2-final.png' });
  await p.click('#board .leave'); await p.click('#openMissions'); await p.click('#missionList li:nth-child(3) button'); assert.equal(await p.getAttribute('#missionList li:nth-child(3) button', 'aria-pressed'), 'true');
  await p.evaluate(() => scrollTo(0, 0)); await p.clock.runFor(6000); await p.screenshot({ path: out + '/s3-missoes.png' });
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.reload(); await p.click('#openMissions'); assert.equal(await p.getAttribute('#missionList li:nth-child(3) button', 'aria-pressed'), 'true');
  await p.setViewportSize({ width: 1280, height: 800 }); await p.click('#missions .leave'); await p.clock.runFor(300); await p.screenshot({ path: out + '/s4-inicio-pc.png' });
  await p.evaluate(() => localStorage.setItem('ip-skin', '11')); await p.reload(); await p.click('#openMissions'); assert.equal(await p.getAttribute('#missionList li:nth-child(1) button', 'aria-pressed'), 'true'); console.log('ok skin bloqueada não entra');
  } else {
  await p.click('#practice'); await p.click('[data-mode=corrida]'); await p.click('#rounds button:nth-child(1)'); await p.click('#start'); k = 0;
  while (k++ < 300 && !(await p.isVisible('#board'))) { await p.clock.runFor(700); if (await p.locator('#ready:visible:enabled').count()) await p.click('#ready'); if (k === 12) await p.keyboard.down('ArrowLeft'); if (k === 16) await p.keyboard.up('ArrowLeft'); }
  const race = await p.locator('#rows li').allTextContents(); console.log(race); assert.match(race[0], /\d:\d\d,\d\+100/); assert.match(race.join(), /Ana(Ficou|Não)/); await p.clock.runFor(4500);
  }
} finally { console.log('erros', errors); await b.close(); web.close(); process.exitCode ||= errors.length ? 1 : 0; }
