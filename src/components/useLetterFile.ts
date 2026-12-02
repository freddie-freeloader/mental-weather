import { useEffect, useState } from "react"
import { LETTERS_EVENT, loadLetterFile, type LetterFile } from "../letters/store"

export function useLetterFile(): LetterFile {
  const [file, setFile] = useState(loadLetterFile)

  useEffect(() => {
    const refresh = () => setFile(loadLetterFile())
    window.addEventListener(LETTERS_EVENT, refresh)
    return () => window.removeEventListener(LETTERS_EVENT, refresh)
  }, [])

  return file
}
