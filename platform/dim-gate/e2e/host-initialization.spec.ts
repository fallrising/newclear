import { expect, test } from '@playwright/test'

test('HOST-01/02: enroll cloud and IDC hosts, verify the JVM and retry only the failed host', async ({ page }, info) => {
  test.setTimeout(90_000)
  await page.goto('guide')
  await page.getByRole('combobox', { name: '示範身分' }).selectOption('user-ops')
  await page.getByRole('link', { name: 'CMDB', exact: true }).click()
  await page.getByRole('link', { name: '主機初始化與軟體分發', exact: true }).click()
  const card = (name: string) => page.getByRole('article', { name, exact: true })
  const aws = card('AWS EC2'), aliyun = card('阿里雲 ECS')
  const existing = card('自建機房 · 已有 OS'), bare = card('自建機房 · 裸機')
  for (const host of [aws, aliyun, existing, bare]) {
    if (host === aws || host === aliyun) await host.getByRole('button', { name: '模擬 Terraform 建機' }).click()
    if (host === bare) {
      await expect(host.getByRole('button', { name: '模擬首次註冊' })).toHaveCount(0)
      await host.getByRole('button', { name: '模擬安裝 OS' }).click()
    }
    await host.getByRole('button', { name: '模擬首次註冊' }).click()
    await host.getByRole('button', { name: '派送安裝任務' }).click()
    await host.getByRole('button', { name: '模擬 Agent 領取並回報' }).click()
    await expect(host.getByRole('status')).toHaveText(host === existing ? '分發失敗' : '已驗證')
  }
  await expect(existing.getByRole('alert')).toContainText('逾時')
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.screenshot({ path: info.outputPath('host-initialization.png'), fullPage: true })
  await page.reload()
  await existing.getByRole('button', { name: '重試這台主機' }).click()
  await existing.getByRole('button', { name: '模擬 Agent 領取並回報' }).click()
  await expect(existing.getByRole('status')).toHaveText('已驗證')
  await page.reload()
  for (const host of [aws, aliyun, existing, bare]) {
    await expect(host.getByText(/目標 JVM 已載入 SkyWalking Java Agent/)).toBeVisible()
    await expect(host.locator('dt').filter({ hasText: '派送次數' }).locator('..').locator('dd')).toHaveText(host === existing ? '2' : '1')
  }
})
