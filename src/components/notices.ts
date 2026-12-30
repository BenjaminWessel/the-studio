import { create } from 'zustand'

interface Notice {
  text: string
  action?: { label: string; run: () => void }
}

export const useNotice = create<{ notice: Notice | null }>(() => ({ notice: null }))
let timer: ReturnType<typeof setTimeout> | undefined

export const dismissNotice = () => useNotice.setState({ notice: null })

export function notify(text: string, action?: Notice['action']) {
  clearTimeout(timer)
  useNotice.setState({ notice: { text, action } })
  timer = setTimeout(dismissNotice, 9000)
}

/** Runs a change and tells the user in plain words if it didn't work. */
export async function attempt(what: string, run: () => Promise<unknown>): Promise<boolean> {
  try {
    await run()
    return true
  } catch (error) {
    console.error(error)
    notify(`${what} didn’t work. Nothing was changed. Try again, or reload the page if it keeps happening.`)
    return false
  }
}
