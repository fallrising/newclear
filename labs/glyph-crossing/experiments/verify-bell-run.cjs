const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(path.resolve(__dirname, '../../glyph-optics/package.json'))('puppeteer-core');

const root = pathToFileURL(path.resolve(process.env.PASSAGE_GAME_DIR || path.join(__dirname, '..')) + path.sep);
const shots = process.env.BELL_RUN_SHOTS;
async function play(browser, mobile) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('requestfailed', req => errors.push(req.url()));
  await page.setOfflineMode(true);
  await page.setViewport({width:mobile ? 320 : 1000, height:mobile ? 740 : 820, hasTouch:mobile, isMobile:mobile});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:mobile ? 'reduce' : 'no-preference'}]);
  const press = async (id,key) => mobile ? page.tap('#'+id) : page.keyboard.press(key);
  const position = () => page.$eval('#ferry-token', el => el.transform.baseVal.getItem(0).matrix.e);
  async function shot(name) {
    if (shots) await page.screenshot({path:path.join(shots,name+'.png'),fullPage:true});
  }
  async function steer(x) {
    const right = x > await position();
    const key = right ? 'ArrowRight' : 'ArrowLeft';
    if (mobile) {
      // A sequence of brief taps moves the helm without a hardware keyboard.
      for (let i=0; i<24 && (right ? await position()<x : await position()>x); i++) {
        await page.tap(right ? '#starboard' : '#port');
        await new Promise(resolve => setTimeout(resolve,140));
      }
    } else {
      await page.keyboard.down(key);
      await page.waitForFunction((x,right) => {
        const at=document.querySelector('#ferry-token').transform.baseVal.getItem(0).matrix.e;
        return right ? at>=x : at<=x;
      },{timeout:5000},x,right);
      await page.keyboard.up(key);
    }
    assert(right ? await position()>=x : await position()<=x);
  }
  await page.goto(new URL('reef.html',root).href);
  assert.equal(await page.$eval('#run-controls',el=>getComputedStyle(el).display),'none');
  await page.goto(new URL('reef.html?via=ferry',root).href);
  await page.click('#take-helm');
  await page.waitForSelector('#sail-run',{visible:true});
  assert.equal(new URL(page.url()).searchParams.get('via'),'ferry');
  assert(await page.$eval('#reef-stage',el=>el.getBoundingClientRect().right<=innerWidth));
  if (mobile) await shot('phone');
  await press('sail-run','e');
  await press('cast','e');
  assert.match(await page.$eval('output',el=>el.textContent),/還差/);
  await press('brake','ArrowDown');
  assert.equal(await page.$eval('#brake',el=>el.getAttribute('aria-pressed')),'true');
  if (mobile) {
    // With a thumb still on the tiller, use a second finger to change sail once.
    const center=async id=>page.$eval(id,el=>{
      const r=el.getBoundingClientRect();
      return [r.x+r.width/2,r.y+r.height/2];
    });
    const helm=await page.touchscreen.touchStart(...await center('#port'));
    const brake=await page.touchscreen.touchStart(...await center('#brake'));
    await brake.end();
    await helm.end();
    assert.equal(await page.$eval('#brake',el=>el.getAttribute('aria-pressed')),'false');
  }
  await press('pause-run','p');
  const before=await position();
  await new Promise(resolve=>setTimeout(resolve,200));
  assert.equal(await position(),before);
  await press('retry-run','r');
  assert(await page.$eval('#sail-run',el=>!el.hidden));
  await press('sail-run','e');
  if (!mobile) {
    await steer(300);
    await page.waitForSelector('#cast.in-range',{visible:true,timeout:14000});
    await press('cast','e');
    assert.match(await page.$eval('#reef-course',el=>el.textContent),/已繫/);
    await press('cast','e');
    assert.match(await page.$eval('output',el=>el.textContent),/鬆開/);
    await press('cast','e');
    await steer(605);
    await page.waitForFunction(()=>document.querySelector('#reef-left').transform.baseVal.getItem(0).matrix.f > 95);
    assert(await page.$eval('#tow-rope',el=>el.getAttribute('d').length>5));
    await shot('tow');
  } else {
    await steer(630);
  }
  await page.waitForFunction(()=>document.querySelector('#reef-left').transform.baseVal.getItem(0).matrix.f>488);
  await steer(405);
  await page.waitForFunction(()=>document.querySelector('#reef-right').transform.baseVal.getItem(0).matrix.f>493);
  if (mobile) {
    for (let i=0; i<32 && await page.$eval('#next-chapter',el=>el.hidden); i++) {
      if (await position()<600) await page.tap('#starboard');
      await new Promise(resolve=>setTimeout(resolve,140));
    }
  } else {
    await page.keyboard.down('ArrowRight');
    await page.waitForSelector('#next-chapter',{visible:true,timeout:4000});
    await page.keyboard.up('ArrowRight');
  }
  await page.waitForSelector('#next-chapter',{visible:true,timeout:30000});
  if (!mobile) await shot('arrival');
  await page.click('#next-chapter');
  await page.waitForSelector('#lock-phase');
  assert.equal(new URL(page.url()).searchParams.get('tender'),mobile ? null : '1');
  const lockPress=async (n,key)=>mobile ? page.tap('nav button:nth-child('+n+')') : page.keyboard.press(key);
  await lockPress(4,'ArrowRight'); await lockPress(3,'ArrowDown');
  if (mobile) await lockPress(1,'ArrowLeft');
  else assert.match(await page.$eval('nav button:nth-child(5)',el=>el.textContent),/搖鈴接船/);
  await lockPress(5,'e');
  assert.match(await page.$eval('#lock-phase',el=>el.textContent),/第 2／2/);
  assert.equal(await page.$eval('#entry-leaf',el=>el.getAttribute('transform')), mobile?'translate(0 -148)':'translate(0 0)');
  if (mobile) {await lockPress(5,'e'); await lockPress(4,'ArrowRight');}
  await lockPress(2,'ArrowUp'); await lockPress(2,'ArrowUp');
  await lockPress(4,'ArrowRight'); await lockPress(5,'e');
  assert.match(await page.$eval('#lock-phase',el=>el.textContent),/第五關完成/);
  await page.click('#onward');
  await page.waitForSelector('#sail-run',{visible:true});
  assert.equal(new URL(page.url()).searchParams.get('via'),'ferry');
  assert.deepEqual(errors,[]);
  console.log('PASS',mobile?'320px touch solo':'keyboard tow','through lock and back');
  await page.close();
}
(async()=>{
  if (shots) await fs.mkdir(shots,{recursive:true});
  const browser=await puppeteer.launch({executablePath:process.env.CHROME});
  try { for(const mobile of [false,true]) await play(browser,mobile); }
  finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
