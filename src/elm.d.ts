declare module "*.elm" {
  export interface ShellFlags {
    theme: string
    welcomed: boolean
    section: number
    labels: string[]
    greeting: string
    today: string
    lede: string
  }

  export interface CheckInField {
    id: string
    section: string
    label: string
    kind: string
    min: number
    max: number
    step: number
    hasMax: boolean
    placeholder: string
    value: string
  }

  export interface CheckInFlags {
    title: string
    notice: string
    medicationToken: string
    medicationFallback: string
    questions: CheckInField[]
  }

  export interface SubmittedNotice {
    message: string
    showCard: boolean
    cardTitle: string
    emoji: string
    name: string
    body: string
  }

  export interface ElmAppInstance {
    ports: {
      themeChanged: { subscribe: (callback: (theme: string) => void) => void }
      sectionSelected: { subscribe: (callback: (index: number) => void) => void }
      goHome: { subscribe: (callback: () => void) => void }
      begin: { subscribe: (callback: () => void) => void }
      heading: { send: (heading: { greeting: string; today: string; lede: string }) => void }
      sectionLabels: { send: (labels: string[]) => void }
      sectionRequested: { send: (index: number) => void }
      welcomed: { send: (payload: null) => void }
      closeMore: { send: (payload: null) => void }
      selectFromArrow: { send: (index: number) => void }
    }
  }

  export interface CheckInApp {
    ports: {
      submit: { subscribe: (callback: (answers: { id: string; value: string }[]) => void) => void }
      replaceForm: { send: (flags: CheckInFlags) => void }
      submitted: { send: (notice: SubmittedNotice) => void }
    }
  }

  export const Elm: {
    Main: {
      init: (options: { node: HTMLElement; flags: ShellFlags }) => ElmAppInstance
    }
    CheckIn: {
      init: (options: { node: HTMLElement; flags: CheckInFlags }) => CheckInApp
    }
  }
}
