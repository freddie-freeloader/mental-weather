import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ophelia-pansies-seen-welcome', '1')
  })
})

test('noticing says there is not enough yet', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Noticing' }).click()
  await expect(page.getByRole('heading', { name: 'Noticing' })).toBeVisible()
  await expect(page.getByTestId('insights-empty')).toContainText("isn't enough here yet")
  await expect(page.getByText(/nothing is sent away/i)).toBeVisible()
})

test('noticing shows a tentative week-to-week observation', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = (value: number) => String(value).padStart(2, '0')
    const day = (offset: number) => {
      const date = new Date()
      date.setDate(date.getDate() + offset)
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    }
    const save = (offset: number, mood: number) => {
      localStorage.setItem(
        `mental-weather:evening_${day(offset)}`,
        JSON.stringify({ version: '1.0.0', data: { averageMood: mood } }),
      )
    }
    for (const offset of [0, -1, -2]) save(offset, 4)
    for (const offset of [-7, -8, -9]) save(offset, -2)
  })
  await page.goto('/')
  await page.getByRole('tab', { name: 'Noticing' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'This past week seems a little lighter than the week before.' })).toBeVisible()
  await expect(page.getByTestId('insights-empty')).toHaveCount(0)
})
