import { expect, test, type Page } from "@playwright/test"

test.use({ timezoneId: "UTC" })

const QUICKNET = {
  public_key:
    "83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a",
  period: 3,
  genesis_time: 1692803367,
  hash: "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971",
  groupHash: "f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e",
  schemeID: "bls-unchained-g1-rfc9380",
  metadata: { beaconID: "quicknet" },
}

const OPEN_ROUND = "29194612"
const BEACON = {
  round: 29194612,
  randomness: "e3f4543801263a5e7ce7c3dd8348574b5995aef815a2aee669b4ec0c923d4cbb",
  signature: "b7ac734730329c7db81ab8b03f0badb5b0864e10831fb3bf70774a48be3acaa8eaab266f95538ae33deacbee4164283c",
}

const LETTER = "Dear future me, the thyme was kind."

async function mockDrand(page: Page, openable: boolean) {
  await page.route("**/api.drand.sh/**", async (route) => {
    const url = route.request().url()
    if (url.includes("/info")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(QUICKNET) })
      return
    }
    if (openable && url.includes(`/public/${OPEN_ROUND}`)) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(BEACON) })
      return
    }
    await route.fulfill({ status: 503, contentType: "text/plain", body: "unavailable" })
  })
}

async function openLetters(page: Page) {
  const tab = page.getByRole("tab", { name: "Letters" })
  if (!(await tab.isVisible())) {
    await page.getByRole("button", { name: "More" }).click()
  }
  await tab.click()
  await expect(page.getByRole("heading", { name: "A letter to future you" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Future me" })).toHaveAttribute("aria-pressed", "true")
}

async function sealLetter(page: Page, text: string) {
  await page.getByTestId("letter-body").fill(text)
  await page.getByTestId("seal-letter").click()
  await expect(page.getByTestId("letter-status")).toContainText("Sealed")
  await expect(page.getByTestId("sealed-letter")).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-06-01T15:00:00.000Z") })
  await page.addInitScript(() => {
    localStorage.setItem("ophelia-pansies-seen-welcome", "1")
    const entry = (mood: number, note: string) =>
      JSON.stringify({
        version: "1.0.0",
        data: { averageMood: mood, averageEnergy: mood, notes: note },
      })
    localStorage.setItem("mental-weather:evening_2026-06-01", entry(2, "quiet rain"))
    localStorage.setItem("mental-weather:evening_2026-06-02", entry(4, "lighter hour"))
  })
})

test("seals a letter, keeps it locked, then opens it when the day arrives", async ({ page }) => {
  await mockDrand(page, true)
  await page.goto("/")
  await openLetters(page)

  await page.getByRole("button", { name: "Next week" }).focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("button", { name: "Next week" })).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: "Tomorrow morning" }).click()
  await expect(page.getByTestId("open-summary")).toContainText("Opens")

  await page.getByRole("checkbox", { name: /Include today's check-in/ }).check()
  await sealLetter(page, LETTER)

  const envelope = page.getByTestId("sealed-letter")
  await expect(envelope).toContainText("Sealed")
  await expect(envelope).toContainText("June")
  await expect(envelope).not.toContainText(LETTER)
  await expect(envelope.getByRole("button", { name: "Open" })).toHaveCount(0)

  const stored = await page.evaluate(() => localStorage.getItem("mental-weather:letters"))
  expect(stored).toContain('"tlock"')
  expect(stored).toContain('"state":"sealed"')
  expect(stored).not.toContain(LETTER)
  expect(stored).not.toContain("quiet rain")

  await page.clock.setFixedTime(new Date("2026-06-02T08:05:00.000Z"))
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")))
  await page.getByRole("tab", { name: /Morning Check-In/ }).click()

  await expect(page.getByTestId("waiting-letter")).toContainText("A letter from past you is waiting.")
  await page.getByRole("button", { name: "Read it" }).click()
  await expect(page.getByTestId("letter-paper")).toContainText(LETTER)
  await expect(page.getByTestId("snapshot-compare")).toContainText("quiet rain")
  await expect(page.getByTestId("snapshot-compare")).toContainText("lighter hour")
  await expect(page.getByTestId("snapshot-compare")).toContainText("Then")
  await expect(page.getByTestId("snapshot-compare")).toContainText("Today")
  await expect(page.getByTestId("sealed-letter")).toHaveCount(0)

  await page.getByRole("button", { name: "Delete" }).click()
  await page.clock.runFor(50)
  const dialog = page.getByRole("dialog", { name: "Delete this letter?" })
  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "Keep it" }).click()
  await expect(page.getByTestId("letter-paper")).toContainText(LETTER)

  await page.getByRole("button", { name: "Delete" }).click()
  await page.clock.runFor(50)
  await dialog.getByRole("button", { name: "Delete" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByTestId("opened-letter")).toHaveCount(0)
  await expect(page.getByText(LETTER)).toHaveCount(0)
})

