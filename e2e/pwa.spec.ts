import { expect, test } from '@playwright/test'

test('serves the web app manifest and icon files', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest')
  expect(response.ok()).toBeTruthy()
  const manifest: unknown = await response.json()
  expect(manifest).toMatchObject({
    name: "Ophelia's Pansies",
    short_name: 'Pansies',
    start_url: './',
    scope: './',
    display: 'standalone',
    background_color: '#f6f1e6',
    theme_color: '#141c18',
  })
  if (typeof manifest !== 'object' || manifest === null || !('icons' in manifest)) {
    throw new Error('manifest icons missing')
  }
  const icons: unknown = manifest.icons
  expect(Array.isArray(icons)).toBe(true)
  if (!Array.isArray(icons)) return
  expect(icons.length).toBeGreaterThanOrEqual(3)
  for (const icon of icons) {
    if (typeof icon !== 'object' || icon === null || !('src' in icon) || typeof icon.src !== 'string') {
      throw new Error('icon src missing')
    }
    const src = icon.src.startsWith('./') ? icon.src.slice(1) : icon.src
    const iconResponse = await request.get(src)
    expect(iconResponse.ok()).toBeTruthy()
  }
})

test('serves a service worker that does not touch stored check-ins', async ({ request }) => {
  const response = await request.get('/sw.js')
  expect(response.ok()).toBeTruthy()
  const source = await response.text()
  expect(source).not.toContain('localStorage')
  expect(source).not.toContain('mental-weather:')
})

test('the app shell opens again after the first visit goes offline', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ophelia-pansies-seen-welcome', '1')
  })
  await page.goto('/')
  await expect(page.getByRole('tab', { name: /Morning Check-In/ })).toBeVisible()
  await page.evaluate(() => {
    localStorage.setItem(
      'mental-weather:evening_2026-06-01',
      JSON.stringify({ version: '1.0.0', data: { averageMood: 1 } }),
    )
  })
  await page.waitForFunction(() => navigator.serviceWorker.ready.then(() => true))
  await page.reload()
  await expect(page.getByRole('tab', { name: /Morning Check-In/ })).toBeVisible()
  await page.context().setOffline(true)
  await page.reload()
  await expect(page.getByRole('tab', { name: /Morning Check-In/ })).toBeVisible()
  const kept = await page.evaluate(() => localStorage.getItem('mental-weather:evening_2026-06-01'))
  expect(kept).toContain('averageMood')
})
