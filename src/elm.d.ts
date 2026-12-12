declare module "*.elm" {
  export interface ElmApp {
    ports: {
      intent: { subscribe: (callback: (value: unknown) => void) => void }
      notice: { send: (value: unknown) => void }
    }
  }

  export const Elm: {
    Main: {
      init: (options: { node: HTMLElement; flags: unknown }) => ElmApp
    }
  }
}
