// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"
import { checkInFlags } from "./snapshot"
import { saveCheckIn } from "./save"
import { DEFAULT_QUESTIONNAIRE, saveQuestionnaire, type Questionnaire } from "../questionnaire"
import { loadToday, saveSettings, saveToday } from "../storage"

function questionnaire(label: string): Questionnaire {
  return {
    morning: [{ id: "q1", section: "Custom", label, type: "text" }],
    evening: DEFAULT_QUESTIONNAIRE.evening.slice(0, 1),
  }
}

beforeEach(() => localStorage.clear())

describe("check-in snapshot", () => {
  it("starts sliders at the calm middle", () => {
    const sleep = checkInFlags("morning", "Morning Check-In").questions.find((question) => question.id === "sleepQuality")
    expect(sleep?.value).toBe("0")
    expect(sleep?.section).toBe("Sleep Quality")
  })

  it("uses the saved medication name when today has none", () => {
    const name = checkInFlags("morning", "Morning Check-In").questions.find((question) => question.id === "medicationName")
    expect(name?.value).toBe("Promethazine")
  })

  it("keeps a saved answer and skips hidden questions", () => {
    saveQuestionnaire({
      morning: [
        { id: "kept", section: "Notes", label: "Kept", type: "text" },
        { id: "gone", section: "Notes", label: "Gone", type: "text", hidden: true },
      ],
      evening: DEFAULT_QUESTIONNAIRE.evening,
    })
    saveToday("morning", { kept: "already", gone: "still here" })
    const flags = checkInFlags("morning", "Morning Check-In")
    expect(flags.notice).toBe("Loaded existing report for today")
    expect(flags.questions.map((question) => question.id)).toEqual(["kept"])
    expect(flags.questions[0]?.value).toBe("already")
  })

  it("labels a cleared medication name with the default, not the saved one", () => {
    saveSettings({ medicationName: "Quetiapine" })
    const flags = checkInFlags("morning", "Morning Check-In")
    expect(flags.medicationFallback).toBe("Promethazine")
    expect(flags.questions.find((question) => question.id === "medicationName")?.value).toBe("Quetiapine")
  })

  it("gives a slider without a maximum room to move", () => {
    saveQuestionnaire({
      morning: [
        { id: "mood", section: "Mood", label: "Mood", type: "slider", min: 0 },
        { id: "dose", section: "Mood", label: "Dose", type: "number", min: 0 },
      ],
      evening: DEFAULT_QUESTIONNAIRE.evening,
    })
    const flags = checkInFlags("morning", "Morning Check-In")
    const mood = flags.questions.find((question) => question.id === "mood")
    const dose = flags.questions.find((question) => question.id === "dose")
    expect(mood?.max).toBe(4)
    expect(mood?.hasMax).toBe(true)
    expect(dose?.hasMax).toBe(false)
  })

  it("follows a questionnaire edit", () => {
    saveQuestionnaire(questionnaire("Only"))
    expect(checkInFlags("morning", "Morning Check-In").questions[0]?.label).toBe("Only")
    saveQuestionnaire(questionnaire("Rain check"))
    expect(checkInFlags("morning", "Morning Check-In").questions[0]?.label).toBe("Rain check")
  })
})

describe("check-in save", () => {
  it("stores numbers and the trimmed medication name", () => {
    const result = saveCheckIn("morning", "Morning Check-In", [
      { id: "morningMood", value: "0" },
      { id: "morningEnergy", value: "1" },
      { id: "medicationName", value: "  " },
      { id: "otherSleepNotes", value: "quiet" },
    ])
    expect(result.ok).toBe(true)
    expect(result.message).toBe("Morning Check-In saved")
    expect(loadToday("morning")).toMatchObject({
      morningMood: 0,
      morningEnergy: 1,
      medicationName: "Promethazine",
      otherSleepNotes: "quiet",
    })
  })

  it("keeps answers for questions that are hidden", () => {
    saveToday("morning", { morningMood: 2, secret: "stay" })
    saveCheckIn("morning", "Morning Check-In", [{ id: "morningMood", value: "3" }])
    expect(loadToday("morning")).toMatchObject({ morningMood: 3, secret: "stay" })
  })
})
