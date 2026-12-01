const assert = require('node:assert/strict');

async function checkEngravings(page, mobile) {
  const tiles = await page.$$eval('#lens-mirrors > g', groups => groups.map(group => {
    const rect = element => {
      const {left, top, right, bottom, width, height} = element.getBoundingClientRect();
      return {left, top, right, bottom, width, height};
    };
    const center = new DOMPoint(0, 0).matrixTransform(group.getScreenCTM());
    return {
      x: center.x, y: center.y,
      name: rect(group.querySelector('.mirror-name')),
      plaque: rect(group.querySelector('.mirror-plaque')),
      target: rect(group.querySelector('button')),
    };
  }));
  assert.equal(tiles.length, 6);
  const clearance = await page.$eval('#lens-ray', ray => {
    const widestStroke = Math.max(...[...ray.querySelectorAll('polyline')].map(line => parseFloat(getComputedStyle(line).strokeWidth)));
    const plaqueStroke = parseFloat(getComputedStyle(document.querySelector('.mirror-plaque')).strokeWidth);
    return (widestStroke + plaqueStroke) * ray.getScreenCTM().a / 2;
  });
  for (const [i, {name, plaque, target}] of tiles.entries()) {
    for (const {x, y} of tiles) {
      assert.ok(name.right < x - 1 || name.left > x + 1, 'engraving touches a vertical ray');
      assert.ok(name.bottom < y - 1 || name.top > y + 1, 'engraving touches a horizontal ray');
      assert.ok(plaque.right + clearance < x || plaque.left - clearance > x, 'plaque touches vertical beam halo');
      assert.ok(plaque.bottom + clearance < y || plaque.top - clearance > y, 'plaque touches horizontal beam halo');
    }
    assert.ok(name.left >= target.left && name.right <= target.right &&
      name.top >= target.top && name.bottom <= target.bottom, 'engraving outside its mirror target');
    if (mobile) assert.ok(target.width >= 44 && target.height >= 44, 'small touch target');
    for (const other of tiles.slice(i + 1).map(tile => tile.target)) {
      assert.ok(target.right <= other.left || other.right <= target.left ||
        target.bottom <= other.top || other.bottom <= target.top, 'overlapping mirror targets');
    }
  }
}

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
    await checkEngravings(page, mobile);
    const mirrors = await page.$$('#lens-mirrors button');
    const originalRay = await ray();
    for (const [i, target] of mirrors.entries()) {
      const name = '甲乙丙丁戊己'[i] + '鏡';
      assert.ok(await page.$(`::-p-aria([name="${name}"][role="button"])`), 'mirror missing from accessibility tree');
      if (mobile) await target.tap();
      else await target.click();
      assert.equal(await target.evaluate(node => node.getAttribute('aria-pressed')), 'true');
      assert.ok((await readout()).startsWith(name));
      assert.equal(await ray(), originalRay);
    }
    const last = mirrors[5];
    const previous = await readout();
    if (mobile) await last.tap();
    else {
      await mirrors[1].focus();
      await page.keyboard.press('Space');
      assert.match(await readout(), /^乙鏡/);
      await mirrors[2].focus();
      await page.keyboard.press('Enter');
      assert.match(await readout(), /^丙鏡/);
      await page.keyboard.press('ArrowDown');
      assert.equal(await last.evaluate(node => node === document.activeElement), true);
    }
    assert.equal(await readout(), previous);
    await input('e');
    assert.match(await readout(), /己鏡.*直/);
    await input('r');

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
    assert.ok(await page.$$eval('#lens-mirrors button', nodes => nodes.every(node => node.disabled)));
    const winningPath = await ray();
    if (mobile) await mirrors[0].tap();
    else {
      await mirrors[0].click();
      await input('e', 'ArrowDown');
    }
    assert.equal(await ray(), winningPath);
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
