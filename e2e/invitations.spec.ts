import { expect, test, type Page } from "@playwright/test"

test.use({ timezoneId: "Europe/Berlin" })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ophelia-pansies-seen-welcome", "1")
  })
})

test("invitations are off until someone turns them on", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-06-03T10:00:00+02:00") })
  await page.goto("/")
  await expect(page.getByTestId("invitation-card")).toHaveCount(0)
  await page.getByRole("tab", { name: "Customize" }).click()
  await expect(page.getByRole("switch", { name: "Invitations on" })).not.toBeChecked()
  await expect(page.getByTestId("invitation-notify-note")).toContainText("while Pansies is open or was used recently")
  const copy = await page.getByTestId("gentle-invitations").innerText()
  expect(copy.toLowerCase()).not.toMatch(/missed|streak|overdue|urgent/)
})

test("several invitations can be added, shown, snoozed, let go, and removed", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-06-03T10:00:00+02:00") })
  await page.goto("/")
  await page.getByRole("tab", { name: "Customize" }).click()
  await page.getByRole("switch", { name: "Invitations on" }).click()
  await page.getByRole("button", { name: "Add an invitation" }).focus()
  await page.keyboard.press("Enter")
  await expect(page.getByTestId("invitation-row").getByRole("textbox", { name: "Time", exact: true })).toBeFocused()

  await fillRow(page, 0, "09:00", "Morning light, if you want it.")
  await page.getByRole("button", { name: "Add an invitation" }).click()
  await fillRow(page, 1, "11:00", "A later pause, only if it suits you.")
  await page.getByRole("button", { name: "Add an invitation" }).click()
  await fillRow(page, 2, "15:00", "Afternoon is open, no need to fill it.")

  await page.getByRole("tab", { name: /Morning Check-In/ }).click()
  await expect(page.getByTestId("invitation-card")).toHaveCount(1)
  await expect(page.getByTestId("invitation-card")).toContainText("Morning light, if you want it.")

  await page.getByRole("button", { name: "Submit Morning Check-In" }).click()
  await expect(page.getByText("Morning check-in saved")).toBeVisible()
  await expect(page.getByTestId("invitation-card")).toHaveCount(0)

  await page.clock.fastForward("01:05:00")
  const later = page.getByTestId("invitation-card").filter({ hasText: "A later pause, only if it suits you." })
  await expect(later).toBeVisible()
  await expect(page.getByTestId("invitation-card")).toHaveCount(1)

  await later.getByRole("button", { name: "Snooze an hour" }).click()
  await expect(page.getByTestId("invitation-card")).toHaveCount(0)
  await page.clock.fastForward("00:30:00")
  await expect(page.getByTestId("invitation-card")).toHaveCount(0)
  await page.clock.fastForward("00:35:00")
  await expect(later).toBeVisible()

  await later.getByRole("button", { name: "Let go for today" }).click()
  await expect(page.getByTestId("invitation-card")).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId("invitation-card")).toHaveCount(0)

  await page.getByRole("tab", { name: "Customize" }).click()
  page.once("dialog", (dialog) => {
    expect(dialog.message()).toContain("You can add another any time.")
    return dialog.accept()
  })
  await page.getByRole("button", { name: "Remove invitation: Afternoon is open, no need to fill it." }).click()
  await expect(page.getByTestId("invitation-row")).toHaveCount(2)

  await page.getByRole("switch", { name: "Invitations on" }).click()
  await page.clock.fastForward("04:00:00")
  await page.getByRole("tab", { name: /Morning Check-In/ }).click()
  await expect(page.getByTestId("invitation-card")).toHaveCount(0)
})

test("the invitation card fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.install({ time: new Date("2026-06-03T10:00:00+02:00") })
  await page.goto("/")
  await page.getByRole("button", { name: "More" }).click()
  await page.getByRole("tab", { name: "Customize" }).click()
  await page.getByRole("switch", { name: "Invitations on" }).click()
  await page.getByRole("button", { name: "Add an invitation" }).click()
  await fillRow(page, 0, "09:00", "A small note, if it feels easy.")
  const overflowEditor = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflowEditor).toBeLessThanOrEqual(0)

  await page.getByRole("tab", { name: /Morning Check-In/ }).click()
  await expect(page.getByTestId("invitation-card")).toContainText("A small note, if it feels easy.")
  const overflowCard = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflowCard).toBeLessThanOrEqual(0)
  await page.getByRole("button", { name: "Let go for today" }).focus()
  await page.keyboard.press("Enter")
  await expect(page.getByTestId("invitation-card")).toHaveCount(0)
})

async function fillRow(page: Page, index: number, time: string, words: string) {
  const row = page.getByTestId("invitation-row").nth(index)
  await row.getByRole("textbox", { name: "Time", exact: true }).fill(time)
  await row.getByRole("combobox", { name: "Words" }).click()
  await page.getByRole("option", { name: "Your own words" }).click()
  await row.getByLabel("Your words").fill(words)
}
