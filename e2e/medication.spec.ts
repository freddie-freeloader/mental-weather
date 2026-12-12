import { expect, test } from "@playwright/test"

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ophelia-pansies-seen-welcome", "1")
  })
})

test("a saved medication logs in one tap, keeps a note, and survives reload", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-06-14T21:00:00") })
  await page.goto("/")
  await page.getByRole("tab", { name: "Medication" }).click()
  await expect(page.getByRole("heading", { name: "Medication" })).toBeVisible()
  await expect(page.getByText("Nothing is scheduled, and it stays on this device.")).toBeVisible()

  await page.getByTestId("medication-name").fill("Promethazine")
  await page.getByTestId("medication-dose").fill("25 mg")
  await page.getByRole("button", { name: "Save medication" }).click()
  await page.getByTestId("medication-name").fill("Lithium")
  await page.getByTestId("medication-dose").fill("300 mg")
  await page.getByRole("button", { name: "Save medication" }).click()
  await page.getByRole("button", { name: "Done editing" }).click()

  await page.getByRole("button", { name: "Log Promethazine, 25 mg" }).click()
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible()
  await expect(page.getByTestId("medication-today")).toContainText("Promethazine")

  await page.clock.setFixedTime(new Date("2026-06-15T08:30:00"))
  await page.reload()
  await page.getByRole("tab", { name: "Medication" }).click()
  await expect(page.getByRole("heading", { name: "Yesterday" })).toBeVisible()
  await expect(page.getByTestId("medication-today")).toContainText("Nothing logged yet today.")

  await page.getByRole("button", { name: "Log Lithium, 300 mg" }).click()
  const today = page.getByTestId("medication-today")
  await today.getByRole("button", { name: /dose or note for Lithium/ }).click()
  const note = today.getByRole("textbox", { name: "Note" })
  await note.fill("with breakfast")
  await note.press("Enter")
  await expect(today).toContainText("with breakfast")
  await expect(today).toContainText("300 mg")

  await page.getByRole("button", { name: "Log Promethazine, 25 mg" }).click()
  await today.getByRole("button", { name: /Remove Promethazine/ }).click()
  await expect(today.getByRole("button", { name: /Remove Promethazine/ })).toHaveCount(0)
  await expect(today).toContainText("Lithium")

  await page.reload()
  await page.getByRole("tab", { name: "Medication" }).click()
  await expect(page.getByTestId("medication-today")).toContainText("with breakfast")
  await expect(page.getByTestId("medication-today")).toContainText("Lithium")
  await expect(page.getByTestId("medication-today").getByRole("button", { name: /Remove Promethazine/ })).toHaveCount(0)
  await expect(page.getByRole("heading", { name: "Yesterday" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Log Lithium, 300 mg" })).toBeVisible()

  const keys = await page.evaluate(() => Object.keys(localStorage))
  expect(keys).toContain("mental-weather:medications")
  expect(keys).toContain("mental-weather:medication_2026-06-14")
  expect(keys).toContain("mental-weather:medication_2026-06-15")

  const shot = process.env.MEDICATION_SCREENSHOT
  if (shot) await page.getByTestId("medication-tab").screenshot({ path: shot })
})

test("medication controls fit a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  await page.getByRole("button", { name: "More" }).click()
  await page.getByRole("tab", { name: "Medication" }).click()
  await expect(page.getByRole("heading", { name: "Medication" })).toBeVisible()

  const name = page.getByTestId("medication-name")
  await name.fill("Lithium")
  await page.getByTestId("medication-dose").fill("300 mg")
  await page.getByRole("button", { name: "Save medication" }).click()
  await page.getByRole("button", { name: "Done editing" }).click()

  const log = page.getByRole("button", { name: "Log Lithium, 300 mg" })
  await log.scrollIntoViewIfNeeded()
  await expect(log).toBeVisible()
  const box = await log.boundingBox()
  expect(box).toBeTruthy()
  if (!box) return
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(390)

  await log.click()
  await expect(page.getByTestId("medication-today")).toContainText("Lithium")
  const todayBox = await page.getByTestId("medication-today").boundingBox()
  expect(todayBox).toBeTruthy()
  if (!todayBox) return
  expect(todayBox.x).toBeGreaterThanOrEqual(0)
  expect(todayBox.x + todayBox.width).toBeLessThanOrEqual(390)
})
