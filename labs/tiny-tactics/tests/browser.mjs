import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const server = spawn('python3',['-u','-m','http.server','4173','--bind','127.0.0.1'],{stdio:['ignore','pipe','inherit']});
let browser;
try {
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Server failed')})]);
  browser = await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page = await browser.newPage({viewport:{width:1440,height:960}});
  await page.goto('http://127.0.0.1:4173/');
  await page.locator('img[src^="data:image/png"]').waitFor();
  await page.getByRole('button',{name:'選取棋格'}).click();
  await page.getByText('已選取棋格').waitFor();
  await mkdir('evidence',{recursive:true});
  await page.screenshot({path:'evidence/first-piece.png'});
  console.log('Mini Characters GLB, texture, portrait and selectable tile rendered in Chrome',browser.version());
} finally {
  await browser?.close();
  server.kill();
}
