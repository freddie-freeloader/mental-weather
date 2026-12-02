// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { dueInvitations, type Invitation, type InvitationsConfig } from "./invitations"
import { askNotificationPermission, noticePlan, resetNoticeSchedule, splitDelivered, triggerConstructor } from "./invitationNotices"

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

  it("drops the phone schedule when invitations are off or permission is missing", () => {
    const item: Invitation = {
      id: "morning",
      time: "09:00",
      days: [0, 1, 2, 3, 4, 5, 6],
      message: "",
      enabled: true,
      notify: true,
    }
    const stored: InvitationsConfig = { enabled: true, items: [item], quiet: {} }
    const now = new Date("2026-06-03T08:00:00.000Z")
    const due = dueInvitations(stored, now, "Europe/Berlin", [])
    expect(noticePlan(stored, due, now, "Europe/Berlin", "granted").scheduled.length).toBeGreaterThan(0)
    expect(noticePlan({ ...stored, enabled: false }, due, now, "Europe/Berlin", "granted")).toEqual({ immediate: [], scheduled: [] })
    expect(noticePlan(stored, due, now, "Europe/Berlin", "denied")).toEqual({ immediate: [], scheduled: [] })
    expect(noticePlan(stored, due, now, "Europe/Berlin", "default")).toEqual({ immediate: [], scheduled: [] })
  })

  it("skips an occurrence whose tag is already on the phone", () => {
    const split = splitDelivered(
      [
        { id: "seen", tag: "pansies-morning-1" },
        { id: "fresh", tag: "pansies-evening-2" },
      ],
      new Set(["pansies-morning-1"]),
    )
    expect(split.seen.map((entry) => entry.id)).toEqual(["seen"])
    expect(split.show.map((entry) => entry.id)).toEqual(["fresh"])
  })
})
