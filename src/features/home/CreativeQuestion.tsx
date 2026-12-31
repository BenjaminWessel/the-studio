import { useState } from 'react'
import { PROMPTS, promptOfTheDay } from '../../content/prompts'
import { useCreateIdea } from '../workshop/useCreateIdea'

export function CreativeQuestion() {
  const [at, setAt] = useState(() => promptOfTheDay(Date.now()))
  const jot = useCreateIdea()
  return (
    <section aria-labelledby="question-heading" className="wood rounded-lg p-6">
      <h2 id="question-heading" className="text-base font-normal">A question to write from</h2>
      <p aria-live="polite" className="mt-2 min-h-20 font-display text-3xl font-semibold text-balance">{PROMPTS[at]}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn bg-room" onClick={() => jot(PROMPTS[at])}>Write my answer</button>
        <button type="button" className="btn" onClick={() => setAt((at + 7) % PROMPTS.length)}>Another question</button>
      </div>
    </section>
  )
}
