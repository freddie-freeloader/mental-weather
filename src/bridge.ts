import { Elm, type ElmAppInstance, type ShellFlags } from "./Main.elm"
import { THEME_KEY, WELCOME_KEY, applyInkMode, isInkMode, type InkMode } from "./branding"
import { isNavKey, nextTabOffset } from "./shell/navKeys"

export interface PageHeading {
  greeting: string
  today: string
  lede: string
}

export interface ShellListener {
  onTheme?: (theme: InkMode) => void
  onSection?: (index: number) => void
  onGoHome?: () => void
  onBegin?: () => void
}

const listeners = new Set<ShellListener>()
let elm: ElmAppInstance | null = null

export function bootShell(node: HTMLElement, flags: ShellFlags): void {
  const app = Elm.Main.init({ node, flags })
  elm = app
  app.ports.themeChanged.subscribe((theme) => {
    if (!isInkMode(theme)) return
    applyInkMode(theme)
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // The choice still applies for this visit.
    }
    each((listener) => listener.onTheme?.(theme))
  })
  app.ports.sectionSelected.subscribe((index) => {
    each((listener) => listener.onSection?.(index))
  })
  app.ports.goHome.subscribe(() => {
    each((listener) => listener.onGoHome?.())
  })
  app.ports.begin.subscribe(() => {
    markWelcomed()
    each((listener) => listener.onBegin?.())
  })
  document.addEventListener("keydown", onNavKey)
}

export function subscribeShell(listener: ShellListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function requestSection(index: number): void {
  elm?.ports.sectionRequested.send(index)
}

export function publishLabels(labels: string[]): void {
  elm?.ports.sectionLabels.send(labels)
}

export function publishWelcomed(): void {
  elm?.ports.welcomed.send(null)
}

export function publishHeading(heading: PageHeading): void {
  elm?.ports.heading.send(heading)
}

export function markWelcomed(): void {
  try {
    localStorage.setItem(WELCOME_KEY, "1")
  } catch {
    // The check-in still opens for this visit.
  }
}

function each(visit: (listener: ShellListener) => void): void {
  for (const listener of listeners) visit(listener)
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
  if (!match) return null
  const raw = match[1]
  if (raw === undefined) return null
  const value = Number(raw)
  if (!Number.isInteger(value)) return null
  return value
}

function onNavKey(event: KeyboardEvent): void {
  const ports = elm?.ports
  if (!ports) return

  if (event.key === "Escape") {
    const toggle = document.querySelector(".section-nav .more-toggle")
    if (!(toggle instanceof HTMLButtonElement)) return
    if (toggle.getAttribute("aria-expanded") !== "true") return
    event.preventDefault()
    ports.closeMore.send(null)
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
  ports.selectFromArrow.send(section)
}
