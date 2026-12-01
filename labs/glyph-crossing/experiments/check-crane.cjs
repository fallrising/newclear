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
  const atBank = (x, y) => page.$eval('#crane-keeper', (keeper, x, y) => {
    const pose = new DOMMatrix(getComputedStyle(keeper).transform);
    return Math.abs(pose.m41 - x) < .1 && Math.abs(pose.m42 - y) < .1;
  }, x, y);
  const checkDeck = async count => {
    const result = await page.evaluate(() => {
      const approaches = document.querySelector('#crane-approaches');
      const tread = document.querySelector('#crane-tread');
      const panels = [...document.querySelectorAll('[data-section]')].filter(el => getComputedStyle(el).visibility === 'visible');
      const inverse = panels.map(el => el.parentNode.transform.baseVal.getItem(0).matrix.inverse());
      // Sample the keeper's actual straight path from the loading bank to the lamp.
      const supported = x => {
        const point = new DOMPoint(x, 327 - (x - 296) * 39 / 417);
        return approaches.isPointInFill(point) || inverse.some(matrix => tread.isPointInFill(point.matrixTransform(matrix)));
      };
      return { centres: [375,493,611].map(supported),
        continuous: Array.from({length:418}, (_, i) => supported(296 + i)).every(Boolean) };
    });
    assert.deepEqual(result.centres, [0,1,2].map(i => i < count));
    assert.equal(result.continuous, count === 3);
  };
  const onward = () => page.$eval('#onward', element => element.hidden);
  const first = async () => {
    assert.match(await readout(), /第 1／3 段.*配重 0／橋板 2/);
    assert.deepEqual(await assembled(), [false, false, false]);
    assert.equal(await onward(), true);
    assert.ok(await atBank(296, 327), 'keeper at the loading bank');
    await checkDeck(0);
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

  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const finish = async (pauseCrossing = false) => {
    await input('ArrowUp', 'ArrowUp', 'e', 'ArrowRight', 'ArrowDown', 'e');
    assert.deepEqual(await assembled(), [true, false, false]);
    await checkDeck(1);
    await input('ArrowUp', 'e', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'e');
    assert.deepEqual(await assembled(), [true, true, false]);
    await checkDeck(2);
    await input('ArrowDown', 'ArrowDown', 'e', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown');
    if (pauseCrossing) {
      // Hold the real CSS transition midway so slow test runners can reset during the crossing.
      await page.$eval('#crane-keeper', keeper => {
        keeper.addEventListener('transitionrun', () => {
          const motion = keeper.getAnimations().find(animation => animation.transitionProperty === 'transform');
          motion.pause();
          motion.currentTime = motion.effect.getTiming().duration / 2;
        }, {once:true});
      });
    }
    await input('e');
    await win();
    await checkDeck(3);
  };
  await finish(!reduced);
  if (reduced) assert.ok(await atBank(713, 288), 'reduced-motion arrival is immediate');
  if (!mobile) {
    await input('e', 'ArrowLeft', 'ArrowDown');
    await win();
  }
  if (!reduced) {
    await page.waitForFunction(() => {
      const keeper = document.querySelector('#crane-keeper');
      const x = new DOMMatrix(getComputedStyle(keeper).transform).m41;
      return x > 298 && x < 711 && keeper.getAnimations().some(animation => animation.playState === 'paused');
    });
  }
  await input('r');
  await first();
  assert.equal(await page.$eval('#crane-keeper', el => el.getAnimations({subtree:true}).length), 0);
  await finish();
  await page.waitForFunction(() => {
    const keeper = document.querySelector('#crane-keeper');
    return Math.abs(new DOMMatrix(getComputedStyle(keeper).transform).m41 - 713) < .1;
  });
  assert.ok(await atBank(713, 288), 'keeper on the eastern landing');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
};
