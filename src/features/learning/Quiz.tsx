import { useState } from 'react'
import { attempt } from '../../components/notices'
import type { Question } from '../../content/types'
import { recordAnswer } from '../../data/progress'

export function Quiz({ id, questions }: { id: string; questions: readonly Question[] }) {
  return (
    <section aria-labelledby="quiz-heading" className="mt-10">
      <h2 id="quiz-heading" className="text-2xl">Check yourself</h2>
      <p className="mt-1 text-dust">Just for you. Try as many times as you like.</p>
      <ol className="mt-4 space-y-6">{questions.map((q) => <Ask key={q.ask} id={id} question={q} />)}</ol>
    </section>
  )
}

function Ask({ id, question: q }: { id: string; question: Question }) {
  const [picked, setPicked] = useState<number | null>(null)
  const right = picked === q.answer
  const choose = (i: number) => {
    if (right) return
    setPicked(i)
    void attempt('Saving your answer', () => recordAnswer(id, i === q.answer))
  }
  return (
    <li>
      <fieldset>
        <legend className="font-semibold">{q.ask}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {q.choices.map((c, i) => (
            <button key={c} type="button" aria-pressed={picked === i} className={`btn text-left ${picked === i ? (right ? 'btn-main' : 'border-dust bg-raised') : ''}`} onClick={() => choose(i)}>{c}</button>
          ))}
        </div>
        <p role="status" className="mt-2">
          {picked !== null && (right ? <><strong className="text-amber">Yes. </strong>{q.why}</> : 'Not that one. Have another go.')}
        </p>
      </fieldset>
    </li>
  )
}
