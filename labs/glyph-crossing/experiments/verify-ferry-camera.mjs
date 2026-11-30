import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const entry = new URL(process.env.FERRY_CAMERA_ENTRY || '../index.html', import.meta.url);
entry.search = new URLSearchParams({seed:'7', t:'12', hud:'0', dpr:'1'});
const capture = process.env.FERRY_CAMERA_CAPTURE;
const portrait = {width:390, height:844};
const browser = await chromium.launch({
  executablePath:process.env.CHROME,
  channel:process.env.CHROME ? undefined : 'chrome',
  args:['--enable-unsafe-swiftshader']
});
try {
  const page = await browser.newPage({viewport:portrait, deviceScaleFactor:1, reducedMotion:'no-preference'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(entry.href);
  const canvas = page.locator('canvas');
  const output = page.locator('output');
  const fallback = page.locator('#fallback');
  const frames = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const photograph = async name => {
    await frames();
    const image = await canvas.screenshot();
    if (capture) {
      await mkdir(capture, {recursive:true});
      await writeFile(join(capture, name + '.png'), image);
    }
    return image;
  };
  await output.waitFor({state:'attached'});
  assert.match(await output.textContent(), /1,3/);
  assert.equal(await fallback.isVisible(), false);
  assert.equal(await page.locator('footer').isVisible(), false);
  // Compare the unchanged pine canopy over the west shed, away from moving figures.
  const pineCanopy = () => page.screenshot({clip:{x:52, y:291, width:70, height:53}});
  const opening = await photograph('opening');
  const shoreLandmark = await pineCanopy();
  for (const key of ['ArrowRight','ArrowUp','e','ArrowRight','ArrowDown','ArrowDown','e','ArrowUp']) {
    await page.keyboard.press(key);
  }
  assert.match(await output.textContent(), /按 →.*4,3.*中斷/);
  // From the trapped boat two 690 ms strokes may still be playing.
  await page.waitForTimeout(1700);
  const midriver = await photograph('midriver');
  assert(!(await pineCanopy()).equals(shoreLandmark), 'the waterline camera must reframe the shore');
  await page.setViewportSize({width:844, height:390});
  await frames();
  await page.setViewportSize(portrait);
  assert((await photograph('resized')).equals(midriver), 'resize must preserve the settled waterline frame');

  const loss = await canvas.evaluateHandle(element => element.getContext('webgl2').getExtension('WEBGL_lose_context'));
  await loss.evaluate(extension => extension.loseContext());
  await fallback.waitFor({state:'visible'});
  await loss.evaluate(extension => extension.restoreContext());
  await fallback.waitFor({state:'hidden'});
  await loss.dispose();
  assert.match(await output.textContent(), /按 →.*4,3.*中斷/);
  assert((await photograph('restored')).equals(midriver), 'context restoration must preserve waterline framing and pose');

  await page.keyboard.press('ArrowRight');
  assert.match(await output.textContent(), /東岸.*5,2.*中斷/);
  await page.waitForTimeout(900);
  const landed = await photograph('landed');
  assert((await pineCanopy()).equals(shoreLandmark), 'landing must recover the opening camera framing');
  assert(!landed.equals(opening), 'the changed scene must remain visible after landing');
  await page.keyboard.press('r');
  assert.match(await output.textContent(), /1,3.*木材 0/);
  assert((await photograph('reset')).equals(opening), 'reset must restore the opening framing and pose');
  assert.deepEqual(errors, []);
  console.log('PASS', browser.version(), '390×844, normal motion, midriver resize/restore, landing, reset');
} finally {
  await browser.close();
}
