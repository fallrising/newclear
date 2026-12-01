import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir, readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {preview} from '../bin/office-preview.mjs';
import {applyReport, initialState, publicState} from '../src/core.mjs';

const chrome = process.env.OFFICE_CHROME;
if (!chrome) throw new Error('set OFFICE_CHROME to a local Chrome/Chromium executable');

const screenshotDir = process.env.OFFICE_SCREENSHOTS;
const sceneSelector = '#office-stage';
const canvasSelector = '#scene-viewport canvas';
const nightTime = '2026-10-31T15:00:00Z';
const namePayload = '<img src=x onerror=alert(1)>';
const summaryPayload = '<svg onload=alert(2)></svg>';
const bot = (id, name, seat, status, extra = {}) => ({
  id, name, seat, role: '測試 Agent', status, reportedStatus: status, summary: '固定摘要',
  stale: false, alert: false, collaborators: [], revision: 1, lastSeen: nightTime, ...extra
});
const codex = bot('codex', 'Codex', 'director', 'coding', {collaborators: ['claude']});
const claude = bot('claude', 'Claude', 'desk-1', 'terminal');
const cursor = bot('cursor', 'Cursor', 'desk-2', 'browsing');
const grok = bot('grok', 'Grok', 'desk-3', 'thinking');
const staleAlert = {
  ...grok, status: 'idle', reportedStatus: 'error', stale: true, alert: true, revision: 2
};
const working = [codex, claude, cursor, grok];
const remaining = [
  bot('coffee', 'Coffee', 'director', 'idle'),
  bot('request', 'Request', 'desk-1', 'needs-you', {alert: true}),
  bot('completion', 'Completion', 'desk-2', 'done'),
  bot('failure', namePayload, 'desk-3', 'error', {alert: true, summary: summaryPayload})
];
const baseline = [codex, claude, {...cursor, status: 'idle', reportedStatus: 'idle', revision: 2}, staleAlert];

function state(mode, bots) {
  return {schemaVersion: 1, mode, simulated: mode === 'demo', serverTime: nightTime, bots};
}

function row(page, id) {
  return page.locator(`#agents li[data-agent="${id}"]`);
}

function labelSelector(id) {
  return `#scene-labels .agent-label[data-agent="${id}"]`;
}

async function sceneLabel(page, id, conditions = '') {
  const label = page.locator(labelSelector(id) + conditions);
  await label.waitFor({state: 'attached'});
  return label;
}

async function nextPoll(page, elapsed = 17_000) {
  const response = page.waitForResponse(response => new URL(response.url()).pathname === '/state');
  await page.clock.fastForward(elapsed);
  await response;
}

async function waitForConnection(page, mode) {
  const connection = page.locator(`#connection[data-connection="${mode}"]`);
  await connection.waitFor();
  return connection;
}

async function waitForProjectionChange(page, id, before) {
  await page.waitForFunction(([selector, previous]) => {
    const transform = document.querySelector(selector)?.style.transform;
    return transform && transform !== previous;
  }, [labelSelector(id), before]);
}

async function projection(page, id) {
  await page.waitForFunction(selector => document.querySelector(selector)?.style.transform, labelSelector(id));
  return page.locator(labelSelector(id)).evaluate(label => label.style.transform);
}

async function openOffice(page, url, mode) {
  await page.clock.install({time: new Date(nightTime)});
  await page.goto(url);
  await waitForConnection(page, mode);
  await page.locator(`${sceneSelector}[data-scene="ready"]`).waitFor();
  await page.locator(canvasSelector).waitFor();
}

async function listen(server) {
  const listening = once(server, 'listening');
  server.listen(0, '127.0.0.1');
  await listening;
  return `http://127.0.0.1:${server.address().port}`;
}

function close(server) {
  if (!server?.listening) return;
  server.closeAllConnections();
  return new Promise(resolve => server.close(resolve));
}

function trackPageErrors(page, errors) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', async dialog => {
    errors.push(`unexpected dialog from page: ${dialog.message()}`);
    await dialog.dismiss();
  });
}

