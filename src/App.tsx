import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { ThemeProvider } from "@mui/material/styles"
import CssBaseline from "@mui/material/CssBaseline"
import { Box } from "@mui/material"
import MorningCheckIn from "./components/MorningCheckIn"
import EveningCheckIn from "./components/EveningCheckIn"
import ZiggyStardustOMeter from "./components/ZiggyStardustOMeter"
import CoffeeTab from "./components/CoffeeTab"
import MedicationTab from "./components/MedicationTab"
import WasserTab from "./components/WasserTab"
import AnimalDisplay from "./components/AnimalDisplay"
import InstallHint from "./components/InstallHint"
import InvitationHost from "./components/InvitationHost"
import { ArchetypeSetProvider } from "./components/ArchetypeSetProvider"
import { useArchetypeSet } from "./components/useArchetypeSet"
import { archetypeCopy } from "./archetypes"
import { createPansiesTheme } from "./theme"
import { WELCOME_KEY, isInkMode, readInkMode, type InkMode } from "./branding"
import { markWelcomed, publishHeading, publishLabels, publishWelcomed, requestSection, subscribeShell } from "./bridge"
import { greetingText, todayLabel } from "./shell/greeting"
import { ANIMAL_SECTION, LETTERS_SECTION, bootSection, sectionLabels } from "./shell/sections"
import { lovedFromHash, type LovedSeal } from "./letters/share"
import { SharedLetter } from "./components/SharedLetter"

const History = lazy(() => import("./components/History"))
const Customize = lazy(() => import("./components/Customize"))
const TherapistSummary = lazy(() => import("./components/TherapistSummary"))
const GentleInsights = lazy(() => import("./components/GentleInsights"))
const Letters = lazy(() => import("./components/Letters"))
const WaitingLetter = lazy(() => import("./components/WaitingLetter"))

interface TabPanelProps {
  children: ReactNode
  value: number
  index: number
}

function TabPanel({ children, value, index }: TabPanelProps) {
  return (
    <div role="tabpanel" hidden={value !== index} id={`tabpanel-${index}`} aria-labelledby={`tab-${index}`}>
      {value === index && <Box sx={{ pt: 1 }}>{children}</Box>}
    </div>
  )
}

export default function App() {
  const [mode, setMode] = useState<InkMode>(readInkMode)
  const theme = useMemo(() => createPansiesTheme(mode), [mode])

  useEffect(() => {
    return subscribeShell({
      onTheme: (next) => {
        if (isInkMode(next)) setMode(next)
      },
    })
  }, [])

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ArchetypeSetProvider>
        <WeatherLog />
      </ArchetypeSetProvider>
    </ThemeProvider>
  )
}

function WeatherLog() {
  const { set } = useArchetypeSet()
  const copy = archetypeCopy(set)
  const labels = useMemo(() => sectionLabels(copy.tabLabel), [copy.tabLabel])
  const [currentTab, setCurrentTab] = useState(bootSection)
  const [analysisKey, setAnalysisKey] = useState(0)
  const [welcomed, setWelcomed] = useState(() => {
    try {
      return localStorage.getItem(WELCOME_KEY) === "1"
    } catch {
      return false
    }
  })
  const [now, setNow] = useState(() => new Date())
  const [letterToOpen, setLetterToOpen] = useState<string | null>(null)
  const [shared, setShared] = useState<LovedSeal | null>(() => lovedFromHash(window.location.hash))

  const begin = useCallback(() => {
    markWelcomed()
    setWelcomed(true)
    publishWelcomed()
  }, [])

  useEffect(() => {
    publishLabels(labels)
  }, [labels])

  useEffect(() => {
    publishHeading({ greeting: greetingText(now), today: todayLabel(now), lede: copy.headerSubtitle })
  }, [now, copy.headerSubtitle])

  useEffect(() => {
    return subscribeShell({
      onSection: setCurrentTab,
      onBegin: () => setWelcomed(true),
      onGoHome: () => {
        begin()
        setCurrentTab(0)
        window.scrollTo({ top: 0 })
      },
    })
  }, [begin])

  useEffect(() => {
    const read = () => setShared(lovedFromHash(window.location.hash))
    window.addEventListener("hashchange", read)
    return () => window.removeEventListener("hashchange", read)
  }, [])

  useEffect(() => {
    const refresh = () => setNow(new Date())
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh()
    }
    document.addEventListener("visibilitychange", onVisible)
    const timer = window.setInterval(refresh, 60_000)
    return () => {
      document.removeEventListener("visibilitychange", onVisible)
      window.clearInterval(timer)
    }
  }, [])

  const handleEveningSaved = () => {
    setAnalysisKey((k) => k + 1)
    requestSection(ANIMAL_SECTION)
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      {shared ? (
        <div className="screen">
          <SharedLetter letter={shared} now={now} />
        </div>
      ) : null}
      {welcomed ? (
        <>
          {(currentTab === 0 || currentTab === 1) && (
            <Suspense fallback={null}>
              <WaitingLetter
                now={now}
                onRead={(id) => {
                  setLetterToOpen(id)
                  requestSection(LETTERS_SECTION)
                  window.scrollTo({ top: 0 })
                }}
              />
            </Suspense>
          )}
          <div className="screen">
            <InvitationHost now={now} showCard={currentTab === 0 || currentTab === 1} />
            <TabPanel value={currentTab} index={0}>
              <MorningCheckIn />
            </TabPanel>
            <TabPanel value={currentTab} index={1}>
              <EveningCheckIn onSaved={handleEveningSaved} />
            </TabPanel>
            <TabPanel value={currentTab} index={2}>
              <div data-testid="animal-card">
                <AnimalDisplay refreshKey={analysisKey} />
              </div>
            </TabPanel>
            <TabPanel value={currentTab} index={3}>
              <Suspense fallback={null}>
                <History />
              </Suspense>
            </TabPanel>
            <TabPanel value={currentTab} index={4}>
              <CoffeeTab />
            </TabPanel>
            <TabPanel value={currentTab} index={5}>
              <WasserTab />
            </TabPanel>
            <TabPanel value={currentTab} index={6}>
              <ZiggyStardustOMeter />
            </TabPanel>
            <TabPanel value={currentTab} index={7}>
              <MedicationTab />
            </TabPanel>
            <TabPanel value={currentTab} index={8}>
              <Suspense fallback={null}>
                <Customize />
              </Suspense>
            </TabPanel>
            <TabPanel value={currentTab} index={9}>
              <Suspense fallback={null}>
                <TherapistSummary />
              </Suspense>
            </TabPanel>
            <TabPanel value={currentTab} index={10}>
              <Suspense fallback={null}>
                <GentleInsights />
              </Suspense>
            </TabPanel>
            <TabPanel value={currentTab} index={LETTERS_SECTION}>
              <Suspense fallback={null}>
                <Letters now={now} openRequestId={letterToOpen} />
              </Suspense>
            </TabPanel>
          </div>
        </>
      ) : null}
      <InstallHint visible={welcomed} />
    </>
  )
}
