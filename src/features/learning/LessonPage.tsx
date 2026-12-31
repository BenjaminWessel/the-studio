import { Link, useParams } from 'react-router-dom'
import { Rich } from '../../components/Rich'
import { findLesson, LESSONS } from '../../content/lessons'
import { NotFoundPage } from '../../app/NotFoundPage'
import { DemoPlayer } from './DemoPlayer'
import { LessonEnd } from './LessonEnd'
import { Quiz } from './Quiz'

export function LessonPage() {
  const { id = '' } = useParams()
  const lesson = findLesson(id)
  if (!lesson) return <NotFoundPage />
  const next = LESSONS[LESSONS.indexOf(lesson) + 1]
  const key = `lesson:${lesson.id}`
  return (
    <article key={key} className="max-w-3xl">
      <Link className="link" to="/learning">Learning Center</Link>
      <h1 className="mt-3 text-4xl sm:text-5xl">{lesson.title}</h1>
      <p className="mt-1 text-dust">{lesson.group}{lesson.later && '. One for later, but read it now if you’re curious.'}</p>
      {lesson.missing && <p className="mt-5 rounded-lg bg-raised px-4 py-3"><strong className="text-amber">Good to know: </strong><Rich>{lesson.missing}</Rich></p>}
      <div className="mt-6 space-y-7 text-lg">
        <Part title="What it means"><p><Rich>{lesson.what}</Rich></p></Part>
        <Part title="Why it matters"><p><Rich>{lesson.why}</Rich></p></Part>
        <Part title="When you’d use it"><p><Rich>{lesson.when}</Rich></p></Part>
      </div>
      {lesson.demo && <DemoPlayer demo={lesson.demo} />}
      <div className="mt-8 space-y-7 text-lg">
        <Part title={lesson.missing ? 'What you can do in The Studio today' : 'How to do it in The Studio'}>
          <ol className="list-decimal space-y-2 pl-6">{lesson.how.map((h) => <li key={h}><Rich>{h}</Rich></li>)}</ol>
        </Part>
        <Part title="For example"><p><Rich>{lesson.example}</Rich></p></Part>
      </div>
      <Quiz id={key} questions={lesson.questions} />
      <LessonEnd id={key} tools={lesson.tools} next={next ? { to: `/learning/${next.id}`, label: next.title } : null} back={{ to: '/learning', label: 'Back to all lessons' }} />
    </article>
  )
}

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section><h2 className="text-2xl text-amber">{title}</h2><div className="mt-1">{children}</div></section>
)