let snapshot = state('demo', working);
let unavailable = false;
const backend = createServer((req, res) => {
  if (req.method !== 'GET' || req.url !== '/state') {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(unavailable ? 503 : 200, {'content-type': 'application/json'});
  res.end(unavailable ? '{}' : JSON.stringify(snapshot));
});

let browser;
let server;
try {
  const endpoint = await listen(backend);
  server = preview(endpoint);
  const url = await listen(server);
  browser = await chromium.launch({
    executablePath: chrome, chromiumSandbox: true, headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  if (screenshotDir) await mkdir(screenshotDir, {recursive: true});
  const desktop = await browser.newPage({viewport: {width: 1440, height: 1000}, reducedMotion: 'no-preference'});
  desktop.setDefaultTimeout(25_000);
  trackPageErrors(desktop, errors);
  await openOffice(desktop, url, 'demo');
  assert.match(await desktop.locator('#connection').innerText(), /模擬資料/);
  assert.equal(await desktop.locator('#agents li').count(), 4);
  const expectedLabels = {
    codex: '寫程式', claude: '終端中', cursor: '瀏覽網頁', grok: '思考中',
    coffee: '空閒', request: '需要你', completion: '已完成', failure: '出錯'
  };
  async function verifyLabels(bots) {
    for (const {id} of bots) {
      const label = expectedLabels[id];
      assert.equal(await row(desktop, id).locator('.agent-state').innerText(), `測試 Agent · ${label}`);
      const sceneState = (await sceneLabel(desktop, id)).locator('.agent-label-state');
      assert.equal(await sceneState.textContent(), label);
    }
  }
  await verifyLabels(working);
  await sceneLabel(desktop, 'codex', '[data-zone="desk"]');
  await sceneLabel(desktop, 'claude', '[data-zone="desk"]');
  snapshot = state('demo', remaining);
  await nextPoll(desktop);
  await verifyLabels(remaining);
  const unsafeLabel = await sceneLabel(desktop, 'failure');
  assert.equal(await unsafeLabel.locator('.agent-label-name').textContent(), namePayload);
  assert.equal(await unsafeLabel.locator('.agent-label-summary').textContent(), summaryPayload);
  assert.equal(await unsafeLabel.locator('img, svg').count(), 0);
  assert.equal(await row(desktop, 'failure').locator('h3').innerText(), namePayload);
  const inspectButton = row(desktop, 'failure').locator('.agent-trigger');
  await inspectButton.focus();
  await desktop.keyboard.press('Enter');
  assert.equal(await desktop.locator('#detail-name').innerText(), namePayload);
  assert.equal(await desktop.locator('#detail-summary').innerText(), summaryPayload);
  assert.equal(await desktop.locator('#agents img, #agents svg, #agent-details img, #agent-details svg').count(), 0);
  await desktop.locator('#detail-close').focus();
  await desktop.keyboard.press('Enter');
  assert.equal(await row(desktop, 'failure').locator('.agent-trigger').evaluate(button => document.activeElement === button), true);

  const lastGood = await desktop.locator('#last-success').innerText();
  assert.match(lastGood, /上次成功：/);
  unavailable = true;
  await nextPoll(desktop);
  const offline = await waitForConnection(desktop, 'offline');
  assert.match(await offline.innerText(), /連線中斷/);
  assert.match(await desktop.locator('#data-mode').innerText(), /模擬資料/);
  assert.equal(await desktop.locator('#last-success').innerText(), lastGood);
  assert.equal(await desktop.locator('#agents li').count(), 4);
  assert.equal(await row(desktop, 'failure').locator('h3').innerText(), namePayload);

  unavailable = false;
  snapshot = state('live', baseline);
  await nextPoll(desktop, 32_000);
  await waitForConnection(desktop, 'live');
  await sceneLabel(desktop, 'codex', '[data-zone="desk"][data-moving="false"]');
  await sceneLabel(desktop, 'cursor', '[data-zone="rest"]');
  await sceneLabel(desktop, 'grok', '[data-zone="desk"]');
  assert.equal(await desktop.locator('#night-overlay').isChecked(), false);
  assert.match(await row(desktop, 'grok').innerText(), /出錯/);
  assert.match(await row(desktop, 'grok').innerText(), /資料過期/);
  assert.match(await (await sceneLabel(desktop, 'grok')).innerText(), /出錯/);
  if (screenshotDir) await desktop.screenshot({path: join(screenshotDir, 'desktop.png'), fullPage: true});

  const codexDesk = await projection(desktop, 'codex');
  const staleDesk = await projection(desktop, 'grok');
  const pairing = [codex, {...claude, collaborators: ['codex'], revision: 2}, baseline[2], staleAlert];
  snapshot = state('live', pairing);
  await nextPoll(desktop);
  await sceneLabel(desktop, 'codex', '[data-zone="meeting"][data-moving="true"]');
  await sceneLabel(desktop, 'claude', '[data-zone="meeting"]');
  await waitForProjectionChange(desktop, 'codex', codexDesk);
  // The scene caps elapsed time per frame. Drive its installed test clock in
  // frame-sized steps so software WebGL speed does not set the arrival deadline.
  const movingCodex = desktop.locator(labelSelector('codex') + '[data-moving="true"]');
  for (let frame = 0; frame < 240 && await movingCodex.count(); frame++) {
    await desktop.clock.fastForward(50);
  }
  const codexLabel = await sceneLabel(desktop, 'codex', '[data-zone="meeting"][data-moving="false"]');
  await codexLabel.click();
  await desktop.getByRole('heading', {name: 'Codex', exact: true}).and(desktop.locator('#detail-name')).waitFor();
  assert.equal(await desktop.locator('#detail-name').innerText(), 'Codex');
  await desktop.locator('#detail-close').click();

  await desktop.locator('#night-overlay').check();
  await desktop.locator(`${sceneSelector}[data-night="true"]`).waitFor();
  await sceneLabel(desktop, 'cursor', '[data-zone="exit"]');
  await sceneLabel(desktop, 'codex', '[data-zone="meeting"]');
  await sceneLabel(desktop, 'grok', '[data-zone="desk"][data-moving="false"]');
  assert.equal(await projection(desktop, 'grok'), staleDesk);
  await desktop.locator('#night-overlay').uncheck();
  await desktop.locator(`${sceneSelector}[data-night="false"]`).waitFor();
  await sceneLabel(desktop, 'cursor', '[data-zone="rest"]');

  // Lose the actual context while keeping the page and its current snapshot alive.
  await desktop.locator(canvasSelector).evaluate(canvas => {
    const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('WEBGL_lose_context unavailable');
    extension.loseContext();
  });
  await desktop.locator(`${sceneSelector}[data-scene="unavailable"]`).waitFor();
  await desktop.locator('#scene-message').getByRole('link', {name: '查看文字狀態'}).click();
  assert.equal(new URL(desktop.url()).hash, '#roster-title');
  await row(desktop, 'grok').locator('.agent-trigger').click();
  assert.equal(await desktop.locator('#detail-status').innerText(), '出錯');
  await desktop.close();
  console.log('PASS: Chrome WebGL, eight statuses, reciprocal collaboration, stale alert, night, demo disconnection, safe text and context-loss fallback');

  snapshot = state('live', baseline);
  const mobile = await browser.newPage({
    viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    reducedMotion: 'reduce'
  });
  mobile.setDefaultTimeout(25_000);
  trackPageErrors(mobile, errors);
  await openOffice(mobile, url, 'live');
  assert.equal(await mobile.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const defaultProjection = await projection(mobile, 'grok');
  await mobile.getByRole('button', {name: '向右旋轉'}).tap();
  await waitForProjectionChange(mobile, 'grok', defaultProjection);
  const rotated = await projection(mobile, 'grok');
  await mobile.getByRole('button', {name: '放大', exact: true}).tap();
  await waitForProjectionChange(mobile, 'grok', rotated);
  await mobile.getByRole('button', {name: '重設視角'}).tap();
  await mobile.waitForFunction(([selector, expected]) => {
    return document.querySelector(selector)?.style.transform === expected;
  }, [labelSelector('grok'), defaultProjection]);
  const mobileCodexDesk = await projection(mobile, 'codex');
  if (screenshotDir) await mobile.screenshot({path: join(screenshotDir, 'mobile.png'), fullPage: true});

  snapshot = state('live', [
    ...pairing.slice(0, 2),
    {...cursor, status: 'done', reportedStatus: 'done', revision: 3},
    staleAlert
  ]);
  await nextPoll(mobile);
  await sceneLabel(mobile, 'codex', '[data-zone="meeting"][data-moving="false"]');
  await sceneLabel(mobile, 'claude', '[data-zone="meeting"][data-moving="false"]');
  await sceneLabel(mobile, 'cursor', '[data-status="done"][data-moving="false"][data-completed="false"]');
  await waitForProjectionChange(mobile, 'codex', mobileCodexDesk);
  assert.match(await row(mobile, 'cursor').innerText(), /已完成/);
  assert.deepEqual(errors, []);
  console.log('PASS: Chrome mobile viewport and touch camera controls, reduced-motion seat changes and completion');

  const hosts = JSON.parse(await readFile(new URL('../local-hosts.json', import.meta.url), 'utf8'));
  snapshot = publicState(initialState(), hosts, Date.parse(nightTime));
  await nextPoll(mobile);
  await mobile.locator('#night-overlay').check();
  for (const {id, role} of hosts.bots) {
    assert.equal(await row(mobile, id).locator('.agent-state').innerText(), `${role} · 尚無回報`);
    const label = await sceneLabel(mobile, id, '[data-zone="desk"][data-status="unreported"][data-moving="false"]');
    await label.waitFor({state: 'visible'});
    assert.equal(await label.locator('.agent-label-state').innerText(), '尚無回報');
  }
  const visibleLabels = await mobile.locator('#scene-labels .agent-label:not([hidden])').evaluateAll(labels => labels.map(label => {
    const {left, top, right, bottom} = label.getBoundingClientRect();
    const leader = label.previousElementSibling;
    return {left, top, right, bottom, id: label.dataset.agent,
      hasLeader: leader.matches('.agent-leader:not([hidden])') && Boolean(leader.style.transform)};
  }));
  assert.equal(visibleLabels.length, 7);
  for (const [index, label] of visibleLabels.entries()) {
    assert.ok(label.hasLeader, `missing leader for ${label.id}`);
    for (const other of visibleLabels.slice(index + 1)) {
      assert.ok(label.right <= other.left || other.right <= label.left || label.bottom <= other.top || other.bottom <= label.top,
        `overlapping scene labels for ${label.id} and ${other.id}`);
    }
  }
  assert.equal(await mobile.locator('#scene-label-notice').isVisible(), false);
  assert.equal(await mobile.locator('#agents li').count(), 7);
  const localState = initialState();
  applyReport(localState, {agentId: 'pi', status: 'done', taskType: 'general', collaborators: [],
    expectedRevision: 0, eventId: '14a3aff1-ab7c-4cfd-a690-ae12c2fea5c3'}, Date.parse(nightTime));
  snapshot = publicState(localState, hosts, Date.parse(nightTime));
  await nextPoll(mobile);
  const pi = mobile.locator('#agents li[data-agent="pi"][data-status="done"]');
  await pi.waitFor();
  assert.equal(await pi.locator('.agent-state').innerText(), 'CLI 程序 · 程序已退出（0）');
  await pi.locator('.agent-trigger').click();
  assert.equal(await mobile.locator('#detail-status').innerText(), '程序已退出（0）');
  assert.equal(await mobile.locator('#detail-summary').innerText(), '一般任務：CLI 程序以代碼 0 退出');

  // All seven idle tools share the nighttime exit, so there is little room for their labels.
  await mobile.setViewportSize({width: 240, height: 844});
  const idle = initialState();
  for (const {id} of hosts.bots) {
    applyReport(idle, {agentId: id, status: 'idle', taskType: 'general', collaborators: [],
      expectedRevision: 0, eventId: '274ca30a-5c66-4a46-8678-5ff77f6910b2'}, Date.parse(nightTime));
  }
  snapshot = publicState(idle, hosts, Date.parse(nightTime));
  await nextPoll(mobile);
  await mobile.waitForFunction(count => {
    const labels = [...document.querySelectorAll('#scene-labels .agent-label[data-zone="exit"]')];
    return labels.length === count && labels.some(label => label.hidden) && labels.some(label => !label.hidden);
  }, hosts.bots.length);
  const listLink = mobile.getByRole('link', {name: '查看完整 Agent 狀態'});
  await listLink.waitFor({state: 'visible'});
  await listLink.click();
  assert.equal(new URL(mobile.url()).hash, '#roster-title');
  const roster = mobile.getByRole('list', {name: 'Agent 工作狀態'});
  assert.equal(await roster.getByRole('listitem').count(), hosts.bots.length);
  for (const {name} of hosts.bots) {
    assert.equal(await roster.getByRole('button', {name: `${name} · 空閒 · 查看詳情`}).count(), 1);
  }
  assert.deepEqual(errors, []);
  console.log('PASS: Chrome mobile local roster, nonoverlapping labels with leaders, crowd notice, full roster and CLI process exit');
} finally {
  try {
    await browser?.close();
  } finally {
    await Promise.all([close(server), close(backend)]);
  }
}
