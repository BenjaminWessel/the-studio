import { Link } from 'react-router-dom'
import { LESSONS } from '../../content/lessons'
import { useProgress } from '../../data/hooks'
import { nextUp, PathList, type PathItem } from './PathList'

const items: PathItem[] = LESSONS.map((l) => ({ id: `lesson:${l.id}`, to: `/learning/${l.id}`, title: l.title, later: l.later }))
const groups = [...new Set(LESSONS.map((l) => l.group))]

export function LearningPage() {
  const progress = useProgress()
  if (!progress) return null
  const next = nextUp(items, progress)
  const done = items.filter((i) => progress.get(i.id)?.doneAt).length
  return (
    <div className="max-w-3xl">
      <h1 className="text-5xl">Learning Center</h1>
      <p className="mt-2 text-lg text-dust">Short lessons on recording and mixing, in an order that builds up slowly. Everything is open, so skip around if you like.</p>
      <p className="mt-2">{done === 0 ? 'Start at the top.' : `${done} of ${items.length} done.`} For notes, chords and rhythm, go to <Link className="link" to="/theory">Music Theory</Link>.</p>
      {groups.map((g) => (
        <section key={g} aria-label={g} className="mt-8">
          <h2 className="text-2xl text-amber">{g}</h2>
          <PathList items={items.filter((_, i) => LESSONS[i]!.group === g)} progress={progress} next={next} />
        </section>
      ))}
    </div>
  )
}
