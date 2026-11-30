const assert = require('node:assert/strict');

module.exports = async function checkSail(page, { mobile }) {
  const selectorByKey = {
    ArrowLeft: 'nav button:nth-child(1)',
    ArrowUp: 'nav button:nth-child(2)',
    ArrowDown: 'nav button:nth-child(3)',
    ArrowRight: 'nav button:nth-child(4)',
    e: 'nav button:nth-child(5)',
    r: 'nav button:nth-child(6)'
  };
  const input = async (...keys) => {
    for (const key of keys) {
      if (!mobile) {
        await page.keyboard.press(key);
        continue;
      }
      const selector = selectorByKey[key];
      assert.ok(await page.$eval(selector, button => {
        const { width, height, left, right } = button.getBoundingClientRect();
        return !button.disabled && width >= 44 && height >= 44 && left >= 0 && right <= innerWidth;
      }), `Visible touch control for ${key}`);
      await page.tap(selector);
    }
  };
  const readout = () => page.$eval('#readout', element => element.textContent);
  const output = () => page.$eval('output', element => element.textContent);
  const pose = () => page.$eval('#sail-craft', element => element.getAttribute('transform'));
  const courseAtGate = () => page.$eval('#sail-course', course => {
    const end = course.getPointAtLength(course.getTotalLength());
    const gate = document.querySelector('#sail-gate').transform.baseVal.getItem(0).matrix;
    return Math.hypot(end.x - gate.e, end.y - gate.f) < 0.01;
  });
  const wind = () => page.$eval('#sail-wind', element => element.getAttribute('transform'));
  const visible = selector => page.$eval(selector, element => getComputedStyle(element).visibility === 'visible');
  const first = async () => {
    assert.match(await readout(), /第 1／3 航道 · 0／1 段 · 右門.*穩風從左前來.*船頭正前.*全帆/);
    assert.equal(await visible('#sail-full'), true);
    assert.equal(await visible('#sail-reefed'), false);
    assert.equal(await visible('#sail-luff'), false);
    assert.equal(await page.$eval('#onward', element => element.hidden), true);
  };
  const second = async () => {
    assert.match(await readout(), /第 2／3 航道 · 0／2 段 · 左門.*強風從右前來/);
  };
  const third = async () => {
    assert.match(await readout(), /第 3／3 航道 · 0／2 段 · 左門.*弱風從正前來/);
  };
  const win = async () => {
    assert.match(await readout(), /第八關完成/);
    assert.equal(await visible('#sail-arrival'), true);
    assert.equal(await visible('#sail-gate'), false);
    assert.deepEqual(await page.$$eval('#sail-telltales path', ribbons =>
      ribbons.map(ribbon => getComputedStyle(ribbon).visibility)), ['hidden', 'hidden', 'hidden']);
    assert.equal(await page.$eval('#onward', element => element.hidden), false);
    assert.equal(await page.$eval('#onward', element => element.getAttribute('href')), 'crane.html');
  };

  await first();
  const firstPose = await pose();
  const firstWind = await wind();
  await input('ArrowLeft');
  assert.equal(await visible('#sail-luff'), true);
  const facingWind = await pose();
  await input('e');
  assert.match(await output(), /正迎風.*船不走/);
  assert.equal(await pose(), facingWind);
  await input('ArrowRight', 'e');
  assert.match(await output(), /沒穿過浮標門.*退回本航道/);
  await first();
  await input('ArrowRight');
  assert.equal(await courseAtGate(), true);
  await input('ArrowDown', 'e');
  assert.equal(await visible('#sail-reefed'), true);
  assert.match(await output(), /縮帆的推力不夠/);
  await input('ArrowUp', 'e');
  await second();
  assert.notEqual(await wind(), firstWind);
  await input('e');
  assert.match(await output(), /正迎風/);
  await input('ArrowLeft', 'ArrowLeft', 'e');
  assert.match(await output(), /強風.*先按 ↓ 縮帆/);
  await input('ArrowDown', 'e');
  assert.match(await readout(), /第 2／3 航道 · 1／2 段/);
  assert.equal(await visible('#sail-reefed'), true);
  await input('ArrowRight', 'e');
  assert.match(await output(), /沒穿過浮標門/);
  await second();
  await input('ArrowLeft', 'e', 'e');
  await third();
  await input('ArrowUp', 'e');
  assert.match(await output(), /離開航道.*從這裡續航/);
  await input('ArrowRight', 'e');
  assert.match(await output(), /正迎風.*船不走/);
  await input('ArrowRight', 'e');
  assert.match(await readout(), /第 3／3 航道 · 1／2 段/);
  await input('r');
  await first();
  assert.equal(await pose(), firstPose);
  assert.equal(await wind(), firstWind);

  const finish = async () => {
    await input('ArrowRight', 'e');
    await second();
    await input('ArrowDown', 'ArrowLeft', 'ArrowLeft', 'e');
    assert.equal(await courseAtGate(), true);
    await input('e');
    await third();
    await input('ArrowUp', 'ArrowRight', 'ArrowRight', 'e');
    assert.match(await readout(), /第 3／3 航道 · 1／2 段/);
    await input('ArrowLeft', 'ArrowLeft');
    assert.equal(await courseAtGate(), true);
    await input('e');
    await win();
  };
  await finish();
  if (!mobile) {
    await input('e', 'ArrowRight', 'ArrowDown');
    await win();
  }
  await input('r');
  await first();
  await finish();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
};
