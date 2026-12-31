import { Link } from 'react-router-dom'
import { attempt } from '../../components/notices'
import type { Tool } from '../../content/types'
import { useProgress } from '../../data/hooks'
import { markDone } from '../../data/progress'

/** Tools to try, the done button, and the way to the next one. Shared by lessons and theory topics. */
export function LessonEnd({ id, tools, next, back }: { id: string; tools: readonly Tool[]; next: Tool | null; back: Tool }) {
  const done = !!useProgress()?.get(id)?.doneAt
  const mark = (on: boolean) => void attempt('Saving your progress', () => markDone(id, on))
  return (
    <footer className="mt-10 border-t border-line pt-6">
      <h2 className="text-2xl">Now try it</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {tools.map((t) => <Link key={t.to + t.label} className="btn" to={t.to}>{t.label}</Link>)}
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        {done ? (
          <>
            <p role="status" className="font-semibold text-amber">✓ Done</p>
            <button type="button" className="btn btn-quiet" onClick={() => mark(false)}>Mark as not done</button>
          </>
        ) : <button type="button" className="btn btn-main" onClick={() => mark(true)}>Mark as done</button>}
        {next ? <Link className="btn" to={next.to}>Next: {next.label}</Link> : <Link className="btn" to={back.to}>{back.label}</Link>}
      </div>
    </footer>
  )
}
