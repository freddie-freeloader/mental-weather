// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { addCoffeeEvent } from "./coffee"
import {
  DEFAULT_INVITATION_MESSAGE,
  INVITATION_PRESETS,
  collectLoggedInstants,
  createInvitation,
  defaultInvitations,
  dueInvitations,
  invitationMessage,
  loadInvitations,
  noticeTag,
  noticesToSend,
  rememberNote,
  sanitizeInvitations,
  saveInvitationList,
  saveInvitations,
  scheduledNotices,
  shouldNotify,
  snoozeInvitation,
  type Invitation,
  type InvitationsConfig,
  type QuietMark,
} from "./invitations"
import { exportAll, importAll, listDays } from "./storage"
import { wallInstant } from "./zonedTime"
import { addWasserGlass } from "./wasser"

const ZONE = "Europe/Berlin"

beforeEach(() => localStorage.clear())

function invitation(patch: Partial<Invitation> & { id: string }): Invitation {
  return {
    id: patch.id,
    time: patch.time ?? "09:00",
    days: patch.days ?? [0, 1, 2, 3, 4, 5, 6],
    message: patch.message ?? "",
    enabled: patch.enabled ?? true,
    notify: patch.notify ?? false,
  }
}

function quiet(partial: Partial<QuietMark> = {}): QuietMark {
  return {
    letGoOn: partial.letGoOn ?? "",
    snoozeUntil: partial.snoozeUntil ?? "",
    lastNotifiedAt: partial.lastNotifiedAt ?? "",
  }
}

function config(items: Invitation[], extra: Partial<InvitationsConfig> = {}): InvitationsConfig {
  return {
    enabled: extra.enabled ?? true,
    items,
    quiet: extra.quiet ?? {},
  }
}

function manyInvitations(prefix: string): Invitation[] {
  const items: Invitation[] = []
  for (let index = 0; index < 40; index += 1) {
    items.push(invitation({ id: `${prefix}-${index}`, message: "word ".repeat(80), time: "08:00" }))
  }
  return items
}

function partKeys(): string[] {
  return Object.keys(localStorage).filter((key) => key.startsWith("mental-weather:invitations_part_"))
}

function dueIds(stored: InvitationsConfig, iso: string, logged: Date[] = []): string[] {
  return dueInvitations(stored, new Date(iso), ZONE, logged).map((item) => item.invitation.id)
}

