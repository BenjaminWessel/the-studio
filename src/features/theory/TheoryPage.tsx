import { Link } from 'react-router-dom'
import { TOPICS } from '../../content/theory'
import { useProgress } from '../../data/hooks'
import { nextUp, PathList, type PathItem } from '../learning/PathList'

const items: PathItem[] = TOPICS.map((t) => ({ id: `theory:${t.id}`, to: `/theory/${t.id}`, title: t.title, detail: t.short, later: t.later }))

export function TheoryPage() {
  const progress = useProgress()
  if (!progress) return null
  const done = items.filter((i) => progress.get(i.id)?.doneAt).length
  return (
    <div className="max-w-3xl">
      <h1 className="text-5xl">Music Theory</h1>
      <p className="mt-2 text-lg text-dust">Theory is only names for things you can already hear. Each page has something to press, and something to play on your guitar.</p>
      <p className="mt-2">{done === 0 ? 'Start at the top, or go wherever you’re curious.' : `${done} of ${items.length} done.`} For microphones and mixing, go to the <Link className="link" to="/learning">Learning Center</Link>.</p>
      <PathList items={items} progress={progress} next={nextUp(items, progress)} />
    </div>
  )
}
