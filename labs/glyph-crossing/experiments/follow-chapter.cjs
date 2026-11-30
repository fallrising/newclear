const assert = require('node:assert/strict');

exports.followChapter = async function followChapter(page, selector, filename, mobile) {
  const anchor = await page.$(selector);
  assert.ok(anchor, `missing element: ${selector}`);
  assert.ok(await anchor.isVisible(), 'anchor is not visible');
  const expected = new URL(filename, page.url());
  assert.equal(await anchor.evaluate(el => el.href), expected.href, 'wrong chapter link');

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'load' }),
    mobile ? anchor.tap() : anchor.click(),
  ]);
  assert.equal(page.url(), expected.href, 'navigation did not land on the expected URL');
};
