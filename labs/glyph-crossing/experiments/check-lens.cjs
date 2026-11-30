const assert = require('node:assert/strict');

module.exports = async function checkLens(page, { mobile }) {
  const labels = {
    ArrowLeft: '選左鏡', ArrowRight: '選右鏡', ArrowUp: '選上鏡', ArrowDown: '選下鏡',
  };
  const input = async (...keys) => {
    for (const key of keys) {
      if (!mobile) await page.keyboard.press(key);
      else if (key === 'e') await page.tap('nav button:nth-last-child(2)');
      else if (key === 'r') await page.tap('nav button:last-child');
      else await page.tap(`nav button[aria-label="${labels[key]}"]`);
    }
  };
  const readout = () => page.$eval('#readout', node => node.textContent);
  const ray = () => page.$eval('#lens-ray polyline:last-of-type', node => node.getAttribute('points'));
  const lit = () => page.$$eval('#lens-mirrors .lit', mirrors => mirrors.length);
  const hidden = () => page.$eval('#onward', node => node.hidden);
  const errors = [];
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);

  const verifyReset = async () => {
    assert.match(await readout(), /丁鏡.*左高右低.*桌沿/);
    assert.equal(await ray(), '88,370 242,370 242,452');
    assert.equal(await lit(), 1);
    assert.equal(await hidden(), true);
  };
  const verifyWin = async () => {
    await page.waitForSelector('#onward', { visible: true });
    assert.match(await readout(), /第九關完成/);
    assert.equal(await ray(), '88,370 242,370 242,227 478,227 478,370 708,370 708,227 840,227');
    assert.equal(await lit(), 6);
    assert.equal(await page.$eval('#onward', node => node.getAttribute('href')), 'sail.html');
    assert.equal(await page.$eval('#readout', node => node === document.activeElement), true);
  };

  try {
    await verifyReset();
    await input('e');
    assert.match(await readout(), /直.*燈源/);
    assert.equal(await ray(), '88,370 242,370 88,370');
    await input('e');
    assert.match(await readout(), /左低右高.*擋板/);
    assert.equal(await ray(), '88,370 242,370 242,227 478,227 579,227');
    await input('e');
    assert.equal(await ray(), '88,370 242,370 344,370');
    assert.equal(await hidden(), true);
    await input('r');
    await verifyReset();

    // Reflect from the other side of the upper shutter before finding the receiver.
    await input('ArrowUp', 'ArrowRight', 'ArrowRight', 'e', 'e', 'e');
    assert.match(await readout(), /丙鏡.*左高右低/);
    await input('ArrowLeft', 'e', 'ArrowDown', 'ArrowLeft', 'e', 'e', 'ArrowRight', 'ArrowRight', 'e', 'e');
    assert.match(await readout(), /擋板/);
    assert.match(await ray(), /708,227 612,227$/);
    await input('ArrowUp', 'e', 'e');
    await verifyWin();
    if (!mobile) await input('e', 'ArrowDown');
    assert.equal(await hidden(), false);
    await input('r');
    await verifyReset();

    await input('e', 'e', 'ArrowUp', 'ArrowRight', 'e', 'ArrowDown', 'ArrowRight', 'e', 'e', 'ArrowUp', 'e');
    await verifyWin();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
    assert.deepEqual(errors, []);
  } finally {
    page.off('pageerror', onError);
  }
};
