import { Link, useParams } from 'react-router-dom'
import { ChordDiagram } from '../../components/ChordDiagram'
import { Rich } from '../../components/Rich'
import { findTopic, TOPICS } from '../../content/theory'
import { shapesFor } from '../../music/shapes'
import { findTuning } from '../../music/tunings'
import { hearChord } from '../../studio/chordSound'
import { useLabStops } from '../../studio/lab'
import { LessonEnd } from '../learning/LessonEnd'
import { Quiz } from '../learning/Quiz'
import { NotFoundPage } from '../../app/NotFoundPage'
import { ACTIVITIES } from './activities'
import { DRILLS } from './drills'

const STANDARD = findTuning('standard')!

export function TopicPage() {
  const { id = '' } = useParams()
  const topic = findTopic(id)
  useLabStops()
  if (!topic) return <NotFoundPage />
  const next = TOPICS[TOPICS.indexOf(topic) + 1]
  const key = `theory:${topic.id}`
  const Activity = ACTIVITIES[topic.id]
  const Drill = DRILLS[topic.id]
  return (
    <article key={key}>
      <Link className="link" to="/theory">Music Theory</Link>
      <h1 className="mt-3 text-4xl sm:text-5xl">{topic.title}</h1>
      {topic.later && <p className="mt-1 text-dust">One for later, but read it now if you’re curious.</p>}
      <div className="mt-5 max-w-3xl space-y-3 text-lg">{topic.say.map((s) => <p key={s}><Rich>{s}</Rich></p>)}</div>
      <section aria-labelledby="try-heading" className="panel mt-8 p-5 sm:p-6">
        <h2 id="try-heading" className="text-2xl text-amber">Try it</h2>
        <p className="mt-1 mb-5 max-w-2xl"><Rich>{topic.try}</Rich></p>
        <Activity />
        <p className="mt-5 text-sm text-dust">Sounds here are computer-made previews, not recordings of a guitar.</p>
      </section>
      <section aria-labelledby="guitar-heading" className="mt-8 max-w-3xl">
        <h2 id="guitar-heading" className="text-2xl text-amber">On your guitar</h2>
        <p className="mt-1 text-lg"><Rich>{topic.guitar}</Rich></p>
        {topic.chords && (
          <ul className="mt-4 flex flex-wrap gap-3">
            {topic.chords.map((c) => (
              <li key={c}>
                <button type="button" aria-label={`Hear ${c}`} className="panel flex flex-col items-center px-3 pt-3 pb-1 hover:bg-raised" onClick={() => void hearChord(c, { tuning: STANDARD, capo: 0 })}>
                  <span className="font-display text-xl font-semibold">{c}</span>
                  <ChordDiagram shape={shapesFor(c, STANDARD)[0]!} size="small" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="max-w-3xl">
        {Drill && <Drill />}
        <Quiz id={key} questions={topic.questions} />
        <LessonEnd id={key} tools={topic.tools} next={next ? { to: `/theory/${next.id}`, label: next.title } : null} back={{ to: '/theory', label: 'Back to all topics' }} />
      </div>
    </article>
  )
}
