import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
if(!process.argv[2] || !process.argv[3]) throw new Error('Usage: node capture-reference.mjs UPSTREAM NEW_OUTPUT.png');
const browser = await chromium.launch({executablePath: process.env.CHROME, channel: process.env.CHROME ? undefined : 'chrome', args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  await page.goto(pathToFileURL(resolve(process.argv[2], 'index.html')).href + '#seed=7&manual=1&noscale=1');
  await page.waitForFunction(() => window.__cw);
  await page.evaluate(() => {
    for (let i = 0; i < 360; i++) window.__cw.tick(1/30, i === 359);
  });
  const png=await page.screenshot();
  await writeFile(process.argv[3],png,{flag:'wx'});
} finally { await browser.close(); }