test("shows a calm notice when drand cannot open the letter", async ({ page }) => {
  await mockDrand(page, false)
  await page.goto("/")
  await openLetters(page)
  await sealLetter(page, LETTER)

  await page.clock.setFixedTime(new Date("2026-06-02T08:05:00.000Z"))
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")))
  await page.getByRole("button", { name: "Open" }).click()

  await expect(page.getByTestId("open-status")).toContainText("can't open right now")
  await expect(page.getByTestId("sealed-letter")).toBeVisible()
  await expect(page.getByText(LETTER)).toHaveCount(0)
})

test("a loved letter stays in the link until its day", async ({ page }) => {
  await mockDrand(page, true)
  await page.goto("/")
  await openLetters(page)
  await page.getByTestId("letter-for-loved").click()
  await page.locator("#loved-name").fill("Ada")
  const words = "Ada, the thyme was kind."
  await page.getByTestId("letter-body").fill(words)
  await page.getByTestId("seal-letter").click()
  await expect(page.getByTestId("loved-offer")).toBeVisible()
  await expect(page.getByTestId("sealed-letter")).toHaveCount(0)
  const link = await page.getByTestId("loved-link").inputValue()
  expect(link).toContain("#loved.")
  expect(link).not.toContain(words)

  const recipient = await page.context().newPage()
  await recipient.clock.install({ time: new Date("2026-06-01T15:00:00.000Z") })
  await mockDrand(recipient, true)
  const leaked: string[] = []
  recipient.on("request", (request) => {
    if (request.url().includes("thyme")) leaked.push(request.url())
  })
  await recipient.goto(link)
  await expect(recipient.getByRole("heading", { name: "For Ada" })).toBeVisible()
  await expect(recipient.getByTestId("shared-waiting")).toContainText("opens on")
  await expect(recipient.getByText(words)).toHaveCount(0)
  expect(leaked).toEqual([])

  await recipient.clock.setFixedTime(new Date("2026-06-02T08:05:00.000Z"))
  await recipient.evaluate(() => document.dispatchEvent(new Event("visibilitychange")))
  await expect(recipient.getByText(words)).toBeVisible()
  await recipient.getByTestId("keep-loved").click()
  await expect(recipient.getByTestId("keep-loved")).toHaveText("Kept on this device")
  const keys = await recipient.evaluate(() => Object.keys(localStorage))
  expect(keys.some((key) => key.startsWith("mental-weather:kept_"))).toBe(true)
  expect(keys.includes("mental-weather:letters")).toBe(false)
  await recipient.close()
})

test("letters fit a phone width and can be reached from the keyboard", async ({ page }) => {
  await mockDrand(page, true)
  await page.setViewportSize({ width: 375, height: 700 })
  await page.goto("/")
  await openLetters(page)
  await page.getByTestId("letter-body").focus()
  await page.keyboard.type("A small note.")
  await page.getByRole("button", { name: "In a month" }).focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("button", { name: "In a month" })).toHaveAttribute("aria-pressed", "true")
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
})
