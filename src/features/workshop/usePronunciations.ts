import { useEffect, useState } from 'react'
import { loadPronunciations, type Pronunciations } from '../../words/dictionary'

export type DictionaryState = { dictionary: Pronunciations | null; failed: boolean; retry: () => void }

/** Loads the word list only once something on screen needs it. */
export function usePronunciations(needed: boolean): DictionaryState {
  const [dictionary, setDictionary] = useState<Pronunciations | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!needed) return
    let current = true
    loadPronunciations().then(
      (d) => {
        if (!current) return
        setDictionary(d)
        setFailed(false)
      },
      (error: unknown) => {
        console.error(error)
        if (current) setFailed(true)
      },
    )
    return () => {
      current = false
    }
  }, [needed, attempt])
  return { dictionary, failed, retry: () => setAttempt((n) => n + 1) }
}