describe("invitation schedule", () => {
  const daily = invitation({ id: "morning" })

  it("stays off until invitations are turned on", () => {
    expect(defaultInvitations().enabled).toBe(false)
    expect(loadInvitations()).toEqual(defaultInvitations())
    expect(dueIds(config([daily], { enabled: false }), "2026-06-03T08:00:00.000Z")).toEqual([])
    expect(dueIds(config([invitation({ id: "paused", enabled: false })]), "2026-06-03T08:00:00.000Z")).toEqual([])
  })

  it("uses the gentle default line and keeps preset copy free of pressure", () => {
    expect(invitationMessage(invitation({ id: "a", message: "  " }))).toBe(DEFAULT_INVITATION_MESSAGE)
    expect(invitationMessage(invitation({ id: "a", message: "A small note, if you want." }))).toBe("A small note, if you want.")
    const copy = [DEFAULT_INVITATION_MESSAGE, ...INVITATION_PRESETS].join(" ").toLowerCase()
    expect(copy).not.toMatch(/missed|streak|overdue|urgent|don't forget|you haven't/)
  })

  it("is due only after today's local time, and only on chosen days", () => {
    const stored = config([daily, invitation({ id: "later", time: "15:00" }), invitation({ id: "monday", time: "09:00", days: [1] })])
    // Wednesday 3 June 2026, 08:59 and 10:00 Berlin (CEST, UTC+2).
    expect(dueIds(stored, "2026-06-03T06:59:00.000Z")).toEqual([])
    expect(dueIds(stored, "2026-06-03T07:00:00.000Z")).toEqual(["morning"])
    expect(dueIds(stored, "2026-06-03T08:00:00.000Z")).toEqual(["morning"])
    expect(dueIds(stored, "2026-06-03T13:00:00.000Z")).toEqual(["morning", "later"])
    // Monday 1 June 2026 10:00 Berlin.
    expect(dueIds(config([invitation({ id: "monday", days: [1] })]), "2026-06-01T08:00:00.000Z")).toEqual(["monday"])
    expect(dueIds(config([invitation({ id: "monday", days: [1] })]), "2026-06-03T08:00:00.000Z")).toEqual([])
    expect(dueIds(config([invitation({ id: "none", days: [] })]), "2026-06-03T08:00:00.000Z")).toEqual([])
  })

  it("lets an invitation go for today and can snooze it for an hour", () => {
    const stored = config([daily], { quiet: { morning: quiet({ letGoOn: "2026-06-03" }) } })
    expect(dueIds(stored, "2026-06-03T08:00:00.000Z")).toEqual([])
    expect(dueIds(stored, "2026-06-04T08:00:00.000Z")).toEqual(["morning"])

    const snoozed = config([daily], {
      quiet: { morning: quiet({ snoozeUntil: "2026-06-03T09:00:00.000Z" }) },
    })
    expect(dueIds(snoozed, "2026-06-03T08:30:00.000Z")).toEqual([])
    expect(dueIds(snoozed, "2026-06-03T09:00:00.000Z")).toEqual(["morning"])
    expect(dueIds(snoozed, "2026-06-04T08:00:00.000Z")).toEqual(["morning"])
  })

  it("does not ask again after a snooze that crossed midnight", () => {
    // Friday 23:00 Berlin, snoozed until Saturday 00:30.
    const stored = config([invitation({ id: "late", time: "23:00" })], {
      quiet: { late: quiet({ snoozeUntil: "2026-01-16T23:30:00.000Z" }) },
    })
    expect(dueIds(stored, "2026-01-16T23:20:00.000Z")).toEqual([])
    expect(dueIds(stored, "2026-01-16T23:40:00.000Z")).toEqual(["late"])
    expect(dueIds(stored, "2026-01-17T03:00:00.000Z")).toEqual([])
    const letGo = config([invitation({ id: "late", time: "23:00" })], {
      quiet: { late: quiet({ letGoOn: "2026-01-16", snoozeUntil: "2026-01-16T23:30:00.000Z" }) },
    })
    expect(dueIds(letGo, "2026-01-16T23:40:00.000Z")).toEqual([])
  })

  it("stays quiet once something was logged at or after the invitation time", () => {
    const stored = config([daily])
    const dueAt = new Date("2026-06-03T07:00:00.000Z")
    const now = "2026-06-03T10:00:00.000Z"
    expect(dueIds(stored, now, [new Date(dueAt.getTime() - 60_000)])).toEqual(["morning"])
    expect(dueIds(stored, now, [dueAt])).toEqual([])
    expect(dueIds(stored, now, [new Date("2026-06-03T07:30:00.000Z")])).toEqual([])
    expect(dueIds(config([daily, invitation({ id: "later", time: "15:00" })]), "2026-06-03T14:00:00.000Z", [new Date("2026-06-03T08:00:00.000Z")])).toEqual(["later"])
  })

  it("reads Berlin wall times across the spring gap, the fall overlap, and the date line", () => {
    expect(wallInstant("2026-03-29", "01:30", ZONE)?.toISOString()).toBe("2026-03-29T00:30:00.000Z")
    expect(wallInstant("2026-03-29", "02:30", ZONE)?.toISOString()).toBe("2026-03-29T01:00:00.000Z")
    expect(wallInstant("2026-03-29", "03:30", ZONE)?.toISOString()).toBe("2026-03-29T01:30:00.000Z")
    expect(wallInstant("2026-10-25", "02:30", ZONE)?.toISOString()).toBe("2026-10-25T00:30:00.000Z")
    expect(wallInstant("2026-01-16", "09:00", ZONE)?.toISOString()).toBe("2026-01-16T08:00:00.000Z")
    expect(wallInstant("2026-06-03", "09:00", ZONE)?.toISOString()).toBe("2026-06-03T07:00:00.000Z")

    const gap = config([invitation({ id: "gap", time: "02:30", days: [0] })])
    expect(dueIds(gap, "2026-03-29T00:59:00.000Z")).toEqual([])
    expect(dueIds(gap, "2026-03-29T01:00:00.000Z")).toEqual(["gap"])
    expect(dueIds(gap, "2026-03-29T01:05:00.000Z", [new Date("2026-03-29T00:30:00.000Z")])).toEqual(["gap"])
    expect(dueIds(gap, "2026-03-29T01:05:00.000Z", [new Date("2026-03-29T01:01:00.000Z")])).toEqual([])

    const overlap = config([invitation({ id: "back", time: "02:30", days: [0] })])
    expect(dueIds(overlap, "2026-10-25T00:15:00.000Z")).toEqual([])
    expect(dueIds(overlap, "2026-10-25T00:30:00.000Z")).toEqual(["back"])
    // 02:15 the second time the clock shows it. The first 02:30 already happened.
    expect(dueIds(overlap, "2026-10-25T01:15:00.000Z")).toEqual(["back"])

    // 23:30 UTC on the 15th is 00:30 on Friday the 16th in Berlin.
    const early = config([
      invitation({ id: "friday", time: "00:15", days: [5] }),
      invitation({ id: "thursday", time: "00:15", days: [4] }),
      invitation({ id: "later", time: "01:00", days: [5] }),
    ])
    expect(dueIds(early, "2026-01-15T23:30:00.000Z")).toEqual(["friday"])
    const fridayDue = dueInvitations(early, new Date("2026-01-15T23:30:00.000Z"), ZONE, [])
    expect(fridayDue[0]?.dueAt.toISOString()).toBe("2026-01-15T23:15:00.000Z")
    expect(dueIds(early, "2026-01-15T23:30:00.000Z", [new Date("2026-01-15T23:00:00.000Z")])).toEqual(["friday"])
    expect(dueIds(early, "2026-01-15T23:30:00.000Z", [new Date("2026-01-15T23:20:00.000Z")])).toEqual([])
  })

  it("sends a phone note once, and again only after a snooze has passed", () => {
    const item = invitation({ id: "morning", notify: true })
    const dueAt = new Date("2026-06-03T07:00:00.000Z")
    const now = new Date("2026-06-03T08:00:00.000Z")
    const due = dueInvitations(config([item]), now, ZONE, [])
    expect(noticesToSend(config([item]), due, now).map((entry) => entry.invitation.id)).toEqual(["morning"])
    const quietDue = dueInvitations(config([invitation({ id: "morning", notify: false })]), now, ZONE, [])
    expect(noticesToSend(config([invitation({ id: "morning", notify: false })]), quietDue, now)).toEqual([])
    expect(shouldNotify(undefined, dueAt, now)).toBe(true)
    expect(shouldNotify(quiet({ lastNotifiedAt: now.toISOString() }), dueAt, now)).toBe(false)
    const snoozeUntil = "2026-06-03T09:00:00.000Z"
    expect(shouldNotify(quiet({ lastNotifiedAt: now.toISOString(), snoozeUntil }), dueAt, now)).toBe(false)
    expect(shouldNotify(quiet({ lastNotifiedAt: now.toISOString(), snoozeUntil }), dueAt, new Date(snoozeUntil))).toBe(true)
  })

  it("schedules the next future day and skips a day that was let go", () => {
    const item = invitation({ id: "morning", notify: true })
    const letGo = config([item], { quiet: { morning: quiet({ letGoOn: "2026-06-03" }) } })
    expect(scheduledNotices(letGo, new Date("2026-06-03T06:00:00.000Z"), ZONE).map((entry) => entry.at.toISOString())).toEqual([
      "2026-06-04T07:00:00.000Z",
    ])
    expect(scheduledNotices(config([item]), new Date("2026-06-03T06:00:00.000Z"), ZONE).map((entry) => entry.at.toISOString())).toEqual([
      "2026-06-03T07:00:00.000Z",
    ])
    expect(scheduledNotices(config([invitation({ id: "morning", notify: false })]), new Date("2026-06-03T06:00:00.000Z"), ZONE)).toEqual([])
    const snoozeAt = new Date("2026-06-03T09:00:00.000Z")
    const snoozed = config([item], { quiet: { morning: quiet({ snoozeUntil: snoozeAt.toISOString() }) } })
    const tags = scheduledNotices(snoozed, new Date("2026-06-03T08:00:00.000Z"), ZONE).map((entry) => entry.tag)
    expect(tags).toContain(noticeTag("morning", snoozeAt))
    const afterLog = scheduledNotices(snoozed, new Date("2026-06-03T08:00:00.000Z"), ZONE, [new Date("2026-06-03T08:30:00.000Z")])
    expect(afterLog.map((entry) => entry.tag)).not.toContain(noticeTag("morning", snoozeAt))
    expect(afterLog.map((entry) => entry.at.toISOString())).toContain("2026-06-04T07:00:00.000Z")
  })
})

