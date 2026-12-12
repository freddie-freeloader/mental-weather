// Browser ports for the Elm UI: storage, clock, drand, files, share, and the install prompt.

import { Elm } from "./Main.elm"
import { applyInkMode, isInkMode, readInkMode, THEME_KEY, WELCOME_KEY } from "./branding"
import { saveCheckIn } from "./checkin/save"
import { addCoffeeEvent, undoCoffeeEvent } from "./coffee"
import { analyzeSet, archetypeCopy, getArchetypeSet, isArchetypeSetId } from "./archetypes"
import {
  announceNoted,
  createInvitation,
  invitationMessage,
  letGoInvitation,
  loadInvitations,
  saveInvitationList,
  snoozeInvitation,
  SNOOZE_MS,
  type Invitation,
} from "./invitations"
import { askNotificationPermission } from "./invitationNotices"
import { quicknet } from "./letters/drand"
import { rememberKept } from "./letters/kept"
import { LETTER_OPEN_EVENT, openSealedLetter, readOpenDetail } from "./letters/openFlow"
import { formatWhen, resolveOpenAt, type OpenChoice } from "./letters/schedule"
import { cleanBody, MAX_BODY, openLetter, sealLetter } from "./letters/seal"
import { captureSnapshot } from "./letters/snapshot"
import { cleanLovedName, linkFits, lovedFile, lovedFromFile, lovedLink, type LovedSeal } from "./letters/share"
import { deleteLetter, dismissReady, loadLetterFile, rememberSealed } from "./letters/store"
import {
  addSavedMedication,
  loadSavedMedications,
  logMedication,
  removeMedicationEntry,
  removeSavedMedication,
  renameSavedMedication,
  setSavedDose,
  updateMedicationEntry,
} from "./medications"
import {
  DEFAULT_QUESTIONNAIRE,
  loadQuestionnaire,
  makeCustomId,
  saveQuestionnaire,
  type Question,
  type QuestionType,
  type Questionnaire,
} from "./questionnaire"
import { greetingText, todayLabel } from "./shell/greeting"
import { isNavKey, nextTabOffset } from "./shell/navKeys"
import { initialSection } from "./shell/sections"
import { exportAll, importBackup, loadSettings, saveSettings, type CheckInKind } from "./storage"
import { addWasserGlass, undoWasserGlass } from "./wasser"
import { localTimeZone, zonedClock } from "./zonedTime"
import { buildWorld, lovedView, shellFields, type VisitChoice } from "./world"

const DISMISS_KEY = "ophelia-pansies-install-dismissed"
const VISIT_NOTE_KEY = "ophelia-pansies-visit-note"

interface ElmPorts {
  intent: { subscribe: (callback: (value: unknown) => void) => void }
  notice: { send: (value: unknown) => void }
}

interface ElmApp {
  ports: ElmPorts
}

let app: ElmApp | null = null
let visit: VisitChoice = { mode: "four-weeks", since: "" }
let offer: LovedSeal | null = null
let installEvent: Event | null = null
let sealing = false

export function bootElm(node: HTMLElement): void {
  const now = new Date()
  const shell = shellFields(now)
  const started: ElmApp = Elm.Main.init({
    node,
    flags: {
      theme: readInkMode(),
      welcomed: readWelcomed(),
      section: initialSection(now),
      labels: shell.labels,
      greeting: greetingText(now),
      today: todayLabel(now),
      lede: shell.lede,
      world: buildWorld(now, visit, installVisible()),
    },
  })
  app = started
  started.ports.intent.subscribe((value) => {
    void onIntent(value)
  })
  document.addEventListener("keydown", onNavKey)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") sendTick()
  })
  window.addEventListener("hashchange", () => sendTick())
  window.setInterval(() => sendTick(), 60_000)
  window.addEventListener("beforeinstallprompt", onInstallPrompt)
  document.addEventListener("change", onFileChange)
  window.addEventListener(LETTER_OPEN_EVENT, onLetterOpen)
}

function send(value: unknown): void {
  const ports = app?.ports
  if (!ports) return
  queueMicrotask(() => ports.notice.send(value))
}

