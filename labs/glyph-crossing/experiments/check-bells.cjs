const assert = require('node:assert/strict');

module.exports = async function checkBells(page, {mobile}) {
  const keys = { left: 'ArrowLeft', right: 'ArrowRight', erase: 'ArrowDown', action: 'e', reset: 'r' };
  const buttons = {
    left: 'nav button[aria-label="走向左側"]',
    right: 'nav button[aria-label="走向右側"]',
    erase: 'nav button[aria-label="擦去最後一記"]',
    action: 'nav button:nth-last-child(2)',
    reset: 'nav button:last-child'
  };
  const press = async (...inputs) => {
    for (const input of inputs) {
      if (mobile) {
        const button = buttons[input];
        await page.waitForSelector(button, { visible: true });
        assert.equal(await page.$eval(button, el => el.disabled), false);
        await page.tap(button);
      } else {
        await page.keyboard.press(keys[input]);
      }
    }
  };
  const read = selector => page.$eval(selector, el => el.textContent.trim());
  const message = async pattern => assert.match(await read('output'), pattern);
  const fields = async (position, target, notes) => {
    assert.match(await read('#bell-phase'), position);
    assert.equal(await read('#bell-target'), target);
    assert.equal(await read('#bell-notes'), notes);
  };
  const glyphs = selector => page.$$eval(`${selector} use[visibility="visible"]`, nodes =>
    nodes.map(node => node.getAttribute('href').replace('#bell-glyph-', ''))
  );
  const sentCount = () => page.$$eval('#bell-sent use[color="#F9D48E"]', nodes => nodes.length);
  const onwardHidden = () => page.$eval('#onward', el => el.hidden);
  const checkFirst = async () => {
    await fields(/第 1／3 段 · 圓鐘/, '求援燈｜三角、圓', '已敲｜—');
    assert.deepEqual(await glyphs('#bell-call'), ['triangle', 'round']);
    assert.equal(await sentCount(), 0);
    assert.equal(await onwardHidden(), true);
  };
  const solveFirst = async () => {
    await press('right', 'right', 'action', 'left', 'left', 'action', 'right', 'right', 'right', 'action');
    await fields(/第 2／3 段 · 轉報臺/, '求援燈｜方、方、三角', '已敲｜—');
    assert.equal(await sentCount(), 1);
  };
  const solveRemaining = async () => {
    await press('left', 'left', 'action', 'action', 'right', 'action', 'right', 'action');
    await fields(/第 3／3 段 · 轉報臺/, '求援燈｜圓、三角、方、圓', '已敲｜—');
    assert.deepEqual(await glyphs('#bell-call'), ['round', 'triangle', 'square', 'round']);
    assert.equal(await sentCount(), 2);
    await press('left', 'left', 'left', 'action', 'right', 'right', 'action', 'left', 'action',
      'left', 'action', 'right', 'right', 'right', 'action');
    await fields(/第六關完成/, '三段求援皆已轉報', '');
    assert.equal(await sentCount(), 3);
    assert.equal(await onwardHidden(), false);
    assert.equal(await page.$eval('#bell-rescue', el => el.getAttribute('visibility')), 'visible');
  };

  await checkFirst();
  await press('right', 'right', 'right', 'action');
  await message(/還差 2 記/);
  await press('left', 'left', 'action', 'right', 'right', 'action');
  await message(/第 1 記對不上/);
  assert.deepEqual(await glyphs('#bell-call'), ['triangle', 'round']);
  assert.deepEqual(await glyphs('#bell-log'), ['square', 'empty']);
  await press('erase');
  await message(/轉報臺已空/);
  assert.deepEqual(await glyphs('#bell-log'), ['empty', 'empty']);

  await press('left', 'action', 'left', 'action', 'action');
  await message(/記滿了/);
  await press('right', 'right', 'action');
  await message(/第 2 記對不上/);
  assert.deepEqual(await glyphs('#bell-call'), ['triangle', 'round']);
  assert.deepEqual(await glyphs('#bell-log'), ['triangle', 'square']);
  assert.equal(await sentCount(), 0);

  if (mobile) {
    await press('erase');
  } else {
    await page.keyboard.down('ArrowDown');
    await page.keyboard.down('ArrowDown');
    await page.keyboard.down('ArrowDown');
    await page.keyboard.up('ArrowDown');
  }
  await message(/轉報臺還有 1 記/);
  assert.deepEqual(await glyphs('#bell-log'), ['triangle', 'empty']);
  await press('left', 'left', 'left', 'action', 'right', 'right', 'right', 'action');
  await fields(/第 2／3 段 · 轉報臺/, '求援燈｜方、方、三角', '已敲｜—');
  await press('left', 'left', 'action', 'reset');
  await checkFirst();

  await solveFirst();
  await solveRemaining();
  await press('reset');
  await checkFirst();
  await solveFirst();
  await solveRemaining();
};
