import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { adapters } from '../src/registry.js';
import { startServer } from '../scripts/serve.js';

const output = fileURLToPath(new URL('../artifacts/', import.meta.url));
await mkdir(output, { recursive: true });
const { server, url } = await startServer({ port: 0 });
let browser;
const problems = [];
const results = [];
const launch = { headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] };
if (process.env.CHROMIUM_PATH) launch.executablePath = process.env.CHROMIUM_PATH;
try {
  browser = await chromium.launch(launch);
  const context = await browser.newContext({ viewport: { width: 1440, height: 1040 }, reducedMotion: 'reduce' });
  await context.route('**/*', async (route) => {
    if (new URL(route.request().url()).origin === url) await route.continue();
    else { problems.push(`Unexpected network: ${route.request().url()}`); await route.abort(); }
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
  page.on('response', (response) => { if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`); });
  const readState = async () => JSON.parse(await page.locator('#raw-state').textContent());
  const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Page overflow');

  for (const adapter of adapters) {
    for (const [scenarioIndex, scenario] of adapter.scenarios.entries()) {
      await page.goto(`${url}/#${adapter.id}/${scenario.id}`);
      await page.waitForFunction((title) => document.getElementById('module-title').textContent === title, adapter.title);
      assert.deepEqual(await readState(), adapter.initialState());
      let expected = adapter.initialState();
      for (const [index, step] of scenario.steps.entries()) {
        const result = adapter.transition(expected, step.action);
        expected = result.state;
        await page.locator('#step').click();
        assert.deepEqual(await readState(), expected, `${adapter.id}/${scenario.id} step ${index + 1}`);
        assert.deepEqual((await page.locator('.wire.active').evaluateAll((nodes) => nodes.map((node) => node.dataset.edge))).sort(), [...result.event.links].sort());
        if (scenarioIndex === 0 && index === Math.floor(scenario.steps.length / 2)) {
          await page.screenshot({ path: join(output, `${adapter.id}-desktop.png`), fullPage: true });
          if (adapter.id === 'kafka') {
            await page.evaluate(() => scrollTo(0, 0));
            await page.screenshot({ path: join(output, 'kafka-preview.png') });
          }
        }
      }
      assert.ok(await page.locator('#step').isDisabled());
      assert.equal(await page.locator('#timeline li').count(), scenario.steps.length + 1);
      const finalState = await readState();
      await page.locator('#back').click();
      assert.notDeepEqual(await readState(), finalState);
      await page.locator('#step').click();
      assert.deepEqual(await readState(), finalState);
      await page.locator('#reset').click();
      assert.deepEqual(await readState(), adapter.initialState());
      assert.equal(await page.locator('#timeline li').count(), 1);
      await noOverflow();
      results.push({ module: adapter.id, scenario: scenario.id, steps: scenario.steps.length, passed: true });
    }
  }

  const first = adapters[0];
  const scenario = first.scenarios[0];
  await page.goto(`${url}/#${first.id}/${scenario.id}`);
  await page.locator('#step').click(); await page.locator('#step').click(); await page.locator('#back').click();
  const action = first.actions[0];
  const branchExpected = first.transition(await readState(), action.id).state;
  await page.locator(`[data-action="${action.id}"]`).click();
  assert.deepEqual(await readState(), branchExpected);
  assert.match(await page.locator('#mode-label').textContent(), /自由探索/);
  assert.equal(await page.locator('#timeline li').count(), 3);
  assert.ok(await page.locator('#step').isDisabled());
  await page.locator('.timeline-item[data-index="1"]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.index), '1');
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.index), '1');
  await page.locator('#view-toggle').click();
  assert.equal(await page.locator('#view-toggle').getAttribute('aria-pressed'), 'true');
  const target = page.locator('.rack').last();
  await target.focus(); await page.keyboard.press('Enter');
  assert.equal(await target.getAttribute('aria-pressed'), 'true');
  const targetId = await target.getAttribute('data-node');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.node), targetId);
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.node), targetId);
  const downloadEvent = page.waitForEvent('download');
  await page.locator('#export').click();
  const download = await downloadEvent;
  await download.saveAs(join(output, 'experiment.json'));
  assert.match(download.suggestedFilename(), /\.json$/);
  await page.locator('#reset').click();
  await page.locator('#play').click();
  await page.waitForTimeout(1750);
  await page.locator('#play').click();
  const paused = await readState();
  await page.waitForTimeout(1750);
  assert.deepEqual(await readState(), paused, 'Pause must stop playback');
  await page.goto(`${url}/#missing/scenario`);
  await page.locator('#error').waitFor({ state: 'visible' });
  assert.match(await page.locator('#error').textContent(), /找不到/);
  await page.locator('[data-module="redis"]').click();
  await page.locator('#error').waitFor({ state: 'hidden' });
  assert.ok(await page.locator('#error').isHidden());
  await page.locator('#step').click();
  const beforeSkip = await readState();
  const routeBeforeSkip = page.url();
  await page.locator('.skip-link').focus();
  await page.keyboard.press('Enter');
  assert.equal(page.url(), routeBeforeSkip);
  assert.deepEqual(await readState(), beforeSkip);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'experiment');

  await page.setViewportSize({ width: 390, height: 844 });
  for (const adapter of adapters) {
    await page.locator(`[data-module="${adapter.id}"]`).click();
    await page.waitForFunction((title) => document.getElementById('module-title').textContent === title, adapter.title);
    await noOverflow();
    await page.locator('#step').click();
    await page.locator('.rack').first().click();
    assert.equal(await page.locator('.rack').first().getAttribute('aria-pressed'), 'true');
    await page.screenshot({ path: join(output, `${adapter.id}-mobile.png`), fullPage: true });
    await noOverflow();
    assert.ok(await page.locator('.change-values .after').evaluateAll((nodes) => nodes.every((node) => node.scrollWidth <= node.clientWidth + 1)), 'State differences must wrap inside the panel');
  }
  await page.setViewportSize({ width: 320, height: 740 });
  await noOverflow();
  await page.locator('#step').click();
  assert.ok(await page.locator('.wire.active').count() > 0);
  assert.equal(await page.locator('.wire.active').first().evaluate((node) => getComputedStyle(node).animationName), 'none');
  assert.deepEqual(problems, []);
  const report = { status: 'passed', node: process.version, playwright: '1.62.1', browser: browser.version(),
    viewports: ['1440x1040', '390x844', '320x740'], scenarios: results,
    interactions: ['step', 'rewind', 'reset', 'branch', 'play/pause', 'flat view', 'keyboard inspector', 'keyboard timeline', 'skip link', 'JSON export', 'invalid-route recovery', 'reduced motion', 'state-difference wrapping'],
    externalRequests: 0, browserErrors: problems, scope: 'Real browser against static teaching models; no middleware daemons.' };
  await writeFile(join(output, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`PASS: ${results.length} scenarios, desktop/mobile, keyboard, rewind/branch, export, playback; no browser errors or external requests.`);
} finally {
  if (browser) await browser.close();
  await new Promise((accept, reject) => server.close((error) => error ? reject(error) : accept()));
}
