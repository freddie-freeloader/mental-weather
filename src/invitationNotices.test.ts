// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { askNotificationPermission, resetNoticeSchedule, triggerConstructor } from "./invitationNotices"

describe("invitation notices", () => {
  it("detects a trigger constructor only when the browser offers one", () => {
    expect(triggerConstructor({})).toBeNull()
    expect(triggerConstructor({ TimestampTrigger: "nope" })).toBeNull()
    function TimestampTrigger(this: { at: number }, timestamp: number) {
      this.at = timestamp
    }
    const found = triggerConstructor({ TimestampTrigger })
    expect(typeof found).toBe("function")
    if (!found) return
    const trigger = new found(1_700_000_000_000)
    expect(trigger).toEqual({ at: 1_700_000_000_000 })
  })

  it("asks only through the passed host and keeps a denial", async () => {
    let asked = 0
    const granted = await askNotificationPermission({
      Notification: {
        permission: "default",
        requestPermission: () => {
          asked += 1
          return Promise.resolve("granted")
        },
      },
    })
    expect(granted).toBe("granted")
    expect(asked).toBe(1)

    const denied = await askNotificationPermission({
      Notification: { permission: "denied", requestPermission: () => Promise.resolve("granted") },
    })
    expect(denied).toBe("denied")
    expect(asked).toBe(1)
    expect(await askNotificationPermission({})).toBe("unsupported")
    resetNoticeSchedule()
  })

  it("treats a failed permission prompt as a no", async () => {
    const result = await askNotificationPermission({
      Notification: {
        permission: "default",
        requestPermission: () => Promise.reject(new Error("blocked")),
      },
    })
    expect(result).toBe("denied")
  })
})
