#!/usr/bin/env node
import { mkdir } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium, expect } from '@playwright/test'

// Run against an existing production demo preview in a fresh browser session.
const { values } = parseArgs({ options: {
  'base-url': { type: 'string', default: 'http://127.0.0.1:4173/dim-gate/' },
  'capture-dir': { type: 'string', default: 'docs/images/guide' },
} })
const base = new URL(values['base-url'])
if (!base.pathname.endsWith('/')) base.pathname += '/'
const destination = resolve(values['capture-dir'])
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1,
    locale: 'zh-TW', colorScheme: 'light', reducedMotion: 'reduce',
  })
  const check = expect.configure({ timeout: 15_000 })
  page.setDefaultTimeout(15_000)
  const heading = page.getByRole('heading', { level: 1 })
  const button = name => page.getByRole('button', { name, exact: true })
  const link = name => page.getByRole('link', { name, exact: true })
  const combo = name => page.getByRole('combobox', { name, exact: true })
  const textbox = name => page.getByRole('textbox', { name, exact: true })
  const go = path => page.goto(new URL(path, base).href)
  const track = combo('追蹤申請')
  const desktop = { width: 1440, height: 1000 }

  async function capture(name) {
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({ path: join(destination, name + '.png'), animations: 'disabled', caret: 'hide' })
    console.log('Saved ' + name + '.png')
  }

  async function submitRequest(name, purpose, captureForm = false) {
    await go('rd/catalog')
    await link('開始申請').click()
    await combo('應用').selectOption('app-checkout')
    await textbox('環境名稱').fill(name)
    await combo('階段').selectOption('staging')
    await combo('Provider').selectOption('aws')
    await textbox('用途').fill(purpose)
    if (captureForm) {
      await check(button('確認並提交申請')).toBeEnabled()
      await page.locator('form.request-form').screenshot({ path: join(destination, '01-request.png'), animations: 'disabled', caret: 'hide' })
      console.log('Saved 01-request.png')
    }
    await button('確認並提交申請').click()
    await check(heading).toHaveText(name + ' · 待審核')
    const id = new URL(page.url()).pathname.split('/').at(-1)
    await check(page.locator('dt').filter({ hasText: /^Request ID$/ }).locator('..').locator('code')).toHaveText(id)
    return id
  }

  async function activateDraft() {
    for (const action of ['驗證草稿', '提交規則', '啟用規則']) {
      await button(action).click()
      const dialog = page.getByRole('dialog', { name: action, exact: true })
      await dialog.getByRole('textbox', { name: '決策／操作理由' }).fill('已核對 checkout 開發環境的監控範圍')
      await dialog.getByRole('button', { name: '確認操作' }).click()
      await check(dialog).toHaveCount(0)
    }
  }

  await mkdir(destination, { recursive: true })
  const requestA = await submitRequest('checkout-staging-a', '驗證結帳服務的預備環境交付', true)
  await link('示範控制台').click()
  await track.selectOption(requestA)
  await check(page.getByText('此分頁已固定', { exact: true })).toBeVisible()
  const openTracked = link('開啟待審申請')
  await check(openTracked).toHaveAttribute('href', new URL('rd/requests/' + requestA, base).pathname)
  const requestB = await submitRequest('checkout-staging-b', '另一張結帳預備環境申請，用來核對交接對象')
  check(requestB).not.toEqual(requestA)
  await link('示範控制台').click()
  await page.reload()
  await check(track).toHaveValue(requestA)
  await check(track.locator('option:checked')).toContainText('checkout-staging-a')
  await check(track.locator('option').filter({ hasText: 'checkout-staging-b' })).toHaveCount(1)
  await check(page.getByTestId('guide-step-request')).toHaveAttribute('data-completed', 'true')
  await capture('02-tracking')

  await page.setViewportSize({ width: 390, height: 844 })
  await check(button('開啟導覽')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 0))
  await check(track).toBeInViewport({ ratio: 1 })
  await check(openTracked).toBeInViewport({ ratio: 1 })
  await check(page.locator('details.guide-setup')).not.toHaveAttribute('open', '')
  await track.focus()
  await track.selectOption(requestB)
  await check(track).toHaveValue(requestB)
  await check(openTracked).toHaveAttribute('href', new URL('rd/requests/' + requestB, base).pathname)
  await check(track).toBeFocused()
  await track.selectOption(requestA)
  await check(track).toHaveValue(requestA)
  await check(openTracked).toHaveAttribute('href', new URL('rd/requests/' + requestA, base).pathname)
  await check(track).toBeFocused()
  await check(openTracked).toBeInViewport({ ratio: 1 })
  await check.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await track.press('Tab')
  await check(openTracked).toBeFocused()
  await capture('05-mobile')
  await page.setViewportSize(desktop)

  await openTracked.click()
  await check(heading).toHaveText('checkout-staging-a · 待審核')
  await button('示範：切換 Ops 審批這張申請').click()
  await check(combo('示範身分')).toHaveValue('user-ops')
  await check(page).toHaveURL(new URL('ops/requests/' + requestA, base).href)
  await check(heading).toHaveText('checkout-staging-a · 待審核')
  await check(page.getByText('尚無核准紀錄。', { exact: true })).toBeVisible()
  await textbox('操作理由').fill('已核對 checkout-staging-a 的 AWS 容量與用途')
  await check(button('核准並保留容量')).toBeEnabled()
  await check(button('啟動交付')).toHaveCount(0)
  await heading.evaluate(el => el.scrollIntoView({ block: 'center' }))
  await capture('03-ops-handoff')
  await button('核准並保留容量').click()
  await check(heading).toHaveText('checkout-staging-a · 已核准')
  await link('示範控制台').click()
  await check(link('查看已核准申請')).toHaveAttribute('href', new URL('ops/requests/' + requestA, base).pathname)
  await link('查看已核准申請').click()
  await button('啟動交付').click()
  await check(heading).toHaveText('checkout-staging-a · 交付中')
  await link('示範控制台').click()
  await check(track).toHaveValue(requestA)
  await link('前往演示時鐘').click()
  await check(combo('前進幅度')).toBeFocused()
  await combo('前進幅度').selectOption('5')
  await button('前進演示時鐘').click()
  await check(page.getByTestId('guide-step-provision')).toHaveAttribute('data-completed', 'true')

  await check(page.getByRole('region', { name: '目前步驟' })).toHaveCount(0)
  await combo('示範身分').selectOption('user-rd-commerce')
  await check(page).toHaveURL(new URL('rd', base).href)
  await go('rd/apps/app-checkout/monitoring?environmentId=env-checkout-dev')
  await button('新增監控設定').click()
  await textbox('變更理由').fill('監看 checkout 開發環境的結帳服務')
  await button('儲存監控草稿').click()
  await activateDraft()
  await go('rd/apps/app-checkout/alerts?environmentId=env-checkout-dev')
  await button('新增告警規則').click()
  await combo('嚴重程度').selectOption('critical')
  await textbox('變更理由').fill('結帳超過門檻時，提醒值班人員優先處理')
  await button('儲存告警草稿').click()
  await activateDraft()
  await button('模擬超過門檻').click()
  const evidence = page.getByRole('table', { name: '最近規則評估' })
  await check(evidence).toContainText('超過門檻')
  const incident = evidence.getByRole('link', { name: /^事件 / }).first()
  await check(incident).toBeVisible()
  const incidentPath = await incident.getAttribute('href')
  await combo('示範身分').selectOption('user-ops')
  await check(page).toHaveURL(new URL('ops', base).href)
  await check(link('處理嚴重事件')).toHaveAttribute('href', incidentPath)
  await check(link('查看審批')).toBeVisible()
  await heading.evaluate(el => el.scrollIntoView({ block: 'center' }))
  await capture('04-critical')
  await link('處理嚴重事件').click()
  await check(page).toHaveURL(new URL(incidentPath, base).href)
} finally {
  await browser.close()
}
