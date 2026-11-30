#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const root = resolve(new URL('..', import.meta.url).pathname);
const port = Number(process.env.PORT || 8799);
const outDir = join(root, 'docs', 'evidence');
const screenshotDir = join(root, 'docs', 'screenshots');
mkdirSync(outDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });
const dbPath = join(mkdtempSync(join(tmpdir(), 'glyph-race-db-')), 'glyph.sqlite');
const node = process.execPath;
const server = spawn(node, ['--experimental-sqlite', 'dist/src/server.js'], {
  cwd: root,
  env: { ...process.env, PORT: String(port), GLYPH_DB: dbPath, GLYPH_RESET_KEY: 'race-reset' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => { serverLog += String(d); });
server.stderr.on('data', (d) => { serverLog += String(d); });

const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chromePort = Number(process.env.CHROME_DEBUG_PORT || 9233);
const chromeProfile = mkdtempSync(join(tmpdir(), 'glyph-race-chrome-'));
const chrome = spawn(chromePath, [
  '--headless=new', `--remote-debugging-port=${chromePort}`, `--user-data-dir=${chromeProfile}`,
  '--no-first-run', '--disable-gpu', '--window-size=1280,900', 'about:blank',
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
  await waitHttp(`http://127.0.0.1:${port}/admin/snapshot?room=racebrowser`);
  await connectChrome();
  const a = await newPage(`http://127.0.0.1:${port}/panel-a.html`);
  const b = await newPage(`http://127.0.0.1:${port}/panel-b.html`);
  await evalJs(a, "document.getElementById('room').value = 'racebrowser'");
  await evalJs(b, "document.getElementById('room').value = 'racebrowser'");
  await click(a, 'join');
  await waitFor(a, "document.getElementById('status').textContent.includes('self=p1')");
  await click(b, 'join');
  await waitFor(b, "document.getElementById('status').textContent.includes('self=p2')");

  for (const id of ['north', 'east']) await click(a, id);
  for (const id of ['north', 'north']) await click(b, id);
  const before = await snapshot(a);
  await Promise.all([click(a, 'harvest', 0), click(b, 'harvest', 0)]);
  await waitFor(a, "JSON.parse(document.getElementById('snapshot').textContent).tree === 'stump'");
  await waitFor(b, "JSON.parse(document.getElementById('snapshot').textContent).tree === 'stump'");
  await sleep(500);
  const afterA = await snapshot(a);
  const afterB = await snapshot(b);
  const logA = await evalJs(a, "document.getElementById('log').textContent");
  const logB = await evalJs(b, "document.getElementById('log').textContent");
  await screenshot(a, join(screenshotDir, '05-race-final-panel-a.png'));
  await screenshot(b, join(screenshotDir, '06-race-final-panel-b.png'));
  const totalWood = afterA.players.reduce((sum, p) => sum + p.wood, 0);
  const harvestIds = [...harvestCommandIds(logA), ...harvestCommandIds(logB)];
  const ackCount = harvestIds.filter((id) => logA.includes(`"type":"ack","id":"${id}"`) || logB.includes(`"type":"ack","id":"${id}"`)).length;
  const treeEmptyCount = harvestIds.filter((id) => logA.includes(`"type":"reject","id":"${id}","reason":"TREE_EMPTY"`) || logB.includes(`"type":"reject","id":"${id}","reason":"TREE_EMPTY"`)).length;
  const evidence = {
    project: 'labs/glyph-commons',
    date: '2026-11-30',
    case: 'AC-1 two real browser contexts concurrent harvest',
    room: 'racebrowser',
    before,
    afterA,
    afterB,
    totalWood,
    ackCount,
    treeEmptyCount,
    pass: afterA.tree === 'stump' && JSON.stringify(afterA) === JSON.stringify(afterB) && totalWood === 1 && ackCount === 1 && treeEmptyCount === 1,
    screenshots: ['docs/screenshots/05-race-final-panel-a.png', 'docs/screenshots/06-race-final-panel-b.png'],
    notes: 'Two headless Chrome browser contexts clicked Harvest without awaiting either result; token/joinId values are not recorded.',
    logAExcerpt: logA.slice(0, 1200),
    logBExcerpt: logB.slice(0, 1200),
  };
  writeFileSync(join(outDir, 'browser-harvest-race.json'), JSON.stringify(evidence, null, 2) + '\n');
  if (!evidence.pass) throw new Error(JSON.stringify(evidence, null, 2));
}

function harvestCommandIds(log) {
  const ids = [];
  const re = /=> \{"v":1,"type":"cmd","id":"([^"]+)","kind":"harvest","args":\{\}\}/g;
  for (const match of log.matchAll(re)) ids.push(match[1]);
  return ids;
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

async function click(page, id, delay = 220) {
  await evalJs(page, `document.getElementById(${JSON.stringify(id)}).click()`);
  if (delay) await sleep(delay);
}

async function waitFor(page, predicate, timeoutMs = 5000) {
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
