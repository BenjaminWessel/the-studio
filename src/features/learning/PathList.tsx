import { Link } from 'react-router-dom'
import type { Progress } from '../../data/types'

export interface PathItem {
  /** Progress id, such as `lesson:level`. */
  id: string
  to: string
  title: string
  detail?: string
  later?: boolean
}

/** Lessons down a page, with what's done and what's next. Nothing is ever locked. */
export function PathList({ items, progress, next }: { items: readonly PathItem[]; progress: Map<string, Progress>; next: string | undefined }) {
  return (
    <ol className="mt-3 divide-y divide-line">
      {items.map((i) => {
        const done = !!progress.get(i.id)?.doneAt
        return (
          <li key={i.id}>
            <Link to={i.to} className="flex items-center gap-4 rounded-lg px-3 py-3 hover:bg-panel">
              <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 font-bold ${done ? 'border-amber bg-amber text-room' : i.id === next ? 'border-amber' : 'border-line'}`}>{done && '✓'}</span>
              <span className="flex-1">
                <span className="block text-lg font-semibold">{i.title}</span>
                {i.detail && <span className="block text-dust">{i.detail}</span>}
              </span>
              <span className="shrink-0 text-sm text-dust">{done ? 'Done' : i.id === next ? <span className="text-amber">Up next</span> : i.later ? 'Later' : ''}</span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

/** The first one not done yet, leaving the "later" ones for last. */
export const nextUp = (items: readonly PathItem[], progress: Map<string, Progress>) =>
  items.filter((i) => !progress.get(i.id)?.doneAt).toSorted((a, b) => Number(!!a.later) - Number(!!b.later))[0]?.id