function sendTick(extra: Record<string, unknown> = {}): void {
  const now = new Date()
  const shell = shellFields(now)
  send({
    tag: "tick",
    greeting: greetingText(now),
    today: todayLabel(now),
    lede: shell.lede,
    labels: shell.labels,
    world: buildWorld(now, visit, installVisible()),
    ...extra,
  })
}

async function onIntent(value: unknown): Promise<void> {
  const row = record(value)
  if (!row) return
  const tag = str(row.tag)
  if (tag === "theme") return onTheme(str(row.value))
  if (tag === "begin" || tag === "home") return markWelcomed(tag === "home")
  if (tag === "saveCheckIn") return onSaveCheckIn(row)
  if (tag === "archetype") return onArchetype(str(row.id))
  if (tag === "coffee") return onCoffee(str(row.action))
  if (tag === "wasser") return onWasser(str(row.action))
  if (tag === "medAdd") return onMedAdd(str(row.name) ?? "", str(row.dose) ?? "")
  if (tag === "medRename") return onMedRename(str(row.id), str(row.name) ?? "")
  if (tag === "medDose") return onMedDose(str(row.id), str(row.dose) ?? "")
  if (tag === "medRemove") return onMedRemove(str(row.id))
  if (tag === "medLog") return onMedLog(str(row.id))
  if (tag === "medEntry") return onMedEntry(row)
  if (tag === "medDrop") return onMedDrop(str(row.date), str(row.id), str(row.name) ?? "")
  if (tag === "export") return downloadBackup()
  if (tag === "visit") return onVisit(row)
  if (tag === "visitNote") return saveVisitNote(str(row.text) ?? "")
  if (tag === "print") {
    window.print()
    return
  }
  if (tag === "saveQuestionnaire") return onSaveQuestionnaire(row)
  if (tag === "addQuestion") return onAddQuestion(row)
  if (tag === "resetQuestionnaire") return onResetQuestionnaire(str(row.kind))
  if (tag === "saveInvitations") return onSaveInvitations(row)
  if (tag === "addInvitation") return onAddInvitation()
  if (tag === "removeInvitation") return onRemoveInvitation(str(row.id))
  if (tag === "inviteNotify") return onInviteNotify(str(row.id), bool(row.on))
  if (tag === "snooze") return onSnooze(str(row.id))
  if (tag === "letGo") return onLetGo(str(row.id))
  if (tag === "seal") return onSeal(row)
  if (tag === "openLetter") return onOpenLetter(str(row.id))
  if (tag === "deleteLetter") return onDeleteLetter(str(row.id))
  if (tag === "dismissReady") {
    dismissReady(new Date())
    sendTick()
    return
  }
  if (tag === "readWaiting") {
    window.scrollTo({ top: 0 })
    return onOpenLetter(str(row.id))
  }
  if (tag === "shareLoved") return onShare()
  if (tag === "saveLovedFile") return onSaveLovedFile()
  if (tag === "keepLoved") return onKeep(row)
  if (tag === "openShared") return onOpenShared(row)
  if (tag === "describeDate") return onDescribeDate(str(row.date) ?? "")
  if (tag === "installAdd") return onInstallAdd()
  if (tag === "installDismiss") return onInstallDismiss()
  if (tag === "scrollTop") window.scrollTo({ top: 0 })
  if (tag === "random") {
    const count = finite(row.count)
    if (count === null || count < 1) return
    send({ tag: "preview", index: Math.floor(Math.random() * count) })
  }
}

function onTheme(value: string | null): void {
  if (!value || !isInkMode(value)) return
  applyInkMode(value)
  try {
    localStorage.setItem(THEME_KEY, value)
  } catch {
    // The choice still applies for this visit.
  }
}

function markWelcomed(scroll: boolean): void {
  try {
    localStorage.setItem(WELCOME_KEY, "1")
  } catch {
    // The check-in still opens for this visit.
  }
  if (scroll) window.scrollTo({ top: 0 })
}

function onSaveCheckIn(row: Record<string, unknown>): void {
  const kind = str(row.kind)
  const title = str(row.title)
  if ((kind !== "morning" && kind !== "evening") || !title) return
  const result = saveCheckIn(kind, title, answersOf(row.answers))
  const card = result.ok && result.values && kind === "evening" ? eveningCard(result.values) : null
  if (kind === "evening" && result.ok) window.scrollTo({ top: 0 })
  send({
    tag: "checkin",
    kind,
    message: result.message,
    showCard: card !== null,
    cardTitle: card ? card.title : "",
    emoji: card ? card.emoji : "",
    name: card ? card.name : "",
    body: card ? card.body : "",
    goAnimal: kind === "evening" && result.ok,
  })
  sendTick()
}

