const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { chromium } = require('playwright');

test('production shell works offline below a subpath and prints the whole sheet', async t => {
  const { build } = await import('vite');
  const { output } = await build({ logLevel: 'error', build: { write: false } });
  const content = new Map(output.map(asset => [asset.fileName, asset.code ?? asset.source]));
  const fs = require('node:fs');
  for (const name of ['app.svg', 'app-192.png', 'app-512.png', 'manifest.webmanifest'])
    content.set(name, fs.readFileSync('public/' + name));
  const types = { html: 'text/html; charset=utf-8', js: 'application/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json', woff2: 'font/woff2' };
  const server = http.createServer((req, res) => {
    const file = req.url.slice('/cp/'.length) || 'index.html';
    if (!req.url.startsWith('/cp/') || !content.has(file)) { res.writeHead(404); res.end(); return; }
    res.setHeader('content-type', types[file.split('.').pop()]);
    res.end(content.get(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const context = await browser.newContext();
  const p = await context.newPage();
  p.setDefaultTimeout(15000);
  await p.goto('http://127.0.0.1:' + server.address().port + '/cp/');
  await p.locator('header select').first().waitFor();
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.getByRole('button', { name: 'Игра', exact: true }).click();
  await p.locator('.run').first().click();
  const result = await p.locator('.roll-out').innerText();
  await p.evaluate(() => navigator.locks.request('cpr_characters_v1', () => { }));
  await context.setOffline(true);
  await p.reload();
  assert.equal(await p.locator('.roll-out').innerText(), result);
  await p.locator('.game-emblem').evaluate(img=>img.decode());
  const skyline = output.find(asset => asset.fileName.startsWith('assets/city-'));
  assert.ok(skyline);
  assert.ok(await p.evaluate(async file => !!(await caches.match(new URL(file,location.href))),skyline.fileName));
  await p.getByRole('button', { name: 'Заметки', exact: true }).click();
  await p.locator('.tiptap').first().waitFor();
  await p.getByRole('button', { name: 'Игра', exact: true }).click();
  await p.emulateMedia({ media: 'print' });
  assert.equal(await p.locator('.game').isVisible(), false);
  assert.match(await p.locator('.print-sheet').innerText(), /Навыки[\s\S]*Экипировка[\s\S]*Имущество[\s\S]*Заметки/);
  assert.ok((await p.pdf({ format: 'A4' })).length > 10000);
  await p.emulateMedia({ media: 'screen' });
  await context.setOffline(false);
  content.set('sw.js', content.get('sw.js').replace(/VERSION='[^']+'/, "VERSION='next'"));
  await p.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
  await p.getByRole('button', { name: 'Применить', exact: true }).click();
  await p.getByRole('button', { name: 'Перезагрузить', exact: true }).click();
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  assert.equal(await p.locator('.roll-out').innerText(), result);
});
