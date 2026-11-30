const assert = require('node:assert/strict');

module.exports = async function checkCrane(page, { mobile }) {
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
  const pose = () => page.$eval('#crane-load', element => element.getAttribute('transform'));
  const assembled = () => page.$$eval('[data-section]', elements =>
    elements.map(element => getComputedStyle(element).visibility === 'visible'));
  const onward = () => page.$eval('#onward', element => element.hidden);
  const first = async () => {
    assert.match(await readout(), /第 1／3 段.*配重 0／橋板 2/);
    assert.deepEqual(await assembled(), [false, false, false]);
    assert.equal(await onward(), true);
  };
  const win = async () => {
    assert.match(await readout(), /第七關完成/);
    assert.deepEqual(await assembled(), [true, true, true]);
    assert.equal(await onward(), false);
    assert.equal(await page.$eval('#onward', element => element.getAttribute('href')), 'bells.html');
    assert.equal(await page.$eval('#crane-arrival', element => getComputedStyle(element).visibility), 'visible');
  };

  await first();
  const start = await pose();
  await input('e');
  assert.match(await output(), /配重太輕.*吊臂卡住/);
  assert.equal(await pose(), start);
  await input('ArrowUp', 'ArrowUp', 'ArrowUp', 'e');
  assert.match(await output(), /配重太重.*吊臂卡住/);
  assert.equal(await pose(), start);
  await input('ArrowDown', 'e');
  assert.match(await readout(), /裝載臺 · 吊高/);
  assert.notEqual(await pose(), start);
  await input('ArrowRight', 'ArrowRight', 'ArrowDown', 'e');
  assert.match(await output(), /扣件對不上/);
  assert.deepEqual(await assembled(), [false, false, false]);
  await input('ArrowLeft', 'ArrowUp', 'e');
  assert.match(await output(), /先降至橋面/);
  await input('ArrowDown', 'e');
  assert.match(await readout(), /第 2／3 段.*配重 2／橋板 3/);
  assert.deepEqual(await assembled(), [true, false, false]);
  await input('ArrowUp', 'e', 'ArrowDown', 'ArrowRight');
  assert.match(await output(), /碰到已接好的橋面/);
  assert.match(await readout(), /裝載臺 · 橋面高度/);
  await input('ArrowUp', 'ArrowRight', 'ArrowDown');
  assert.match(await output(), /下方已有橋板/);
  assert.match(await readout(), /左槽上方 · 吊高/);
  await input('r');
  await first();
  assert.equal(await pose(), start);

  const finish = async () => {
    await input('ArrowUp', 'ArrowUp', 'e', 'ArrowRight', 'ArrowDown', 'e');
    assert.deepEqual(await assembled(), [true, false, false]);
    await input('ArrowUp', 'e', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'e');
    assert.deepEqual(await assembled(), [true, true, false]);
    await input('ArrowDown', 'ArrowDown', 'e', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'e');
    await win();
  };
  await finish();
  if (!mobile) {
    await input('e', 'ArrowLeft', 'ArrowDown');
    await win();
  }
  await input('r');
  await first();
  await finish();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
};