function eveningCard(values: Record<string, string | number>): { title: string; emoji: string; name: string; body: string } {
  const data: Record<string, unknown> = {}
  for (const key of Object.keys(values)) {
    const value = values[key]
    if (value !== undefined) data[key] = value
  }
  const set = getArchetypeSet(loadSettings().archetypeSet)
  const copy = archetypeCopy(set)
  const { archetype } = analyzeSet(data, set)
  return { title: copy.cardTitle, emoji: archetype.emoji, name: archetype.name, body: archetype.message }
}

function onArchetype(id: string | null): void {
  if (!id || !isArchetypeSetId(id)) return
  saveSettings({ archetypeSet: id })
  sendTick()
}

function onCoffee(action: string | null): void {
  if (action === "add") addCoffeeEvent()
  else if (action === "undo") undoCoffeeEvent()
  else return
  announceNoted()
  sendTick()
}

function onWasser(action: string | null): void {
  if (action === "add") addWasserGlass()
  else if (action === "undo") undoWasserGlass()
  else return
  announceNoted()
  sendTick()
}

function onMedAdd(name: string, dose: string): void {
  const result = addSavedMedication(name, dose)
  if (!result.ok) {
    if (result.reason === "duplicate") medNote("That name is already saved.", true, false)
    else if (result.reason === "full") medNote("That's as many as fit here.", true, false)
    else if (result.reason === "failed") medNote("That couldn't be saved on this device.", true, false)
    return
  }
  medNote("", false, true)
  sendTick()
}

function onMedRename(id: string | null, name: string): void {
  if (!id) return
  const result = renameSavedMedication(id, name)
  if (result === "ok") {
    sendTick()
    return
  }
  if (result === "duplicate") medNote("That name is already saved.", true, false)
  else if (result === "empty") medNote("A name is needed.", true, false)
  else if (result === "failed") medNote("That couldn't be saved on this device.", true, false)
}

function onMedDose(id: string | null, dose: string): void {
  if (!id) return
  if (!setSavedDose(id, dose)) {
    medNote("That couldn't be saved on this device.", true, false)
    return
  }
  sendTick()
}

function onMedRemove(id: string | null): void {
  if (!id) return
  removeSavedMedication(id)
  sendTick()
}

function onMedLog(id: string | null): void {
  if (!id) return
  const saved = loadSavedMedications().find((item) => item.id === id)
  const result = logMedication(id)
  if (result === "ok") medNote(saved ? `Logged ${saved.name}.` : "Logged.", false, false)
  else if (result === "full") medNote("That's plenty for today.", true, false)
  else medNote("That couldn't be saved on this device.", true, false)
  sendTick()
}

function onMedEntry(row: Record<string, unknown>): void {
  const date = str(row.date)
  const id = str(row.id)
  if (!date || !id) return
  const saved = updateMedicationEntry(date, id, { dose: str(row.dose) ?? "", note: str(row.note) ?? "" })
  if (!saved) medNote("That note couldn't be saved on this device.", true, false)
  sendTick()
}

function onMedDrop(date: string | null, id: string | null, name: string): void {
  if (!date || !id) return
  if (!removeMedicationEntry(date, id)) return
  medNote(`Removed ${name}.`, false, false)
  sendTick()
}

function medNote(text: string, visible: boolean, clearForm: boolean): void {
  send({ tag: "medNote", text, visible, clearForm })
}

