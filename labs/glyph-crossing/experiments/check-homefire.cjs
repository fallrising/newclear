const assert = require('node:assert/strict');

module.exports = async function checkHomefire(page, { mobile }) {
  const labels = {
    ArrowLeft: '選左一泊位', ArrowRight: '選右一泊位', ArrowUp: '選上一艘船', ArrowDown: '選下一艘船',
  };
  const input = async (...keys) => {
    for (const key of keys) {
      if (!mobile) await page.keyboard.press(key);
      else if (key === 'e') await page.tap('nav button:nth-last-child(2)');
      else if (key === 'r') await page.tap('nav button:last-child');
      else await page.tap(`nav button[aria-label="${labels[key]}"]`);
    }
  };
  const errors = [];
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);
  const readout = () => page.$eval('#readout', node => node.textContent);
  const message = () => page.$eval('output', node => node.textContent);
  const visibility = selector => page.$eval(selector, node => !node.hidden);
  const occupied = () => page.$$eval('#homefire-berths .berth', nodes => nodes.map(node => node.classList.contains('occupied')));
  const result = () => page.$eval('#homefire-preview', node => node.getAttribute('data-result'));
  const awaitCount = count => page.waitForFunction(
    fragment => document.querySelector('#readout').textContent.includes(fragment), {}, `${count}／3 艘`,
  );
  const checkReset = async () => {
    assert.match(await readout(), /0／3 艘靠岸.*燈匠舟 → 中岸（空位）/);
    assert.equal(await visibility('#onward'), false);
    assert.equal(await visibility('#homefire-epilogue'), false);
    assert.deepEqual(await occupied(), [false, false, false]);
    assert.equal(await result(), null);
  };
  const checkWin = async () => {
    await page.waitForSelector('#onward', { visible: true });
    assert.match(await readout(), /第十關完成.*3／3 艘平安靠岸/);
    assert.match(await page.$eval('#homefire-epilogue', node => node.textContent), /鋪好的橋.*霧鐘.*霧散了，燈還亮著/);
    assert.deepEqual(await occupied(), [true, true, true]);
    assert.equal(await page.$eval('#onward', node => node.getAttribute('href')), 'index.html');
    assert.equal(await page.$eval('#homefire-ending', node => node === document.activeElement), true);
  };

  try {
    await checkReset();
    await input('e');
    const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!reduced) {
      assert.equal(await result(), 'sending');
      await input('ArrowDown', 'e');
      assert.match(await readout(), /燈匠舟 → 中岸/);
    } else await awaitCount(1);
    await input('r');
    if (!reduced) await new Promise(resolve => setTimeout(resolve, 750));
    await checkReset();

    await input('ArrowDown', 'e');
    assert.match(await message(), /先接燈匠舟/);
    assert.equal(await result(), 'unsafe');
    await input('ArrowUp', 'e');
    await awaitCount(1);
    assert.deepEqual(await occupied(), [false, true, false]);
    await input('ArrowDown', 'e');
    assert.match(await message(), /中岸已有燈匠舟/);
    await input('ArrowLeft', 'e');
    assert.match(await message(), /左岸太淺/);
    await input('ArrowDown', 'e');
    assert.match(await message(), /裂帆的號燈船退回/);
    assert.deepEqual(await occupied(), [false, true, false]);
    assert.equal(await visibility('#onward'), false);

    await input('ArrowUp', 'ArrowUp', 'e');
    await page.waitForFunction(() => document.querySelector('output').textContent.includes('中岸空了出來'));
    assert.deepEqual(await occupied(), [true, false, false]);
    await input('ArrowDown', 'ArrowRight', 'ArrowRight', 'e');
    await awaitCount(2);
    assert.deepEqual(await occupied(), [true, false, true]);
    await input('ArrowDown', 'ArrowLeft', 'e');
    await checkWin();
    if (!mobile) await input('e', 'ArrowUp');
    assert.equal(await visibility('#homefire-epilogue'), true);
    await input('r');
    await checkReset();

    await input('ArrowLeft', 'e');
    await awaitCount(1);
    await input('ArrowDown', 'ArrowDown', 'ArrowRight', 'e');
    await awaitCount(2);
    await input('ArrowUp', 'ArrowUp', 'e');
    assert.match(await message(), /中岸已有號燈船.*它要留在避風處/);
    await input('ArrowDown', 'ArrowLeft', 'e');
    assert.match(await message(), /左岸太淺/);
    await input('ArrowRight', 'ArrowRight');
    if (mobile) {
      await input('e');
      await checkWin();
    } else {
      const chapter = page.url();
      await page.focus('nav button:nth-last-child(2)');
      await page.keyboard.down('Enter');
      try {
        await checkWin();
        await page.keyboard.down('Enter');
        assert.equal(page.url(), chapter);
        assert.equal(await visibility('#homefire-epilogue'), true);
      } finally {
        await page.keyboard.up('Enter');
      }
    }
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#homefire-dawn')).opacity === '1');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
    assert.deepEqual(errors, []);
  } finally {
    page.off('pageerror', onError);
  }
};
