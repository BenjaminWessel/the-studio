import type { ReactNode } from 'react'
import { useBeginnerMode } from '../data/hooks'

/** One suggestion for what to do next. Beginner Mode only. */
export function NextStep({ children }: { children: ReactNode }) {
  if (!useBeginnerMode()) return null
  return (
    <aside aria-label="Suggested next step" className="rounded-lg bg-raised px-4 py-3">
      <strong className="text-amber">Next step: </strong>{children}
    </aside>
  )
}
