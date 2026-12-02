import { useEffect, useState } from "react"
import { LETTERS_EVENT, letterStorageKeyChanged, loadLetterFile, type LetterFile } from "../letters/store"

export function useLetterFile(): LetterFile {
  const [file, setFile] = useState(loadLetterFile)

  useEffect(() => {
    const refresh = () => setFile(loadLetterFile())
    const onStorage = (event: StorageEvent) => {
      if (letterStorageKeyChanged(event.key)) refresh()
    }
    window.addEventListener(LETTERS_EVENT, refresh)
    window.addEventListener("storage", onStorage)
    return () => {
      window.removeEventListener(LETTERS_EVENT, refresh)
      window.removeEventListener("storage", onStorage)
    }
  }, [])

  return file
}
