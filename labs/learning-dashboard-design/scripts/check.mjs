import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { data } from '../web/data.js';
import { renderToday } from '../web/views/today.js';
import { renderSprint } from '../web/views/sprint.js';
import { renderGarden, bindGarden, resetGarden } from '../web/views/garden.js';
import { handleRequest } from '../dist/server/index.js';
import { readConfig, validateConfig } from './config.mjs';
import { build, collectAssets } from './build.mjs';
import { exportHtml } from './export-html.mjs';

const sum = values => values.reduce((total, value) => total + value, 0);
assert.equal(data.daily.length, 84);
assert.equal(sum(data.daily.map(day => day.minutes)), 5190);
assert.equal(data.daily.filter(day => day.minutes > 0).length, 42);
assert.equal(sum(data.daily.slice(-7).map(day => day.minutes)), 744);
assert.equal(sum(data.daily.slice(-14, -7).map(day => day.minutes)), 666);
for (const course of data.courses) assert.equal(sum(data.daily.slice(-7).map(day => day.byCourse[course.id])), course.minutes);
for (const day of data.daily) assert.equal(sum(Object.values(day.byCourse)), day.minutes);
let renders = 0;
for (const course of ['all', ...data.courses.map(item => item.id)]) {
  for (const range of ['week', 'month']) {
    for (const [render, count] of [[renderToday, 5], [renderSprint, 4], [renderGarden, 4]]) {
      const html = render(data, { course, range, tasksDone: [], timerRemaining: 1500 });
      assert.equal((html.match(/<article /g) || []).length, count);
      for (const card of html.split('<article ').slice(1)) {
        assert.equal((card.match(/data-hero="true"/g) || []).length, 1);
        for (const part of ['tray-header', 'meta', 'panel']) assert.ok(card.includes(`class="${part}"`));
      }
      assert.ok(!html.includes('NaN'));
      renders++;
    }
  }
}
assert.match(renderSprint(data, { course: 'all' }), /\+11% <span>近 7 天時數增益/);
const declining = { ...data, daily: data.daily.map((day, index) => ({ ...day, byCourse: { ...day.byCourse, systems: index >= 77 ? 0 : day.byCourse.systems } })) };
assert.doesNotMatch(renderSprint(declining, { course: 'all' }), /class="gain sprint-gain"/);
// Exercise the actual expanded-course handler with a minimal DOM boundary fake.
let clickCourse;
const courseButton = { dataset: { gardenCourse: 'systems' }, addEventListener(_event, handler) { clickCourse = handler; }, focus() {} };
const gardenRoot = {
  innerHTML: '',
  querySelectorAll(selector) { return selector === '[data-garden-course]' ? [courseButton] : []; },
  querySelector(selector) { return selector.startsWith('[data-garden-course=') ? courseButton : null; },
};
for (const delta of [-7, 0, 9, null]) {
  resetGarden();
  const fixture = { ...data, courses: [{ ...data.courses[0], delta }] };
  bindGarden(gardenRoot, { data: fixture, state: { course: 'systems' } });
  clickCourse();
  const detail = gardenRoot.innerHTML.split('class="garden-course-detail"')[1].split('</div>')[0];
  assert.equal(detail.includes('class="gain"'), delta === 9);
}
resetGarden();

const config = await readConfig();
assert.equal(config.expiresAt, null, 'The checked-in lab must not expire.');
assert.throws(() => validateConfig({ ...config, expiresAt: 'bad date' }));
assert.throws(() => validateConfig({ ...config, publishedAt: '2027-01-01T00:00:00.000Z' }));
assert.throws(() => validateConfig({ ...config, timezone: 'invalid/timezone' }));
assert.throws(() => validateConfig({ ...config, demoDate: '2028-01-01' }));
const example = await readConfig('config/one-week.example.json');
assert.throws(() => validateConfig({ ...example, expiresAt: '2027-01-09T00:00:00.000Z' }));
const assets = await collectAssets();
const paths = ['/', ...Object.keys(assets), '/api/site-info'];
for (const pathname of paths) {
  const response = handleRequest(new Request('https://example.test' + pathname), Date.UTC(2200, 0, 1));
  assert.equal(response.status, 200, pathname);
  assert.match(response.headers.get('Cache-Control'), /no-store/);
  assert.equal(await handleRequest(new Request('https://example.test' + pathname, { method: 'HEAD' })).text(), '');
}
assert.equal(handleRequest(new Request('https://example.test/missing')).status, 404);
assert.equal(handleRequest(new Request('https://example.test/%E0%A4%A')).status, 400);
assert.equal(handleRequest(new Request('https://example.test/', { method: 'POST' })).status, 405);
assert.equal(handleRequest(new Request('https://example.test/constructor')).status, 404);
assert.equal((await handleRequest(new Request('https://example.test/api/site-info')).json()).expiresAt, null);
for (const [url, [, encoded]] of Object.entries(assets)) {
  const staticFile = await readFile(path.join('dist/client', url));
  assert.deepEqual(staticFile, Buffer.from(encoded, 'base64'));
}
assert.equal(JSON.parse(await readFile('dist/client/api/site-info', 'utf8')).expiresAt, null);

