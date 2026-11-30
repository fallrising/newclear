const assert = require('node:assert/strict');
const { followChapter } = require('./follow-chapter.cjs');

// Begin at the same WebGL entrance as a player. Keep one tab and use only visible links and game input.
module.exports = async function sailToLock(page) {
  async function keys(sequence) {
    for (const key of sequence.split(' ')) {
      await page.keyboard.press(key.length === 1 ? key : 'Arrow' + key);
    }
  }

  async function follow(selector, destination) {
    await page.waitForSelector(selector, { visible: true });
    await followChapter(page, selector, destination, false);
  }

  await page.waitForFunction(() => document.querySelector('#fallback').hidden && document.querySelector('nav button'));
  await keys('Right Up e Down Right e Right Right Right Right');
  await follow('#next-chapter', 'harbour.html');
  await keys('Up e');
  await follow('#next', 'ballast.html');
  await keys('e Left e Right e Left Left e Right Right e Left Left e');
  await follow('#next-reef', 'reef.html');
  assert.equal(await page.$eval('#next-chapter', el => el.hidden), true);
  await keys('Left e');
  await page.waitForFunction(() => document.querySelector('#reef-progress').textContent.includes('2／3'));
  await keys('Right e');
  await page.waitForFunction(() => document.querySelector('#reef-progress').textContent.includes('3／3'));
  await keys('Left e');
  await follow('#next-chapter', 'lock.html');
};
