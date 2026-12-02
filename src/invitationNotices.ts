// Local notices only. No push server.
// Permission is requested by the caller, and only after an explicit opt-in.
// TimestampTrigger / showTrigger is used when this browser actually has it.
// Otherwise a notice can appear only while this page is open or was used recently.

import {
  markNotified,
  noticeInstant,
  noticeTag,
  noticesToSend,
  scheduledNotices,
  type DueInvitation,
  type InvitationsConfig,
  type ScheduledNotice,
} from "./invitations"

let scheduledSignature = ""

export interface NoticePlan {
  immediate: DueInvitation[]
  scheduled: ScheduledNotice[]
}

export function triggerConstructor(host: object): (new (timestamp: number) => object) | null {
  const value = Reflect.get(host, "TimestampTrigger")
  if (!isTriggerConstructor(value)) return null
  return value
}

export async function askNotificationPermission(host: object = window): Promise<NotificationPermission | "unsupported"> {
  const api = notificationApi(host)
  if (!api || !api.requestPermission) return "unsupported"
  if (api.permission === "granted" || api.permission === "denied") return api.permission
  try {
    return await api.requestPermission()
  } catch {
    return "denied"
  }
}

export function noticePlan(
  config: InvitationsConfig,
  due: readonly DueInvitation[],
  now: Date,
  timeZone: string,
  permission: NotificationPermission | "unsupported",
  loggedAt: readonly Date[] = [],
): NoticePlan {
  if (!config.enabled || permission !== "granted") return { immediate: [], scheduled: [] }
  return {
    immediate: noticesToSend(config, due, now),
    scheduled: scheduledNotices(config, now, timeZone, loggedAt),
  }
}

export function splitDelivered<T extends { tag: string }>(items: readonly T[], knownTags: ReadonlySet<string>): { show: T[]; seen: T[] } {
  const show: T[] = []
  const seen: T[] = []
  for (const item of items) {
    if (knownTags.has(item.tag)) seen.push(item)
    else show.push(item)
  }
  return { show, seen }
}

export async function publishNotices(
  config: InvitationsConfig,
  due: readonly DueInvitation[],
  now: Date,
  timeZone: string,
  loggedAt: readonly Date[] = [],
): Promise<void> {
  try {
    const permission = currentPermission()
    const plan = noticePlan(config, due, now, timeZone, permission, loggedAt)
    if (permission === "granted" && plan.immediate.length > 0) {
      const known = await knownTags()
      const tagged = plan.immediate.map((item) => ({
        item,
        tag: noticeTag(item.invitation.id, noticeInstant(item.dueAt, config.quiet[item.invitation.id])),
      }))
      const split = splitDelivered(tagged, known)
      const ids = [...split.seen, ...split.show].map((entry) => entry.item.invitation.id)
      markNotified(ids, now)
      for (const entry of split.show) await showNow(entry.item.message, entry.tag)
    }
    await syncTriggers(plan.scheduled)
  } catch (error) {
    console.error("Invitation notice skipped", error)
  }
}

export function resetNoticeSchedule(): void {
  scheduledSignature = ""
}

async function syncTriggers(plan: ScheduledNotice[]): Promise<void> {
  if (!("serviceWorker" in navigator)) return
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return
  const signature = JSON.stringify(plan.map((item) => [item.tag, item.at.getTime(), item.message]))
  if (signature === scheduledSignature) return
  await closePending(reg)
  const Trigger = triggerConstructor(window)
  if (Trigger) {
    for (const item of plan) {
      const options = withTrigger({ body: item.message, tag: item.tag }, new Trigger(item.at.getTime()))
      try {
        await reg.showNotification("Pansies", options)
      } catch {
        // This browser noticed the trigger and declined to keep it.
      }
    }
  }
  scheduledSignature = signature
}

async function showNow(message: string, tag: string): Promise<void> {
  const options: NotificationOptions = { body: message, tag }
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg) {
        await reg.showNotification("Pansies", options)
        return
      }
    }
  } catch {
    // The page notification is the other local path.
  }
  try {
    new Notification("Pansies", options)
  } catch {
    // The quiet card still shows.
  }
}

async function knownTags(): Promise<Set<string>> {
  const tags = new Set<string>()
  if (!("serviceWorker" in navigator)) return tags
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return tags
  for (const note of await listNotices(reg, true)) tags.add(note.tag)
  return tags
}

async function closePending(reg: ServiceWorkerRegistration): Promise<void> {
  const shown = new Set<string>()
  for (const note of await listNotices(reg, false)) shown.add(note.tag)
  for (const note of await listNotices(reg, true)) {
    if (!note.tag.startsWith("pansies-")) continue
    if (shown.has(note.tag)) continue
    note.close()
  }
}

interface ListedNotice {
  tag: string
  close: () => void
}

async function listNotices(reg: ServiceWorkerRegistration, includeTriggered: boolean): Promise<ListedNotice[]> {
  const getter = Reflect.get(reg, "getNotifications")
  if (typeof getter !== "function") return []
  const args: object[] = includeTriggered ? [{ includeTriggered: true }] : []
  const result: unknown = await Reflect.apply(getter, reg, args)
  if (!Array.isArray(result)) return []
  const notes: ListedNotice[] = []
  for (const entry of result) {
    if (typeof entry !== "object" || entry === null) continue
    const tag = Reflect.get(entry, "tag")
    const close = Reflect.get(entry, "close")
    if (typeof tag !== "string" || typeof close !== "function") continue
    notes.push({
      tag,
      close: () => {
        Reflect.apply(close, entry, [])
      },
    })
  }
  return notes
}

function withTrigger(base: NotificationOptions, trigger: object): NotificationOptions {
  const options: NotificationOptions = { ...base }
  Reflect.set(options, "showTrigger", trigger)
  return options
}

function currentPermission(): NotificationPermission | "unsupported" {
  const api = notificationApi(window)
  if (!api) return "unsupported"
  if (api.permission === "granted" || api.permission === "denied" || api.permission === "default") return api.permission
  return "unsupported"
}

interface NoticeApi {
  permission: NotificationPermission
  requestPermission?: () => Promise<NotificationPermission>
}

function notificationApi(host: object): NoticeApi | null {
  const value = Reflect.get(host, "Notification")
  if (typeof value !== "function" && (typeof value !== "object" || value === null)) return null
  const permission = permissionOf(Reflect.get(value, "permission"))
  if (!permission) return null
  const request = Reflect.get(value, "requestPermission")
  return {
    permission,
    requestPermission: typeof request === "function" ? () => callPermission(request, value) : undefined,
  }
}

function callPermission(request: Function, target: object): Promise<NotificationPermission> {
  const result: unknown = Reflect.apply(request, target, [])
  if (result instanceof Promise) {
    return result.then((item: unknown) => permissionOf(item) ?? "denied")
  }
  return Promise.resolve(permissionOf(result) ?? "denied")
}

function permissionOf(value: unknown): NotificationPermission | null {
  if (value === "granted" || value === "denied" || value === "default") return value
  return null
}

function isTriggerConstructor(value: unknown): value is new (timestamp: number) => object {
  return typeof value === "function"
}