const scratch = await mkdtemp(path.join(tmpdir(), 'learning-dashboard-check-'));
try {
  const invalidConfig = path.join(scratch, 'invalid.json');
  await writeFile(invalidConfig, JSON.stringify({ ...config, expiresAt: 'invalid' }));
  const rejectedStartup = spawnSync(process.execPath, ['scripts/dev.mjs', '--config', invalidConfig, '--port', '0'], { encoding: 'utf8', timeout: 10000 });
  assert.equal(rejectedStartup.status, 1, 'Invalid expiry configuration must fail startup.');
  assert.doesNotMatch(rejectedStartup.stdout, /Learning Dashboard lab/);
  // Run the actual development HTTP server; the port is assigned by the OS.
  const server = spawn(process.execPath, ['scripts/dev.mjs', '--port', '0', '--host', '127.0.0.1', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Development server did not start.')), 10000);
      let output = '';
      server.stdout.on('data', chunk => {
        output += chunk.toString();
        const address = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
        if (address) { clearTimeout(timeout); resolve(address); }
      });
      server.once('error', error => { clearTimeout(timeout); reject(error); });
      server.once('exit', code => { clearTimeout(timeout); reject(new Error(`Development server exited: ${code}`)); });
    });
    assert.match(await (await fetch(base)).text(), /id="view"/);
    assert.equal((await (await fetch(base + '/api/site-info')).json()).expiresAt, null);
    assert.equal((await fetch(base + '/__qa/responsive')).status, 200);
    assert.equal((await fetch(base + '/missing')).status, 404);
    assert.equal((await fetch(base + '/%E0%A4%A')).status, 400);
    assert.equal((await fetch(base + '/', { method: 'POST' })).status, 405);
    assert.equal(await (await fetch(base + '/app.js', { method: 'HEAD' })).text(), '');
  } finally {
    server.kill();
    if (server.exitCode === null) await new Promise(resolve => server.once('exit', resolve));
  }
  // Build and import real generated Worker code with a fake request clock only.
  const output = path.join(scratch, 'build');
  await build({ out: output });
  await access(path.join(output, 'client/index.html'));
  await build({ config: 'config/one-week.example.json', out: output });
  await assert.rejects(access(path.join(output, 'client')), { code: 'ENOENT' });
  const original = await readFile(path.join(output, 'server/index.js'), 'utf8');
  await build({ config: 'config/one-week.example.json', out: output });
  assert.equal(await readFile(path.join(output, 'server/index.js'), 'utf8'), original, 'Rebuild must not move expiry.');
  const ttl = await import(pathToFileURL(path.join(output, 'server/index.js')).href);
  const expiry = Date.parse(example.expiresAt);
  for (const pathname of paths) {
    const request = new Request('https://example.test' + pathname);
    assert.equal(ttl.handleRequest(request, expiry - 1).status, 200, pathname);
    for (const now of [expiry, expiry + 1]) {
      const response = ttl.handleRequest(request, now);
      assert.equal(response.status, 410, pathname);
      assert.match(response.headers.get('Cache-Control'), /no-store/);
    }
    const expiredHead = ttl.handleRequest(new Request(request.url, { method: 'HEAD' }), expiry);
    assert.equal(expiredHead.status, 410);
    assert.equal(await expiredHead.text(), '');
  }
  assert.equal(ttl.handleRequest(new Request('https://example.test/missing'), expiry).status, 410);
  assert.equal(ttl.handleRequest(new Request('https://example.test/', { method: 'POST' }), expiry).status, 410);

  const exported = await exportHtml(path.join(scratch, 'dashboard.html'));
  const html = await readFile(exported.file, 'utf8');
  assert.equal(exported.modules.size, 7);
  assert.doesNotMatch(html, /(?:src|href)=["']\//);
  assert.ok(html.includes('data:font/woff;base64,') && html.includes('data:image/svg+xml;base64,'));
  for (const [name, module] of exported.modules) {
    const syntax = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: module.code, encoding: 'utf8' });
    assert.equal(syntax.status, 0, `${name}: ${syntax.stderr}`);
    assert.doesNotMatch(module.code, /from\s+['"]\./);
    assert.doesNotMatch(module.code, /fetch\s*\(/, `${name} must not need a network request.`);
  }
  const offlineInfo = await import(exported.modules.get('site-info.js').url);
  assert.deepEqual(await offlineInfo.loadSiteInfo(), { edition: 'offline', expiresAt: null, timezone: 'Asia/Singapore' });
  const packedData = await import(exported.modules.get('data.js').url);
  for (const [module, render] of [['views/today.js', 'renderToday'], ['views/sprint.js', 'renderSprint'], ['views/garden.js', 'renderGarden']]) {
    const packed = await import(exported.modules.get(module).url);
    assert.ok(packed[render](packedData.data, { course: 'all', range: 'week', tasksDone: [], timerRemaining: 1500 }).includes('data-hero="true"'));
  }
  console.log(JSON.stringify({ status: 'PASS', renders, assetRoutes: paths.length, checks: ['synthetic data', 'one hero marker per card', 'positive-only gain', 'static bytes', 'real development HTTP server', 'HTTP methods and malformed paths', 'fixed seven-day TTL', 'seven packed ES modules'], browserLayout: 'not measured by this Node check' }));
} finally {
  await rm(scratch, { recursive: true, force: true });
}
