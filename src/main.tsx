import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App.tsx"
import { initSecurity } from "./security"
import { archetypeCopy, getArchetypeSet } from "./archetypes"
import { WELCOME_KEY, applyInkMode, readInkMode } from "./branding"
import { bootShell } from "./bridge"
import { greetingText, todayLabel } from "./shell/greeting"
import { bootLabels, bootSection } from "./shell/sections"
import { loadSettings } from "./storage"
import "@fontsource/fraunces/500.css"
import "@fontsource/fraunces/latin-500-italic.css"
import "@fontsource/fraunces/600.css"
import "@fontsource/outfit/400.css"
import "@fontsource/outfit/500.css"
import "@fontsource/outfit/600.css"
import "./index.css"

applyInkMode(readInkMode())
initSecurity()

const root = document.getElementById("root")
if (!root) throw new Error("Root element missing")

const appEl = document.createElement("div")
appEl.className = "app"
const shellEl = document.createElement("div")
shellEl.id = "elm-shell"
shellEl.className = "shell-slot"
const screenEl = document.createElement("div")
screenEl.id = "react-body"
appEl.append(shellEl, screenEl)
root.append(appEl)

const opened = new Date()
const settings = loadSettings()

bootShell(shellEl, {
  theme: readInkMode(),
  welcomed: readWelcomed(),
  section: bootSection,
  labels: bootLabels(),
  greeting: greetingText(opened),
  today: todayLabel(opened),
  lede: archetypeCopy(getArchetypeSet(settings.archetypeSet)).headerSubtitle,
})

ReactDOM.createRoot(screenEl).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

function readWelcomed(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) === "1"
  } catch {
    return false
  }
}
