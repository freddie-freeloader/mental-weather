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

  export const Elm: {
    Main: {
      init: (options: { node: HTMLElement; flags: ShellFlags }) => ElmAppInstance
    }
  }
}
