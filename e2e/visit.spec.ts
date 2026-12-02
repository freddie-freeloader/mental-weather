import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ophelia-pansies-seen-welcome', '1')
    const pad = (value: number) => String(value).padStart(2, '0')
    const day = (offset: number) => {
      const date = new Date()
      date.setDate(date.getDate() + offset)
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    }
    const save = (key: string, data: unknown) => {
      localStorage.setItem(key, JSON.stringify({ version: '1.0.0', data }))
    }
    save(`mental-weather:evening_${day(-2)}`, { averageMood: 4, stress: 1, notes: 'quiet garden walk' })
    save(`mental-weather:evening_${day(-8)}`, { averageMood: -3, stress: 4, notes: 'a heavy afternoon' })
    save(`mental-weather:morning_${day(-8)}`, { morningMood: -2, sleepQuality: -3, otherSleepNotes: 'thin sleep' })
  })
})

test('visit page opens a local summary', async ({ page }) => {
  const leaked: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.origin !== 'http://localhost:4173') leaked.push(url.href)
  })
  await page.goto('/')
  await page.getByRole('tab', { name: 'For a visit' }).click()
  await expect(page.getByRole('heading', { name: 'For a visit' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeVisible()
  await expect(page.getByTestId('mood-chart')).toBeVisible()
  await expect(page.getByText('quiet garden walk')).toBeVisible()
  await expect(page.getByText('a heavy afternoon')).toBeVisible()
  await expect(page.getByText('Nothing is sent away.')).toBeVisible()
  await expect(page.getByLabel('Things I want to bring up')).toBeVisible()
  expect(leaked).toEqual([])
})

test('visit page can start from a chosen date', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('tab', { name: 'For a visit' }).click()
  await page.locator('#visit-since').fill('2020-01-01')
  await expect(page.getByTestId('mood-chart')).toBeVisible()
  await expect(page.getByText('quiet garden walk')).toBeVisible()
})
