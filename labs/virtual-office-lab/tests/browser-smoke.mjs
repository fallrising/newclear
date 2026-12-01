import {chromium} from 'playwright-core';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {preview} from '../bin/office-preview.mjs';
const chrome = process.env.OFFICE_CHROME;
if (!chrome) throw new Error('set OFFICE_CHROME to a local Chrome/Chromium executable');
const fixture = {schemaVersion: 1, mode: 'demo', simulated: true, bots: [{id: 'sample', name: '<img src=x onerror=alert(1)>', role: '測試', summary: '固定摘要', seat: 'director', status: 'idle', reportedStatus: 'error', stale: true, alert: true, collaborators: []}]};
const backend = createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(fixture)); });
await new Promise(resolve => backend.listen(0, '127.0.0.1', resolve));
const server = preview(`http://127.0.0.1:${backend.address().port}`);
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch({executablePath: chrome, chromiumSandbox: true, headless: true,
    args: ['--disable-gpu', '--disable-webgl']});
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  const row = page.locator('#agents li[data-agent="sample"]');
  await row.waitFor();
  assert.match(await page.locator('#connection').innerText(), /模擬資料/);
  assert.match(await row.innerText(), /資料過期/);
  assert.match(await row.innerText(), /出錯/);
  assert.equal(await row.locator('h3').innerText(), fixture.bots[0].name);
  assert.equal(await page.locator('img').count(), 0);
  assert.match(await page.locator('#last-success').innerText(), /上次成功：/);
  console.log('PASS: real Chrome renders demo/stale/error and untrusted name as text');
} finally {
  await browser?.close();
  server.closeAllConnections();
  backend.closeAllConnections();
  await Promise.all([new Promise(resolve => server.close(resolve)), new Promise(resolve => backend.close(resolve))]);
}
