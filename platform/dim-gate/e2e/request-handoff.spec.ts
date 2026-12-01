import { expect, test, type Page } from '@playwright/test'
import { become } from './w3-ui-helpers'

async function submitRequest(page: Page, name: string) {
  await page.goto('rd/catalog')
  await page.getByRole('link', { name: '開始申請', exact: true }).click()
  await page.getByRole('combobox', { name: '應用', exact: true }).selectOption('app-checkout')
  await page.getByRole('textbox', { name: '環境名稱', exact: true }).fill(name)
  await page.getByRole('textbox', { name: '用途', exact: true }).fill('Demonstrate scoped request handoff')
  await page.getByRole('button', { name: '確認並提交申請', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${name} · 待審核`)
  return new URL(page.url()).pathname.split('/').at(-1)!
}

const handoff = (page: Page) => page.getByRole('button', { name: '示範：切換 Ops 審批這張申請', exact: true })

test('DG-HANDOFF: explicit handoff re-reads the selected request and leaves the decision to Ops', async ({ page }) => {
  const first = await submitRequest(page, 'handoff-first')
  await submitRequest(page, 'handoff-second')
  await page.goto(`rd/requests/${first}`)
  const opsRead = page.waitForRequest(request => new URL(request.url()).pathname.endsWith(`/api/v1/requests/${first}`)
    && request.method() === 'GET' && request.headers()['x-demo-persona'] === 'user-ops')
  await handoff(page).click()
  await opsRead
  await expect(page).toHaveURL(new RegExp(`/ops/requests/${first}$`))
  await expect(page.getByRole('combobox', { name: '示範身分' })).toHaveValue('user-ops')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('handoff-first · 待審核')
  await expect(page.getByText('尚無核准紀錄。')).toBeVisible()
  await expect(page.getByRole('button', { name: '啟動交付' })).toHaveCount(0)
  await page.getByRole('button', { name: '核准並保留容量' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('handoff-first · 已核准')
  await expect(page.getByRole('button', { name: '啟動交付' })).toBeEnabled()
})

test('DG-HANDOFF: loss of Ops pool access falls back to home without request details', async ({ page }) => {
  const requestId = await submitRequest(page, 'handoff-private')
  await become(page, 'user-admin')
  await page.goto('admin/access')
  const grant = page.getByRole('row', { name: /grant-ops-aws/ })
  await grant.getByRole('button', { name: '撤銷' }).click()
  await expect(grant).toHaveCount(0)
  await become(page, 'user-rd-commerce')
  await page.goto(`rd/requests/${requestId}`)
  await handoff(page).click()
  await expect(page).toHaveURL(/\/ops$/)
  await expect(page.getByText(/目前無法讀取交接的申請/)).toBeVisible()
  await expect(page.locator('main')).not.toContainText('handoff-private')
  await expect(page.locator('main')).not.toContainText(requestId)
  await expect(page.getByRole('link', { name: '查看審批', exact: true })).toHaveClass(/button-primary/)
})
