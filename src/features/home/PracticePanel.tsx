import { Link } from 'react-router-dom'
import { LESSONS } from '../../content/lessons'
import { TOPICS } from '../../content/theory'
import { useProgress } from '../../data/hooks'

export function PracticePanel() {
  const progress = useProgress()
  if (!progress) return null
  const rooms = [
    { name: 'Music Theory', to: '/theory', items: TOPICS.map((t) => ({ id: `theory:${t.id}`, title: t.title, to: `/theory/${t.id}`, later: t.later })) },
    { name: 'Learning Center', to: '/learning', items: LESSONS.map((l) => ({ id: `lesson:${l.id}`, title: l.title, to: `/learning/${l.id}`, later: l.later })) },
  ]
  const answers = [...progress.values()].reduce((n, p) => n + p.right, 0)
  return (
    <section aria-labelledby="practice-heading">
      <h2 id="practice-heading" className="text-3xl">Practice</h2>
      <ul className="mt-3 space-y-4">
        {rooms.map(({ name, to, items }) => {
          const done = items.filter((i) => progress.get(i.id)?.doneAt).length
          const next = items.find((i) => !progress.get(i.id)?.doneAt)
          return (
            <li key={name}>
              <div className="flex justify-between gap-3"><Link className="link" to={to}>{name}</Link><span className="text-dust">{done} of {items.length} done</span></div>
              <div role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done} className="mt-2 h-2 overflow-hidden rounded-full bg-raised"><div className="h-full bg-amber" style={{ width: `${(done / items.length) * 100}%` }} /></div>
              {next && <p className="mt-1.5 text-sm">Next: <Link className="link" to={next.to}>{next.title}</Link></p>}
            </li>
          )
        })}
      </ul>
      {answers > 0 && <p className="mt-4 text-sm text-dust">{answers} {answers === 1 ? 'question' : 'questions'} answered right so far.</p>}
    </section>
  )
}
