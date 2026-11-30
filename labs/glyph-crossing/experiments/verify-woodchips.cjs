'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { mkdir, writeFile } = require('node:fs/promises');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const puppeteer = createRequire(path.resolve(__dirname, '../../glyph-optics/package.json'))('puppeteer-core');

async function main() {
  const [baseline, candidate, out, ...extra] = process.argv.slice(2);
  assert(baseline && candidate && [baseline, candidate].every(file => path.isAbsolute(file) && path.basename(file) === 'index.html') && out && !extra.length,
    'Usage: node experiments/verify-woodchips.cjs /baseline/index.html /candidate/index.html OUTPUT_DIR');
  assert(process.env.CHROME, 'Set CHROME');
  await mkdir(out, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    const errors = [], shots = {};
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const status = async re => {
      const h = await page.waitForFunction((source) =>
        new RegExp(source).test(document.querySelector('output')?.textContent ?? ''),
      { timeout: 5000 }, re.source);
      await h.dispose();
    };
    const keys = async (...seq) => {
      for (const key of seq) await page.keyboard.press(key);
    };
    const r = 'ArrowRight', opening = /1,3.*木材\s*0.*中斷/;
    for (const [label, file] of Object.entries({ baseline, candidate })) {
      const url = pathToFileURL(file);
      url.search = '?seed=7&t=12&hud=0&dpr=1';
      await page.goto(url.href, { waitUntil: 'load' });
      const stages = shots[label] = {};
      const capture = async stage => {
        await page.evaluate(() => new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))));
        stages[stage] = await page.screenshot({
          encoding: 'base64', type: 'png'
        });
      };
      await status(opening);
      await capture('opening');
      await keys(r, 'ArrowUp');
      await status(/2,2.*木材\s*0/);
      await capture('pre');
      await keys('e');
      await status(/木材\s*1(?!\d)/);
      await keys('ArrowDown');
      await status(/2,3.*木材\s*1(?!\d)/);
      await capture('cut');
      await keys(r, 'e');
      await status(/3,3.*已修/);
      await keys(r, r, r, r);
      await status(/第一關完成.*7,3/);
      await new Promise(resolve => setTimeout(resolve, 900));
      await capture('win');
      await keys('r');
      await status(opening);
      await capture('reset');
    }

    const { stats, comparison } = await page.evaluate(async ({ baseline, candidate }) => {
      const W = 1280, H = 720;
      const ctx = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
      const load = async data => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        if (image.width !== W || image.height !== H) throw Error('Unexpected screenshot size');
        return image;
      };
      const pixels = image => {
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(image, 0, 0);
        return ctx.getImageData(0, 0, W, H).data;
      };
      const diff = (a, b) => {
        let count = 0, left = W, top = H, right = -1, bottom = -1;
        for (let i = 0; i < a.length; i += 4) {
          if (a[i] === b[i] && a[i+1] === b[i+1] && a[i+2] === b[i+2]) continue;
          const x = (i / 4) % W, y = Math.floor(i / (4 * W));
          count++;
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
        return { count, bounds: count ? { left, top, right, bottom } : null };
      };
      const stats = {};
      let starts, cuts;
      for (const stage of Object.keys(baseline)) {
        const images = await Promise.all([baseline[stage], candidate[stage]].map(load));
        const [a, b] = images.map(pixels);
        stats[stage] = diff(a, b);
        if (stage === 'opening') starts = [a, b];
        if (stage === 'cut') cuts = images;
        if (stage === 'reset') {
          stats.baselineReset = diff(starts[0], a);
          stats.candidateReset = diff(starts[1], b);
        }
      }
      const bounds = stats.cut.bounds;
      if (!bounds) return { stats };
      const x = Math.max(0, Math.min(W - 160, Math.round((bounds.left + bounds.right - 159) / 2)));
      const y = Math.max(0, Math.min(H - 90, Math.round((bounds.top + bounds.bottom - 89) / 2)));
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 540;
      const c = canvas.getContext('2d');
      cuts.forEach((image, i) => {
        c.imageSmoothingEnabled = true;
        c.drawImage(image, i * 480, 0, 480, 270);
        c.imageSmoothingEnabled = false;
        c.drawImage(image, x, y, 160, 90, i * 480, 270, 480, 270);
      });
      return { stats, comparison: canvas.toDataURL().split(',')[1] };
    }, shots);

    await writeFile(path.join(out, 'diff.json'), JSON.stringify(stats, null, 2) + '\n');
    assert.deepEqual(errors, [], 'Browser errors');
    for (const stage of ['opening', 'pre', 'reset', 'baselineReset', 'candidateReset'])
      assert.equal(stats[stage].count, 0, `${stage}: unexpected RGB change`);
    const boxes = ['cut', 'win'].map(stage => {
      assert(stats[stage].count > 0, `${stage}: no RGB change`);
      return stats[stage].bounds;
    });
    const [a, b] = boxes;
    assert(Math.max(a.right, b.right) < 640 && Math.max(a.bottom, b.bottom) < 360 &&
      Math.max(a.right, b.right) - Math.min(a.left, b.left) + 1 < 90 &&
      Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top) + 1 < 90,
    'Cut and win changes must share one small northwest footprint');
    await writeFile(path.join(out, 'cut.png'), Buffer.from(shots.candidate.cut, 'base64'));
    await writeFile(path.join(out, 'comparison.png'), Buffer.from(comparison, 'base64'));
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
