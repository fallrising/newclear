const assert = require('node:assert/strict');

module.exports = async function checkLock(page, {mobile}) {
  const keys = {
    left: 'ArrowLeft', up: 'ArrowUp', down: 'ArrowDown', right: 'ArrowRight', action: 'e', reset: 'r'
  };
  const buttons = {
    left: 'nav button[aria-label="走向左側"]',
    up: 'nav button[aria-label="升高水位"]',
    down: 'nav button[aria-label="降低水位"]',
    right: 'nav button[aria-label="走向右側"]',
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
  const fields = async (position, level) => {
    assert.match(await read('#lock-phase'), position);
    assert.equal(await read('#lock-levels'), `水位｜港口 1 · 閘室 ${level} · 內河 3`);
  };
  const attribute = (selector, name) => page.$eval(selector, (el, attr) => el.getAttribute(attr), name);
  const leaves = async (entry, exit) => {
    assert.equal(await attribute('#entry-leaf', 'transform'), `translate(0 ${entry ? -148 : 0})`);
    assert.equal(await attribute('#exit-leaf', 'transform'), `translate(0 ${exit ? -148 : 0})`);
  };
  const onwardHidden = () => page.$eval('#onward', el => el.hidden);
  const reset = async () => {
    await press('reset');
    await fields(/第 1／2 道閘 · 入口閘/, 2);
    await leaves(false, false);
    assert.equal(await attribute('#lock-launch', 'transform'), 'translate(190 365)');
    assert.equal(await onwardHidden(), true);
  };
  const enter = async () => {
    await press('right', 'down');
    await fields(/第 1／2 道閘 · 水輪/, 1);
    assert.equal(await attribute('#lock-chamber-water', 'transform'), await attribute('#lock-outer-water', 'transform'));
    await press('left', 'action');
    await fields(/第 2／2 道閘 · 入口閘（入口已開）/, 1);
    await leaves(true, false);
    assert.equal(await attribute('#lock-launch', 'transform'), 'translate(480 365)');
  };
  const finish = async () => {
    await press('action', 'right', 'up', 'up');
    await fields(/第 2／2 道閘 · 水輪/, 3);
    await leaves(false, false);
    assert.equal(await attribute('#lock-chamber-water', 'transform'), await attribute('#lock-inner-water', 'transform'));
    await press('right', 'action');
    await fields(/第五關完成/, 3);
    await leaves(false, true);
    assert.equal(await attribute('#lock-arrival', 'visibility'), 'visible');
    assert.equal(await attribute('#lock-launch', 'transform'), 'translate(761 313)');
    assert.equal(await onwardHidden(), false);
  };

  await fields(/第 1／2 道閘 · 入口閘/, 2);
  assert.equal(await onwardHidden(), true);
  await press('action');
  await message(/入口兩側水位不齊/);
  await press('right', 'right', 'action');
  await message(/渡船還在港口/);
  await leaves(false, false);
  await reset();
  await enter();
  await reset();

  await enter();
  await press('right', 'up');
  await message(/入口閘還開著，水輪轉不動/);
  await fields(/第 2／2 道閘 · 水輪/, 1);
  await press('right', 'action');
  await message(/先關入口閘，再開出口閘/);
  await leaves(true, false);
  await press('left', 'left', 'action', 'right', 'right', 'action');
  await message(/出口兩側水位不齊/);
  await leaves(false, false);
  await press('left', 'up', 'up', 'right', 'action');
  assert.equal(await onwardHidden(), false);
  await reset();

  await enter();
  await finish();
};
