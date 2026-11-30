'use strict';

const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function main() {
  const [baseline, candidate, out, ...extra] = process.argv.slice(2);
  assert(baseline && candidate && out && !extra.length &&
    [baseline, candidate].every(p => path.isAbsolute(p) && path.basename(p) === 'index.html'),
    'Usage: node trial.cjs /baseline/index.html /candidate/index.html OUTPUT_DIR');
  assert(process.env.PUPPETEER_PATH && process.env.CHROME,
    'Set PUPPETEER_PATH and CHROME');
  const puppeteer = require(process.env.PUPPETEER_PATH);
  await mkdir(out, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage();
    const width = 1280, height = 720;
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    const errors = [], shots = {};
    let run;
    page.on('pageerror', e => errors.push(`${run}: ${e.message}`));
    page.on('console', m => {
      if (m.type() === 'error') errors.push(`${run}: ${m.text()}`);
    });

    const status = async re => {
      const handle = await page.waitForFunction((source, flags) =>
        new RegExp(source, flags).test(document.querySelector('output')?.textContent ?? ''),
      { timeout: 5000 }, re.source, re.flags);
      await handle.dispose();
    };
    const keys = async (...seq) => {
      for (const key of seq) await page.keyboard.press(key);
    };
    const right = 'ArrowRight';

    for (const [label, file] of [['before', baseline], ['after', candidate]]) {
      run = label;
      const url = pathToFileURL(file);
      url.search = 'seed=7&t=12&dpr=1&hud=0';
      await page.goto(url.href, { waitUntil: 'load' });
      shots[label] = {};
      const capture = async stage => {
        await page.evaluate(() => new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))));
        shots[label][stage] = await page.screenshot({
          path: path.join(out, `${label}-${stage}.png`),
          type: 'png',
          encoding: 'base64'
        });
      };

      await status(/1,3.*木材\s*0.*中斷/);
      await capture('start');
      await keys(right, right, right);
      await status(/不能通行.*3,3/);
      await keys('ArrowLeft', 'ArrowUp', 'e');
      await status(/木材\s*[1-9]\d*/);
      await keys('ArrowDown', right, 'e');
      await status(/3,3.*已修/);
      await new Promise(resolve => setTimeout(resolve, 900));
      await capture('repaired');
      await keys(right, right, right, right);
      await status(/第一關完成.*7,3/);
      await capture('finish');
      await keys('r');
      await status(/1,3.*木材\s*0.*中斷/);
      await capture('reset');
    }

    const diffs = await page.evaluate(async ({ before, after, width, height }) => {
      async function decode(base64) {
        const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        try {
          if (bitmap.width !== width || bitmap.height !== height) {
            throw new Error(`Unexpected PNG dimensions: ${bitmap.width}x${bitmap.height}`);
          }
          const ctx = new OffscreenCanvas(width, height).getContext('2d');
          ctx.drawImage(bitmap, 0, 0);
          return ctx.getImageData(0, 0, width, height).data;
        } finally {
          bitmap.close();
        }
      }

      function compare(a, b, includeAlpha = false) {
        let count = 0, left = width, right = -1, top = height, bottom = -1;
        for (let i = 0; i < a.length; i += 4) {
          if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2] &&
              (!includeAlpha || a[i + 3] === b[i + 3])) continue;
          const p = i / 4, x = p % width, y = Math.floor(p / width);
          ++count;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
        return { count, bounds: count ? { left, right, top, bottom } : null };
      }

      const a = await decode(before.start), b = await decode(after.start);
      return {
        opening: compare(a, b),
        beforeReset: compare(a, await decode(before.reset), true),
        afterReset: compare(b, await decode(after.reset), true)
      };
    }, {
      before: { start: shots.before.start, reset: shots.before.reset },
      after: { start: shots.after.start, reset: shots.after.reset },
      width, height
    });

    console.log(JSON.stringify(diffs, null, 2));
    const { writeFile } = require('node:fs/promises');
    const before = shots.before.start, after = shots.after.start;
    const comparison = await page.evaluate(async (images, bounds) => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      const x = Math.max(0, Math.min(1120, Math.round((bounds.left + bounds.right - 159) / 2)));
      const y = Math.max(0, Math.min(630, Math.round((bounds.top + bounds.bottom - 89) / 2)));
      for (const [i, data] of images.entries()) {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, i * 320, 0, 320, 180);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, x, y, 160, 90, i * 320, 180, 320, 180);
      }
      return canvas.toDataURL('image/png').split(',')[1];
    }, [before, after], diffs.opening.bounds);

    await Promise.all([
      ['before-start.png', before],
      ['after-start.png', after],
      ['comparison.png', comparison]
    ].map(([name, data]) => writeFile(path.join(out, name), Buffer.from(data, 'base64'))));
    assert.deepEqual(errors, [], 'Browser errors');
    assert.equal(diffs.beforeReset.count, 0, 'Baseline reset differs from opening');
    assert.equal(diffs.afterReset.count, 0, 'Candidate reset differs from opening');
    const { count, bounds } = diffs.opening;
    const limit = width * height * 0.02;
    assert(count > 0 && count < limit, 'Opening RGB change must be nonzero and below 2%');
    const w = bounds.right - bounds.left + 1;
    const h = bounds.bottom - bounds.top + 1;
    // Restrict the overall footprint too, so sparse changes spread across the scene fail.
    assert(w * h < limit && w <= 128 && h <= 144,
      'Opening changes are not localized to a single post-sized region');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
