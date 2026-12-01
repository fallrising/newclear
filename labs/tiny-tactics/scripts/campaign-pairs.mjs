// Play the same follow-up purchases on both sides of each opening comparison.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const scout = '風羽斥候';
const guard = '岩盾衛士';
const spark = '星火術士';
const button = (page, name) => page.getByRole('button', {name});

async function deploy(page, unit, cell) {
  await button(page, new RegExp('^招募' + unit)).press('Enter');
  await button(page, new RegExp('^備戰格 [1-6] ' + unit)).press('Enter');
  await button(page, new RegExp('^' + cell + ' 我方 空格')).press('Enter');
  await button(page, new RegExp('^' + cell + ' 我方 ' + unit)).waitFor();
}

async function play(page, route, mode, scoutCell, partner) {
  const rows = [];
  const partnerCell = scoutCell === 'C2' ? 'A2' : 'C2';
  const purchases = [
    [[scout, scoutCell], [partner, partnerCell]],
    [[guard, 'C1']],
    [[spark, 'B1']],
    [[scout, 'B3']],
    []
  ];
  await page.locator('#campaign-route').selectOption(route);
  await page.locator('#battle-mode').selectOption(mode);
  await button(page, /^新遊戲$/).press('Enter');
  assert.equal(await page.locator('#campaign-route').inputValue(), route);
  assert.equal(await page.locator('#battle-mode').inputValue(), mode);
  for (const [index, recruits] of purchases.entries()) {
    const round = index + 1;
    const stage = await page.locator('#stage').innerText();
    for (const [unit, cell] of recruits) await deploy(page, unit, cell);
    assert.equal(await page.locator('#gear-holder').inputValue(), '');
    await button(page, /^開始戰鬥$/).press('Enter');
    // Let the game's own timer process the whole battle before reading its ledger.
    await page.clock.fastForward(61000);
    const result = page.locator('#result');
    await result.waitFor();
    const history = page.locator('#campaign-history');
    if (!await history.evaluate(panel => panel.open)) await history.locator('summary').press('Enter');
    const historyRows = page.locator('#history-rows tr');
    assert.equal(await historyRows.count(), round);
    const ledger = await historyRows.last().locator('th,td').allInnerTexts();
    assert.equal(ledger.length, 6);
    assert.equal(ledger[0], String(round));
    const ending = round === 5 ? (await result.innerText()).match(/戰役(?:勝利|失敗)/)?.[0] : '—';
    assert.ok(ending, 'Expected a campaign ending after round five');
    rows.push([route, mode, scoutCell, partner, stage, ...ledger, ending].join('\t'));
    if (round < 5) await button(page, /^下一回合$/).press('Enter');
  }
  await button(page, /^再玩一局$/).press('Enter');
  assert.equal(await page.locator('#life').innerText(), '10');
  assert.equal(await page.locator('#gold').innerText(), '6');
  assert.equal(await page.locator('#history-rows tr').count(), 0);
  return rows;
}

export async function replayCampaignPairs(browser, origin) {
  const table = ['路線\t模式\t斥候格\t搭檔\t關卡\t回合\t戰果\t出戰\t支出\t結算金幣\t生命\t戰役結果'];
  for (const route of ['shore', 'ridge']) {
    for (const mode of ['classic', 'maneuver']) {
      for (const scoutCell of ['C2', 'A2']) {
        for (const partner of [spark, guard]) {
          const page = await browser.newPage({viewport:{width:1366,height:900}, locale:'zh-TW'});
          try {
            await page.clock.install();
            await page.goto(origin);
            await page.locator('.card img').nth(2).waitFor();
            table.push(...await play(page, route, mode, scoutCell, partner));
          } finally {
            await page.close();
          }
        }
      }
    }
  }
  return table.join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    process.stdout.write(await replayCampaignPairs(browser, 'http://127.0.0.1:4173/'));
  } finally {
    await browser.close();
  }
}
