import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  channel: process.env.CHROME ? undefined : 'chrome',
});
try {
  const page = await browser.newPage({viewport: {width: 412, height: 750}});
  await page.goto(new URL('../ballast.html', import.meta.url).href);
  const keys = async (...sequence) => {
    for (const key of sequence) await page.keyboard.press(key);
  };
  const L = 'ArrowLeft', R = 'ArrowRight', E = 'e';
  const load = () => keys(E,L,L,E,R,R,E,L,E,R,E,L);
  // Measure everything relative to the SVG viewBox, including the dock-side pin.
  const measure = await page.evaluateHandle(() => () => {
    const svg = document.querySelector('svg.stage');
    const local = id => svg.getScreenCTM().inverse().multiply(document.getElementById(id).getScreenCTM());
    const board = local('gangplank');
    const tip = new DOMPoint(646,288).matrixTransform(board);
    const pin = new DOMPoint(735,273).matrixTransform(board);
    const wake = getComputedStyle(document.getElementById('wake'));
    return {
      height: 288-tip.y,
      drift: Math.hypot(pin.x-735,pin.y-273),
      ship: local('voyage').e,
      wake: wake.visibility==='visible' && Number(wake.opacity)>0,
    };
  });
  const pose = () => page.evaluate(read=>read(), measure);
  const berthed = async () => {
    const {height, drift, ship, wake} = await pose();
    assert.equal(wake,false);
    assert(Math.abs(height)<0.1 && drift<0.1 && Math.abs(ship)<0.1);
    assert.equal(await page.locator('#dock-cargo use').count(),3);
  };

  await berthed();
  await load();
  // Sample from before the final drop, so the first frames include the lift.
  const frames = await page.evaluateHandle(() => []);
  await page.evaluate(([samples, read]) => {
    const frame = () => {
      samples.push(read());
      if (samples.at(-1).ship > -114.9) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, [frames, measure]);
  await keys(E);
  await page.waitForFunction(read => read().ship < -114.9, measure);
  const samples = await frames.jsonValue();
  const end = await pose();
  assert(end.height>75 && Math.abs(end.ship+115)<0.1);
  assert(samples.every(frame => frame.drift<0.1), 'dock hinge moved');
  assert(samples.some(frame => frame.height>5 && frame.height<end.height-2 && Math.abs(frame.ship)<0.1));
  assert(samples.every(frame => frame.ship>=-0.1 || frame.height>=end.height-0.1), 'ship moved before gangplank cleared');
  assert(samples.every(frame => !frame.wake || frame.height>=end.height-0.1), 'wake appeared during the lift');
  assert(end.wake);
  if(process.env.CASTOFF_SHOT)await page.screenshot({path:process.env.CASTOFF_SHOT});
  console.log('Raised tip and hinge drift (SVG units):',end.height,Math.max(...samples.map(s=>s.drift)));

  await keys('r');
  await berthed();
  for(const stage of ['lift','departure']){
    await load();
    await keys(E);
    await page.waitForFunction(([read,stage]) => {
      const {height,ship}=read();
      return stage==='lift' ? height>1 && Math.abs(ship)<0.1 : ship < -1 && ship > -114;
    }, [measure,stage]);
    await keys('r');
    await berthed();
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await load();
  await keys(E);
  const reduced = await pose();
  assert(reduced.wake);
  assert(Math.abs(reduced.ship-end.ship)<0.1 && Math.abs(reduced.height-end.height)<0.1);
  await keys('r');
  await berthed();
  for(let i=0;i<3;i++){
    await keys(E,L,E);
    if(i<2)await keys(R);
  }
  assert.match(await page.locator('output').innerText(),/滑回碼頭/);
  assert(Math.abs((await pose()).height)<0.1);
  console.log('PASS',browser.version(),'lift, departure, resets, reduced motion and overload');
} finally { await browser.close(); }
