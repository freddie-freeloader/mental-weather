// Local notices only. No push server.
// Permission is requested by the caller, and only after an explicit opt-in.
// TimestampTrigger / showTrigger is used when this browser actually has it.
// Otherwise a notice can appear only while this page is open or was used recently.

import {
  markNotified,
  scheduledNotices,
  noticesToSend,
  type DueInvitation,
  type InvitationsConfig,
  type ScheduledNotice,
} from "./invitations"

const LATER_PREFIX = "pansies-later-"
let scheduledSignature = ""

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

export async function publishNotices(
  config: InvitationsConfig,
  due: readonly DueInvitation[],
  now: Date,
  timeZone: string,
): Promise<void> {
  try {
    if (!config.enabled) return
    if (currentPermission() !== "granted") return
    const pending = noticesToSend(config, due, now)
    if (pending.length > 0) {
      markNotified(pending.map((item) => item.invitation.id), now)
      for (const item of pending) await showNow(item.message, `pansies-now-${item.invitation.id}`)
    }
    await syncTriggers(scheduledNotices(config, now, timeZone))
  } catch (error) {
    console.error("Invitation notice skipped", error)
  }
}

export function resetNoticeSchedule(): void {
  scheduledSignature = ""
}

async function syncTriggers(plan: ScheduledNotice[]): Promise<void> {
  const Trigger = triggerConstructor(window)
  if (!Trigger) return
  if (!("serviceWorker" in navigator)) return
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return
  const signature = JSON.stringify(plan.map((item) => [item.tag, item.at.getTime(), item.message]))
  if (signature === scheduledSignature) return
  await closeLater(reg)
  for (const item of plan) {
    const options = withTrigger({ body: item.message, tag: item.tag }, new Trigger(item.at.getTime()))
    try {
      await reg.showNotification("Pansies", options)
    } catch {
      // This browser noticed the trigger and declined to keep it.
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

async function closeLater(reg: ServiceWorkerRegistration): Promise<void> {
  const getter = Reflect.get(reg, "getNotifications")
  if (typeof getter !== "function") return
  const result: unknown = await Reflect.apply(getter, reg, [{ includeTriggered: true }])
  if (!Array.isArray(result)) return
  for (const entry of result) {
    if (typeof entry !== "object" || entry === null) continue
    const tag = Reflect.get(entry, "tag")
    const close = Reflect.get(entry, "close")
    if (typeof tag !== "string" || !tag.startsWith(LATER_PREFIX)) continue
    if (typeof close !== "function") continue
    Reflect.apply(close, entry, [])
  }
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
