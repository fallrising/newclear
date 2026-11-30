#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const root = resolve(new URL('..', import.meta.url).pathname);
const port = Number(process.env.PORT || 8798);
const outDir = join(root, 'docs', 'evidence');
const screenshotDir = join(root, 'docs', 'screenshots');
mkdirSync(outDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });

const dbPath = join(mkdtempSync(join(tmpdir(), 'ascii-mmo-browser-db-')), 'ascii-mmo.sqlite');
const server = spawn(process.execPath, ['--experimental-sqlite', 'dist/src/server.js'], {
  cwd: root,
  env: { ...process.env, PORT: String(port), ASCII_MMO_DB: dbPath, ASCII_MMO_RESET_KEY: 'browser-reset' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => { serverLog += String(d); });
server.stderr.on('data', (d) => { serverLog += String(d); });

const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chromePort = Number(process.env.CHROME_DEBUG_PORT || 9234);
const chromeProfile = mkdtempSync(join(tmpdir(), 'ascii-mmo-browser-chrome-'));
const chrome = spawn(chromePath, [
  '--headless=new', `--remote-debugging-port=${chromePort}`, `--user-data-dir=${chromeProfile}`,
  '--no-first-run', '--disable-gpu', '--window-size=1440,1000', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
let chromeLog = '';
chrome.stderr.on('data', (d) => { chromeLog += String(d); });

let browserWs;
let seq = 0;
const callbacks = new Map();
function send(method, params = {}, sessionId) {
  const msg = { id: ++seq, method, params, ...(sessionId ? { sessionId } : {}) };
  browserWs.send(JSON.stringify(msg));
  return new Promise((resolve, reject) => callbacks.set(msg.id, { resolve, reject, method }));
}

async function main() {
  await waitHttp(`http://127.0.0.1:${port}/admin/snapshot?room=browser`);
  await connectChrome();
  const a = await newPage(`http://127.0.0.1:${port}/panel-a.html`);
  const b = await newPage(`http://127.0.0.1:${port}/panel-b.html`);
  await evalJs(a, "document.getElementById('room').value = 'browser'; document.getElementById('name').value = 'Evidence A'");
  await evalJs(b, "document.getElementById('room').value = 'browser'; document.getElementById('name').value = 'Evidence B'");

  await click(a, 'join');
  await waitFor(a, "document.getElementById('status').textContent.includes('self=p1')");
  await click(b, 'join');
  await waitFor(b, "document.getElementById('status').textContent.includes('self=p2')");
  await waitFor(a, "JSON.parse(document.getElementById('snapshot').textContent).players.length === 2");
  await screenshot(a, join(screenshotDir, '01-two-joined-panel-a.png'));
  await screenshot(b, join(screenshotDir, '02-two-joined-panel-b.png'));

  // p1 gathers herb-1 from (5,6), kills slime-1 from (13,9), returns to campfire adjacency, crafts, and says a line.
  for (const id of ['north', 'north', 'north', 'east']) await click(a, id);
  await selectTarget(a, 'herb-1');
  await click(a, 'gather');
  await waitFor(a, "JSON.parse(document.getElementById('snapshot').textContent).players.find(p => p.id === 'p1').inventory.herb === 1");

  for (const id of ['east', 'east', 'east', 'east', 'east', 'east', 'east', 'east', 'south', 'south', 'south']) await click(a, id);
  await selectTarget(a, 'slime-1');
  await click(a, 'attack');
  await click(a, 'attack');
  await waitFor(a, "JSON.parse(document.getElementById('snapshot').textContent).players.find(p => p.id === 'p1').inventory.slimeGel === 1");

  for (const id of ['west', 'west', 'west', 'west', 'west']) await click(a, id);
  await click(a, 'craft');
  await waitFor(a, "JSON.parse(document.getElementById('snapshot').textContent).players.find(p => p.id === 'p1').inventory.potion === 1");
  await evalJs(a, "document.getElementById('sayText').value = 'browser evidence potion crafted'");
  await click(a, 'say');
  await waitFor(b, "JSON.parse(document.getElementById('snapshot').textContent).chat.at(-1)?.text === 'browser evidence potion crafted'");
  await sleep(400);

  const afterA = await snapshot(a);
  const afterB = await snapshot(b);
  const logA = await evalJs(a, "document.getElementById('log').textContent");
  const logB = await evalJs(b, "document.getElementById('log').textContent");
  await screenshot(a, join(screenshotDir, '03-potion-crafted-panel-a.png'));
  await screenshot(b, join(screenshotDir, '04-potion-crafted-panel-b.png'));

  const p1 = afterA.players.find((p) => p.id === 'p1');
  const pass = JSON.stringify(afterA) === JSON.stringify(afterB)
    && p1?.inventory?.potion === 1
    && afterA.resources.find((node) => node.id === 'herb-1')?.state === 'depleted'
    && afterA.monsters.find((monster) => monster.id === 'slime-1')?.state === 'dead'
    && afterA.chat.at(-1)?.text === 'browser evidence potion crafted';

  const evidence = {
    project: 'labs/ascii-mmo-seed',
    date: '2026-11-30',
    case: 'two real browser contexts complete glyph RPG seed loop',
    room: 'browser',
    pass,
    afterA,
    afterB,
    screenshots: [
      'docs/screenshots/01-two-joined-panel-a.png',
      'docs/screenshots/02-two-joined-panel-b.png',
      'docs/screenshots/03-potion-crafted-panel-a.png',
      'docs/screenshots/04-potion-crafted-panel-b.png',
    ],
    notes: 'Headless Chrome via DevTools Protocol. Raw token/joinId values are not recorded; panel logs redact tokens.',
    logAExcerpt: logA.slice(0, 1600),
    logBExcerpt: logB.slice(0, 1600),
  };
  writeFileSync(join(outDir, 'browser-two-context.json'), JSON.stringify(evidence, null, 2) + '\n');
  if (!pass) throw new Error(JSON.stringify(evidence, null, 2));
}

async function waitHttp(url, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await sleep(100);
  }
  throw new Error(`server not ready: ${serverLog}`);
}

async function connectChrome() {
  const start = Date.now();
  let info;
  while (Date.now() - start < 8000) {
    try { info = await (await fetch(`http://127.0.0.1:${chromePort}/json/version`)).json(); break; } catch { await sleep(100); }
  }
  if (!info) throw new Error(`chrome not ready: ${chromeLog}`);
  browserWs = new WebSocket(info.webSocketDebuggerUrl);
  browserWs.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && callbacks.has(msg.id)) {
      const cb = callbacks.get(msg.id); callbacks.delete(msg.id);
      if (msg.error) cb.reject(new Error(`${cb.method}: ${JSON.stringify(msg.error)}`)); else cb.resolve(msg.result);
    }
  };
  await new Promise((resolve, reject) => { browserWs.onopen = resolve; browserWs.onerror = reject; });
}

async function newPage(url) {
  const ctx = await send('Target.createBrowserContext');
  const target = await send('Target.createTarget', { url: 'about:blank', browserContextId: ctx.browserContextId });
  const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
  const sessionId = attached.sessionId;
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Page.navigate', { url }, sessionId);
  await sleep(800);
  return { sessionId };
}

async function evalJs(page, expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, page.sessionId);
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}

async function click(page, id, delay = 160) {
  await evalJs(page, `document.getElementById(${JSON.stringify(id)}).click()`);
  if (delay) await sleep(delay);
}

async function selectTarget(page, value) {
  await evalJs(page, `document.getElementById('target').value = ${JSON.stringify(value)}; document.getElementById('target').dispatchEvent(new Event('change'))`);
  await sleep(80);
}

async function waitFor(page, predicate, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await evalJs(page, predicate)) return;
    await sleep(80);
  }
  throw new Error(`waitFor timeout: ${predicate}`);
}

async function snapshot(page) {
  return JSON.parse(await evalJs(page, "document.getElementById('snapshot').textContent"));
}

async function screenshot(page, file) {
  const res = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, page.sessionId);
  writeFileSync(file, Buffer.from(res.data, 'base64'));
}

try {
  await main();
} finally {
  try { browserWs?.close(); } catch {}
  chrome.kill('SIGTERM');
  server.kill('SIGTERM');
}