function downloadBackup(): void {
  const blob = new Blob([JSON.stringify(exportAll(), null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = `mental-weather-${new Date().toISOString().slice(0, 10)}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}

function onVisit(row: Record<string, unknown>): void {
  const mode = str(row.mode)
  visit = {
    mode: mode === "since" ? "since" : "four-weeks",
    since: str(row.since) ?? "",
  }
  sendTick()
}

function saveVisitNote(text: string): void {
  try {
    localStorage.setItem(VISIT_NOTE_KEY, text.slice(0, 4000))
  } catch {
    return
  }
}

function onSaveQuestionnaire(row: Record<string, unknown>): void {
  const morning = questionsOf(row.morning)
  const evening = questionsOf(row.evening)
  if (!morning || !evening) return
  const next: Questionnaire = { morning, evening }
  saveQuestionnaire(next)
  sendTick({ replaceForms: true })
}

function onAddQuestion(row: Record<string, unknown>): void {
  const kind = kindOf(str(row.kind))
  const label = (str(row.label) ?? "").trim()
  const type = typeOf(str(row.type))
  if (!kind || !label || !type) return
  const current = loadQuestionnaire()
  const list = current[kind]
  const isNum = type === "slider" || type === "number"
  const max = finite(row.max)
  const numeric: { min: number; max?: number; step: number } = {
    min: finite(row.min) ?? 0,
    step: finite(row.step) ?? 1,
  }
  if (max !== null) numeric.max = max
  const question: Question = {
    id: makeCustomId(list),
    section: (str(row.section) ?? "").trim() || "Custom",
    label,
    type,
    ...(isNum ? numeric : {}),
  }
  if (question.type === "slider" && question.max === undefined) question.max = 4
  const next: Questionnaire = { ...current, [kind]: [...list, question] }
  saveQuestionnaire(next)
  sendTick({ replaceForms: true, replaceQuestions: true })
}

function onResetQuestionnaire(kind: string | null): void {
  const which = kindOf(kind)
  if (!which) return
  if (!window.confirm(`Reset the ${which} questionnaire to defaults? Custom questions are removed (saved answers are kept).`)) return
  const current = loadQuestionnaire()
  saveQuestionnaire({ ...current, [which]: DEFAULT_QUESTIONNAIRE[which] })
  sendTick({ replaceForms: true, replaceQuestions: true })
}

function onSaveInvitations(row: Record<string, unknown>): void {
  const enabled = bool(row.enabled)
  const items = invitationsOf(row.items)
  if (enabled === null || !items) return
  saveInvitationList(enabled, items)
  sendTick()
}

function onAddInvitation(): void {
  const item = createInvitation()
  const current = loadInvitations()
  saveInvitationList(current.enabled, [...current.items, item])
  sendTick({ replaceInvites: true, focus: `invitation-time-${item.id}` })
}

function onRemoveInvitation(id: string | null): void {
  if (!id) return
  const current = loadInvitations()
  const item = current.items.find((entry) => entry.id === id)
  if (!item) return
  const words = invitationMessage(item)
  const preview = words.length > 80 ? `${words.slice(0, 77)}...` : words
  if (!window.confirm(`Remove this invitation?\n\n${preview}\n\nYou can add another any time.`)) return
  saveInvitationList(current.enabled, current.items.filter((entry) => entry.id !== id))
  sendTick({ replaceInvites: true })
}

async function onInviteNotify(id: string | null, on: boolean | null): Promise<void> {
  if (!id || on === null) return
  if (!on) {
    patchInvite(id, { notify: false })
    return
  }
  const permission = await askNotificationPermission()
  if (permission !== "granted") {
    send({
      tag: "permission",
      note: "Notifications stay off in this browser. The quiet card can still appear while Pansies is open.",
    })
    return
  }
  send({ tag: "permission", note: "" })
  patchInvite(id, { notify: true })
}

function patchInvite(id: string, patch: Partial<Invitation>): void {
  const current = loadInvitations()
  saveInvitationList(
    current.enabled,
    current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
  )
  sendTick({ replaceInvites: true })
}

function onSnooze(id: string | null): void {
  if (!id) return
  const now = new Date()
  snoozeInvitation(id, new Date(now.getTime() + SNOOZE_MS))
  sendTick()
}

function onLetGo(id: string | null): void {
  if (!id) return
  const now = new Date()
  try {
    letGoInvitation(id, zonedClock(now, localTimeZone()).date)
  } catch {
    letGoInvitation(id, now.toISOString().slice(0, 10))
  }
  sendTick()
}

async function onSeal(row: Record<string, unknown>): Promise<void> {
  if (sealing) return
  const body = cleanBody(str(row.body) ?? "")
  if (!body) {
    letterStatus("Write a few lines when you're ready.", false, false)
    return
  }
  if (body.length > MAX_BODY) {
    letterStatus("This letter is a bit long to seal. A shorter one can still be kept.", false, false)
    return
  }
  const choice = choiceOf(row)
  const now = new Date()
  const resolved = resolveOpenAt(choice, now)
  if ("error" in resolved) {
    letterStatus(resolved.error, false, false)
    return
  }
  const audience = str(row.audience) === "loved" ? "loved" : "self"
  const attach = bool(row.attach) === true && audience === "self"
  const snapshot = audience === "loved" ? null : attach ? captureSnapshot(now) : null
  const writtenAt = new Date().toISOString()
  sealing = true
  letterStatus("Sealing…", true, false)
  try {
    const client = await quicknet()
    const sealed = await sealLetter({ body, writtenAt, opensAtMs: resolved.opensAt.getTime(), snapshot, client })
    if (audience === "loved") {
      offer = { to: cleanLovedName(str(row.lovedName) ?? ""), opensAt: resolved.opensAt.toISOString(), tlock: sealed.tlock }
      const link = lovedLink(pageUrl(), offer)
      send({
        tag: "lovedOffer",
        until: `Sealed until ${formatWhen(resolved.opensAt)}.`,
        fits: linkFits(link),
        link,
        canShare: typeof navigator.share === "function",
      })
      return
    }
    const saved = rememberSealed({
      id: crypto.randomUUID(),
      state: "sealed",
      writtenAt,
      opensAt: resolved.opensAt.toISOString(),
      releaseRound: sealed.releaseRound,
      tlock: sealed.tlock,
      hasSnapshot: snapshot !== null,
    })
    if (!saved) {
      letterStatus("This letter couldn't be kept. It may be too long to store here.", false, false)
      return
    }
    if (attach && !snapshot) {
      letterStatus(`Sealed until ${formatWhen(resolved.opensAt)}. No check-in was saved today, so it went on its own.`, false, true)
    } else {
      letterStatus(`Sealed. It will wait until ${formatWhen(resolved.opensAt)}.`, false, true)
    }
    sendTick()
  } catch {
    letterStatus("The time beacon can't be reached just now. Your words are still here. You can try sealing again later.", false, false)
  } finally {
    sealing = false
  }
}

function letterStatus(status: string, busy: boolean, clear: boolean): void {
  send({ tag: "letterStatus", status, busy, clear })
}

async function onOpenLetter(id: string | null): Promise<void> {
  if (!id) return
  const match = loadLetterFile().letters.find((letter) => letter.id === id)
  if (!match || match.state !== "sealed") return
  await openSealedLetter(match)
}

function onLetterOpen(event: Event): void {
  if (!(event instanceof CustomEvent)) return
  const detail = readOpenDetail(event.detail)
  if (!detail) return
  send({ tag: "letterOpen", id: detail.id, phase: detail.phase })
  if (detail.phase !== "opening") sendTick()
}

function onDeleteLetter(id: string | null): void {
  if (!id) return
  deleteLetter(id)
  sendTick()
}

async function onShare(): Promise<void> {
  const letter = offer
  if (!letter) return
  const link = lovedLink(pageUrl(), letter)
  if (!linkFits(link)) return
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "A letter", text: "A letter, sealed until its day.", url: link })
      send({ tag: "shareNote", note: "You can send it whenever you like." })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return
    }
  }
  try {
    await navigator.clipboard.writeText(link)
    send({ tag: "shareNote", note: "The link is copied. You can send it whenever you like." })
  } catch {
    send({ tag: "shareNote", note: "The link is here, if you'd like to copy it yourself." })
  }
}

function onSaveLovedFile(): void {
  const letter = offer
  if (!letter) return
  const blob = new Blob([lovedFile(letter)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = "pansies-letter.json"
  anchor.click()
  URL.revokeObjectURL(url)
  send({ tag: "shareNote", note: "The file is yours to send. The words stay inside it." })
}

function onKeep(row: Record<string, unknown>): void {
  const letter = lovedOf(row)
  if (!letter) return
  const saved = rememberKept(letter, new Date().toISOString())
  send({ tag: "kept", tlock: letter.tlock, saved })
  sendTick()
}

async function onOpenShared(row: Record<string, unknown>): Promise<void> {
  const letter = lovedOf(row)
  if (!letter) return
  const opensAtMs = Date.parse(letter.opensAt)
  try {
    const client = await quicknet()
    const result = await openLetter({ tlock: letter.tlock, opensAtMs, nowMs: Date.now(), client })
    if (result.status === "opened") {
      send({ tag: "sharedPhase", tlock: letter.tlock, phase: "opened", body: result.letter.body })
      return
    }
    send({ tag: "sharedPhase", tlock: letter.tlock, phase: result.status, body: "" })
  } catch {
    send({ tag: "sharedPhase", tlock: letter.tlock, phase: "unavailable", body: "" })
  }
}

function onDescribeDate(date: string): void {
  const resolved = resolveOpenAt({ kind: "date", date }, new Date())
  const summary = "error" in resolved ? resolved.error : `Opens ${formatWhen(resolved.opensAt)}.`
  send({ tag: "dateSummary", summary })
}

async function onInstallAdd(): Promise<void> {
  const event = installEvent
  installEvent = null
  sendTick()
  if (!event) return
  const prompt = Reflect.get(event, "prompt")
  if (typeof prompt !== "function") return
  try {
    const result: unknown = Reflect.apply(prompt, event, [])
    if (result instanceof Promise) await result
    const outcome = await choiceOfEvent(event)
    if (outcome === "accepted") {
      try {
        localStorage.setItem(DISMISS_KEY, "1")
      } catch {
        // The hint still closes for this visit.
      }
    }
  } catch {
    // The browser dialog opens once. A later offer can show the hint again.
  }
  sendTick()
}

function onInstallDismiss(): void {
  try {
    localStorage.setItem(DISMISS_KEY, "1")
  } catch {
    // The hint still closes for this visit.
  }
  installEvent = null
  sendTick()
}

function onInstallPrompt(event: Event): void {
  if (dismissed() || installed()) {
    event.preventDefault()
    return
  }
  const prompt = Reflect.get(event, "prompt")
  if (typeof prompt !== "function") return
  event.preventDefault()
  installEvent = event
  sendTick()
}

function onFileChange(event: Event): void {
  const target = event.target
  if (!(target instanceof HTMLInputElement) || target.type !== "file") return
  const file = target.files?.[0]
  target.value = ""
  if (!file) return
  if (target.id === "import-backup") void file.text().then(importText)
  if (target.id === "loved-file") void file.text().then(readLovedFile)
}

function importText(text: string): void {
  try {
    const result = importBackup(text)
    const count = `Imported ${result.count} entries`
    const message =
      result.letters === "unchanged"
        ? `${count}. The letters in this file were not restored. Letters already in this browser are still here. Keeping the file is a good idea.`
        : count
    sendTick({ replaceForms: true, replaceQuestions: true, replaceInvites: true, backup: message })
  } catch (error) {
    send({ tag: "backup", text: error instanceof Error ? error.message : "Import failed" })
  }
}

function readLovedFile(text: string): void {
  const letter = lovedFromFile(text)
  const view = lovedView(letter, new Date())
  send({ tag: "lovedFile", letter: view })
}

function choiceOf(row: Record<string, unknown>): OpenChoice {
  const choice = str(row.choice)
  if (choice === "few-days" || choice === "next-week" || choice === "in-a-month" || choice === "tomorrow-morning") return choice
  return { kind: "date", date: str(row.date) ?? "" }
}

function lovedOf(row: Record<string, unknown>): LovedSeal | null {
  const opensAt = str(row.opensAt)
  const tlock = str(row.tlock)
  if (!opensAt || !tlock) return null
  const to = str(row.to)
  return { to: to ? to : null, opensAt, tlock }
}

function pageUrl(): string {
  return `${window.location.origin}${window.location.pathname}${window.location.search}`
}

function readWelcomed(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) === "1"
  } catch {
    return false
  }
}

function installVisible(): boolean {
  return installEvent !== null && !dismissed() && !installed()
}

function dismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1"
  } catch {
    return true
  }
}

function installed(): boolean {
  if (window.matchMedia("(display-mode: standalone)").matches) return true
  return Reflect.get(navigator, "standalone") === true
}

function choiceOfEvent(event: Event): Promise<string> {
  const choice = Reflect.get(event, "userChoice")
  if (!(choice instanceof Promise)) return Promise.resolve("")
  return choice.then((value: unknown) => {
    const row = record(value)
    const outcome = row ? str(row.outcome) : null
    return outcome ?? ""
  })
}

function onNavKey(event: KeyboardEvent): void {
  const ports = app?.ports
  if (!ports) return
  if (event.key === "Escape") {
    const toggle = document.querySelector(".section-nav .more-toggle")
    if (!(toggle instanceof HTMLButtonElement)) return
    if (toggle.getAttribute("aria-expanded") !== "true") return
    event.preventDefault()
    send({ tag: "escape" })
    return
  }
  if (!(event.target instanceof Element)) return
  const nav = event.target.closest(".section-nav")
  if (!(nav instanceof HTMLElement)) return
  if (!isNavKey(event.key)) return
  const visible = visibleTabs(nav)
  const active = document.activeElement
  if (!(active instanceof HTMLButtonElement)) return
  const index = visible.indexOf(active)
  if (index < 0 || visible.length === 0) return
  event.preventDefault()
  const next = visible[nextTabOffset(event.key, index, visible.length)]
  if (!next) return
  const section = tabIndex(next)
  if (section === null) return
  next.focus()
  send({ tag: "arrow", index: section })
}

function visibleTabs(root: Element): HTMLButtonElement[] {
  const buttons = root.querySelectorAll('[role="tab"]')
  const out: HTMLButtonElement[] = []
  buttons.forEach((node) => {
    if (node instanceof HTMLButtonElement && node.getClientRects().length > 0) out.push(node)
  })
  return out
}

function tabIndex(button: HTMLButtonElement): number | null {
  const match = /^tab-(\d+)$/.exec(button.id)
  const raw = match?.[1]
  if (raw === undefined) return null
  const value = Number(raw)
  if (!Number.isInteger(value)) return null
  return value
}

function questionsOf(value: unknown): Question[] | null {
  if (!Array.isArray(value)) return null
  const out: Question[] = []
  for (const entry of value) {
    const question = questionOf(entry)
    if (!question) return null
    out.push(question)
  }
  return out
}

function questionOf(value: unknown): Question | null {
  const row = record(value)
  if (!row) return null
  const id = str(row.id)
  const section = str(row.section)
  const label = str(row.label)
  const type = typeOf(str(row.type))
  if (!id || section === null || label === null || !type) return null
  const question: Question = { id, section, label, type }
  const min = finite(row.min)
  const max = finite(row.max)
  const step = finite(row.step)
  if (min !== null) question.min = min
  if (max !== null) question.max = max
  if (step !== null) question.step = step
  const placeholder = str(row.placeholder)
  if (placeholder) question.placeholder = placeholder
  if (bool(row.builtin) === true) question.builtin = true
  if (bool(row.hidden) === true) question.hidden = true
  return question
}

function invitationsOf(value: unknown): Invitation[] | null {
  if (!Array.isArray(value)) return null
  const out: Invitation[] = []
  for (const entry of value) {
    const item = invitationOf(entry)
    if (!item) return null
    out.push(item)
  }
  return out
}

function invitationOf(value: unknown): Invitation | null {
  const row = record(value)
  if (!row) return null
  const id = str(row.id)
  const time = str(row.time)
  const message = str(row.message)
  const enabled = bool(row.enabled)
  const notify = bool(row.notify)
  if (!id || !time || message === null || enabled === null || notify === null || !Array.isArray(row.days)) return null
  const days: number[] = []
  for (const day of row.days) {
    if (typeof day === "number" && Number.isInteger(day)) days.push(day)
  }
  return { id, time, days, message, enabled, notify }
}

function answersOf(value: unknown): { id: string; value: string }[] {
  if (!Array.isArray(value)) return []
  const out: { id: string; value: string }[] = []
  for (const entry of value) {
    const row = record(entry)
    if (!row) continue
    const id = str(row.id)
    const answer = str(row.value)
    if (id === null || answer === null) continue
    out.push({ id, value: answer })
  }
  return out
}

function kindOf(value: string | null): CheckInKind | null {
  if (value === "morning" || value === "evening") return value
  return null
}

function typeOf(value: string | null): QuestionType | null {
  if (value === "slider" || value === "number" || value === "text" || value === "textarea") return value
  return null
}

function finite(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function record(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null
  const out: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) out[key] = entry
  return out
}

function str(value: unknown): string | null {
  return typeof value === "string" ? value : null
}

function bool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null
}
