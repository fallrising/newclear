// experiments/verify-bell.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(
  path.resolve(__dirname, '../../glyph-optics/package.json')
)('puppeteer-core');

function instrument(absent) {
  const events = window.bellTrace = [];
  if (absent) {
    for (const key of ['AudioContext', 'webkitAudioContext'])
      Object.defineProperty(window, key, { configurable: true, value: undefined });
    return;
  }
  const Native = window.AudioContext;
  if (!Native) throw new Error('Expected real Web Audio');
  const Wrapped = new Proxy(Native, {
    construct(target, args, self) {
      const ctx = Reflect.construct(target, args, self);
      events.push({ op: 'context' });
      return ctx;
    },
  });
  window.AudioContext = Wrapped;
  if (window.webkitAudioContext === Native) window.webkitAudioContext = Wrapped;
  const ids = new WeakMap();
  let next = 0;
  for (const op of ['start', 'stop']) {
    const native = OscillatorNode.prototype[op];
    OscillatorNode.prototype[op] = function (...args) {
      const now = this.context.currentTime;
      const result = Reflect.apply(native, this, args);
      if (!ids.has(this)) {
        ids.set(this, ++next);
        this.addEventListener('ended', () =>
          events.push({ op: 'ended', id: ids.get(this), now: this.context.currentTime }));
      }
      events.push({
        op, id: ids.get(this), hz: this.frequency.value, type: this.type,
        at: args[0] ?? 0, now,
      });
      return result;
    };
  }
}

(async () => {
  assert.ok(process.env.CHROME, 'Set CHROME to the Chrome executable path');
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME, headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    for (const absent of [false, true]) {
      const page = await browser.newPage();
      const errors = [];
      await page.setViewport({ width: 480, height: 360 });
      page.on('pageerror', error => errors.push(String(error)));
      await page.evaluateOnNewDocument(instrument, absent);
      await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
      await page.waitForSelector('output', { visible: true });
      const trace = () => page.evaluate(() => bellTrace);
      const starts = async () => (await trace()).filter(e => e.op === 'start');
      const output = () => page.$eval('output', el => el.textContent);
      const key = k => page.keyboard.press(k);
      const box = await page.$('#harbor-bell');
      const checked = () => box.evaluate(el => el.checked);
      const reset = async () => {
        await key('r');
        assert.match(await output(), /座標\s+1,3.*木材\s+0.*中斷/);
      };
      const win = async () => {
        await page.evaluate(() => document.activeElement?.blur());
        for (const k of [
          'ArrowUp', 'ArrowUp', 'e', 'ArrowRight', 'ArrowRight',
          'ArrowDown', 'ArrowDown', 'e', ...Array(4).fill('ArrowRight'),
        ]) await key(k);
        assert.match(await output(), /第一關完成/);
      };
      const postWin = async () => {
        for (const k of ['ArrowLeft', 'ArrowRight', 'e']) await key(k);
      };

      if (absent) {
        assert.ok(await page.evaluate(() => !window.AudioContext && !window.webkitAudioContext));
        if (box && await box.isVisible() && !await box.evaluate(el => el.matches(':disabled'))) {
          await box.click();
        }
        await win();
        assert.deepEqual(await trace(), []);
        console.log('PASS: wins silently without AudioContext');
      } else {
        assert.ok(box && await box.evaluate(el =>
          el instanceof HTMLInputElement && el.type === 'checkbox' && !el.checked));
        await win();
        assert.deepEqual(await trace(), [], 'Default win instantiated audio');
        await box.click();
        assert.equal(await checked(), true);
        await postWin();
        assert.deepEqual(await starts(), [], 'Retroactive ring');
        await reset();
        assert.equal(await checked(), true);
        console.log('PASS: silent default, no retroactive ring, reset preserves opt-in');

        for (const [i, cancel] of [
          [0, () => box.click()],
          [1, reset],
        ]) {
          if (i) {
            await reset();
            await box.click();
            assert.equal(await checked(), true);
          }
          await win();
          const all = await starts();
          assert.equal(all.length, (i + 1) * 3);
          const chord = all.slice(-3);
          assert.deepEqual(chord.map(e => e.hz).sort((a, b) => a - b), [330, 698, 1320]);
          assert.ok(chord.every(e => e.type === 'sine' && Number.isFinite(e.at)));
          await postWin();
          assert.equal((await starts()).length, all.length, 'Post-win action rang again');

          const before = await trace();
          const ids = chord.map(e => e.id);
          const pending = ids.filter(id => !before.some(e => e.id === id && e.op === 'ended'));
          assert.ok(pending.length, 'Bell already ended before cancellation');
          await cancel();
          const after = await trace();
          for (const id of pending) {
            const original = before.filter(e => e.id === id && e.op === 'stop').at(-1);
            assert.ok(after.slice(before.length).some(e => e.id === id && e.op === 'stop' &&
              e.at <= e.now + 0.02 && (!original || Math.max(e.at, e.now) < original.at)),
            `Partial ${id} was not stopped early`);
          }
          await page.waitForFunction(ids => ids.every(id =>
            bellTrace.some(e => e.op === 'ended' && e.id === id)), { timeout: 2000 }, ids);
          assert.equal((await starts()).length, all.length);
          assert.equal(await checked(), Boolean(i));
          console.log(`PASS: win ${i + 1} rang 330/698/1320 Hz once; ${i ? 'reset' : 'opt-out'} stopped active tails`);
        }
      }
      assert.deepEqual(errors, [], 'Page errors');
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