describe("invitation storage and backup", () => {
  it("round-trips invitations, including a snooze, and keeps old backups working", () => {
    const stored = config([invitation({ id: "morning", message: "Hello, if you want.", notify: true })], {
      quiet: { morning: quiet({ snoozeUntil: "2026-06-03T09:00:00.000Z", letGoOn: "2026-06-02" }) },
    })
    saveInvitations(stored)
    const exported = exportAll()
    expect(exported.invitations).toEqual(stored)
    expect(Object.keys(exported.entries).some((key) => key.startsWith("invitations"))).toBe(false)
    const json = JSON.stringify(exported)
    localStorage.clear()
    expect(importAll(json)).toBe(0)
    expect(loadInvitations()).toEqual(stored)

    const old = JSON.stringify({
      app: "mental-weather",
      entries: { "morning_2025-01-01": { notes: "kept" } },
      settings: { medicationName: "Lithium" },
    })
    expect(importAll(old)).toBe(1)
    expect(loadInvitations()).toEqual(stored)
    expect(listDays("morning")).toEqual([{ date: "2025-01-01", data: { notes: "kept" } }])

    localStorage.clear()
    expect(importAll(old)).toBe(1)
    expect(loadInvitations()).toEqual(defaultInvitations())
    expect(() => importAll('{"app":"mental-weather","entries":{}}')).not.toThrow()
  })

  it("drops unsafe invitation data and does not turn notices on by accident", () => {
    const parsed = sanitizeInvitations({
      enabled: "yes",
      items: [
        { id: "bad", time: "25:00", days: [1], message: "no", enabled: true, notify: true },
        { id: "ok", time: "10:15", days: [1, 1, 9, 3], message: "  hi", enabled: "yes", notify: "yes" },
        { id: "__proto__", time: "10:00", days: [1], message: "no", enabled: true, notify: true },
      ],
      quiet: { ok: { letGoOn: "2026-06-03" }, "__proto__": { letGoOn: "2026-06-03" } },
    })
    expect(parsed.enabled).toBe(false)
    expect(parsed.items.map((item) => item.id)).toEqual(["ok"])
    expect(parsed.items[0]).toMatchObject({ time: "10:15", days: [1, 3], notify: false, enabled: true, message: "  hi" })
    expect(parsed.quiet.ok?.letGoOn).toBe("2026-06-03")
    expect(Object.prototype).not.toHaveProperty("letGoOn")
  })

  it("stores as many invitations as asked, past the single-entry size limit", () => {
    const items: Invitation[] = []
    for (let index = 0; index < 40; index += 1) {
      items.push(invitation({ id: `item-${index}`, message: "word ".repeat(80), time: "08:00" }))
    }
    saveInvitations(config(items))
    expect(loadInvitations().items).toHaveLength(40)
    expect(Object.keys(localStorage).some((key) => key.startsWith("mental-weather:invitations_part_"))).toBe(true)
    const json = JSON.stringify(exportAll())
    localStorage.clear()
    importAll(json)
    expect(loadInvitations().items).toHaveLength(40)
    expect(loadInvitations().items[39]?.id).toBe("item-39")
  })

  it("treats coffee, water, and a saved check-in as logged times", () => {
    const when = new Date("2026-06-03T07:30:00.000Z")
    addCoffeeEvent(when)
    addWasserGlass(new Date("2026-06-03T07:40:00.000Z"))
    rememberNote(when)
    const logged = collectLoggedInstants(when)
    expect(logged.map((stamp) => stamp.toISOString())).toEqual([
      "2026-06-03T07:30:00.000Z",
      "2026-06-03T07:40:00.000Z",
    ])
    const stored = config([invitation({ id: "morning" })])
    expect(dueInvitations(stored, new Date("2026-06-03T08:00:00.000Z"), ZONE, collectLoggedInstants(when))).toEqual([])
  })

  it("snoozes from storage and ignores a broken saved document", () => {
    saveInvitations(config([invitation({ id: "morning" })]))
    snoozeInvitation("morning", new Date("2026-06-03T09:00:00.000Z"))
    expect(loadInvitations().quiet.morning?.snoozeUntil).toBe("2026-06-03T09:00:00.000Z")
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    localStorage.setItem("mental-weather:invitations", "{nope")
    expect(loadInvitations()).toEqual(defaultInvitations())
    spy.mockRestore()
  })

  it("includes a log from the previous local day", () => {
    const now = new Date(2026, 0, 17, 0, 20, 0)
    const loggedAt = new Date(2026, 0, 16, 23, 30, 0)
    addWasserGlass(loggedAt)
    expect(collectLoggedInstants(now).some((stamp) => stamp.getTime() === loggedAt.getTime())).toBe(true)
  })

  it("keeps a quiet mark when the editor saves words", () => {
    const item = invitation({ id: "morning", message: "before" })
    saveInvitations(config([item], { quiet: { morning: quiet({ lastNotifiedAt: "2026-06-03T08:00:00.000Z" }) } }))
    expect(saveInvitationList(true, [{ ...item, message: "after" }])).toBe(true)
    const saved = loadInvitations()
    expect(saved.items[0]?.message).toBe("after")
    expect(saved.quiet.morning?.lastNotifiedAt).toBe("2026-06-03T08:00:00.000Z")
    expect(saveInvitationList(true, [])).toBe(true)
    expect(loadInvitations().quiet.morning).toBeUndefined()
  })

  it("keeps the previous invitations when a later chunk write fails", () => {
    const first = manyInvitations("item")
    expect(saveInvitations(config(first))).toBe(true)
    const before = partKeys()
    expect(before.length).toBeGreaterThan(1)
    const errors = vi.spyOn(console, "error").mockImplementation(() => {})
    let fresh = 0
    const original = Storage.prototype.setItem
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.startsWith("mental-weather:invitations_part_") && !before.includes(key)) {
        fresh += 1
        if (fresh >= 2) throw new Error("full")
      }
      original.call(this, key, value)
    })
    expect(saveInvitations(config(manyInvitations("other")))).toBe(false)
    spy.mockRestore()
    errors.mockRestore()
    expect(partKeys().sort()).toEqual([...before].sort())
    expect(loadInvitations().items.map((item) => item.id)).toEqual(first.map((item) => item.id))
  })

  it("keeps chunked invitations when a small save cannot replace the manifest", () => {
    const first = manyInvitations("item")
    expect(saveInvitations(config(first))).toBe(true)
    const before = partKeys()
    const errors = vi.spyOn(console, "error").mockImplementation(() => {})
    const original = Storage.prototype.setItem
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === "mental-weather:invitations") throw new Error("full")
      original.call(this, key, value)
    })
    expect(saveInvitations(config([invitation({ id: "small" })]))).toBe(false)
    spy.mockRestore()
    errors.mockRestore()
    expect(partKeys().sort()).toEqual([...before].sort())
    expect(loadInvitations().items.map((item) => item.id)).toEqual(first.map((item) => item.id))
  })

  it("still reads invitations saved before chunk generations", () => {
    const record = {
      item: invitation({ id: "kept", message: "hello" }),
      quiet: quiet({ letGoOn: "2026-06-02" }),
    }
    localStorage.setItem(
      "mental-weather:invitations_part_1",
      JSON.stringify({ version: "1.0.0", data: { records: [record] } }),
    )
    localStorage.setItem(
      "mental-weather:invitations",
      JSON.stringify({ version: "1.0.0", data: { enabled: true, items: [], quiet: {}, parts: 1 } }),
    )
    const loaded = loadInvitations()
    expect(loaded.enabled).toBe(true)
    expect(loaded.items.map((item) => item.id)).toEqual(["kept"])
    expect(loaded.quiet.kept?.letGoOn).toBe("2026-06-02")
  })

  it("gives a new invitation every day and leaves notices off", () => {
    const item = createInvitation()
    expect(item.notify).toBe(false)
    expect(item.enabled).toBe(true)
    expect(item.days).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(item.time).toBe("09:00")
    expect(createInvitation().id).not.toBe(item.id)
  })
})
