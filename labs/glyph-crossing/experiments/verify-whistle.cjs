const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(
  path.resolve(__dirname, '../../glyph-optics/package.json')
)('puppeteer-core');

function instrument(mode) {
  const trace = window.whistleTrace = [];
  const Native = window.AudioContext || window.webkitAudioContext;
  if (mode !== 'absent' && !Native) throw new Error('Expected native Web Audio');

  const Context = mode === 'absent' ? undefined : new Proxy(Native, {
    construct(target, args, self) {
      trace.push({ op: 'context' });
      if (mode === 'denied') throw new DOMException('Audio denied', 'NotAllowedError');
      const ctx = Reflect.construct(target, args, self);
      if (mode === 'delayed') {
        const suspended = ctx.suspend();
        const resume = ctx.resume.bind(ctx);
        ctx.resume = () => new Promise(resolve => {
          window.resumeWhistle = async () => {
            await suspended;
            await resume();
            resolve();
          };
        });
      }
      return ctx;
    },
  });
  for (const key of ['AudioContext', 'webkitAudioContext']) {
    Object.defineProperty(window, key, { configurable: true, value: Context });
  }
  if (mode === 'absent') return;

  const ids = new WeakMap();
  let next = 0;
  for (const op of ['start', 'stop']) {
    const native = OscillatorNode.prototype[op];
    OscillatorNode.prototype[op] = function (...args) {
      const now = this.context.currentTime;
      const result = Reflect.apply(native, this, args);
      if (!ids.has(this)) {
        const id = ++next;
        ids.set(this, id);
        this.addEventListener('ended', () => trace.push({ op: 'ended', id }));
      }
      trace.push({ op, id: ids.get(this), hz: this.frequency.value, at: args[0] ?? 0, now });
      return result;
    };
  }
}

const L = 'ArrowLeft', R = 'ArrowRight', E = 'e';
const balanced = [E, L, E, R, E, L, L, E, R, R, E, L, L, E];
const unbalanced = [E, L, E, R, E, L, E, R, E, L, L, E];

async function verify(browser, mode) {
  const page = await browser.newPage();
  try {
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: mode === 'native' ? 'no-preference' : 'reduce' }]);
    await page.evaluateOnNewDocument(instrument, mode);
    await page.goto(pathToFileURL(path.resolve(__dirname, '../ballast.html')).href);

    const box = await page.waitForSelector('#departure-whistle');
    assert(await box.evaluate(el =>
      el instanceof HTMLInputElement && el.type === 'checkbox' && !el.checked));
    const checked = () => box.evaluate(el => el.checked);
    const keys = async (...seq) => {
      for (const key of seq) await page.keyboard.press(key);
    };
    const status = async pattern =>
      assert.match(await page.$eval('output', el => el.textContent), pattern);
    const toggle = async expected => {
      await box.focus();
      await page.keyboard.press('Space');
      assert.equal(await checked(), expected);
      await box.evaluate(el => el.blur());
    };
    const win = async () => {
      await keys(...balanced);
      await status(/第三關完成/);
      assert(await page.$('svg.departing'), 'Expected castoff with the departure signal');
    };
    const reset = async () => {
      await keys('r');
      await status(/北岸貨棧/);
    };
    const trace = () => page.evaluate(() => window.whistleTrace);
    const starts = events => events.filter(e => e.op === 'start');

    if (mode === 'absent') {
      assert(await box.evaluate(el => el.matches(':disabled')));
      await win();
      assert.deepEqual(await trace(), []);
    } else if (mode === 'delayed') {
      await toggle(true);
      await win();
      await reset();
      await toggle(false);
      await page.evaluate(() => window.resumeWhistle());
      assert.deepEqual(starts(await trace()), [], 'Late resume played a stale whistle');
    } else if (mode === 'denied') {
      await toggle(false);
      await win();
      const events = await trace();
      assert(events.some(e => e.op === 'context'), 'Constructor failure was not exercised');
      assert.deepEqual(starts(events), []);
    } else {
      await win();
      assert.deepEqual(await trace(), [], 'Default departure touched audio');
      await toggle(true);
      await keys(E);
      assert.deepEqual(starts(await trace()), [], 'Late opt-in played a cue');
      await reset();
      assert.equal(await checked(), true);

      await keys(...unbalanced);
      await status(/偏重.*滑回碼頭|箱子已回到碼頭/);
      await page.waitForFunction(() => /箱子已回到碼頭/.test(
        document.querySelector('output').textContent));
      assert.deepEqual(starts(await trace()), [], 'Cargo slip played a cue');
      await reset();

      for (const cancel of ['reset', 'uncheck']) {
        const previous = starts(await trace()).length;
        await win();
        const chord = starts(await trace()).slice(previous);
        assert.deepEqual(chord.map(e => e.hz).sort((a, b) => a - b), [196, 294, 392]);
        await keys(E, E);
        const before = await trace();
        assert.equal(starts(before).length, previous + chord.length, 'Extra E replayed the cue');
        const pending = chord.filter(({ id }) =>
          !before.some(e => e.id === id && e.op === 'ended'));
        assert(pending.length > 0, 'No active tails left to cancel');

        if (cancel === 'reset') {
          await reset();
          assert.equal(await checked(), true);
        } else {
          await toggle(false);
        }

        const after = await trace();
        for (const { id } of pending) {
          const scheduled = before.filter(e => e.id === id && e.op === 'stop').at(-1);
          assert(scheduled, 'Expected a scheduled natural end');
          assert(after.slice(before.length).some(e => e.op === 'stop' && e.id === id &&
            e.at <= e.now + 0.030 && Math.max(e.at, e.now) < scheduled.at),
            `${cancel} did not stop voice ${id} early`);
        }
        await page.waitForFunction(ids => ids.every(id =>
          window.whistleTrace.some(e => e.op === 'ended' && e.id === id)),
        { timeout: 2000 }, pending.map(e => e.id));
        assert.equal(starts(await trace()).length, previous + chord.length);
      }
    }

    assert.deepEqual(errors, [], `Page errors in ${mode} mode`);
    console.log(`PASS: departure whistle (${mode})`);
  } finally {
    await page.close();
  }
}

(async () => {
  assert.ok(process.env.CHROME, 'Set CHROME to the Chrome executable path');
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME,
    headless: true,
  });
  try {
    for (const mode of ['native', 'reduced', 'absent', 'denied', 'delayed']) await verify(browser, mode);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
