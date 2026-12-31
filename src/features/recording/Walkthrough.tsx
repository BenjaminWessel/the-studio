import type { Take } from '../../data/types'

/** The usual order for building a song, with the current step worked out from what's really there. */
export function Walkthrough({ takes, measured }: { takes: (Take | null)[]; measured: boolean }) {
  const has = (kind: Take['kind']) => takes.some((t) => t?.kind === kind)
  const steps = [
    { done: measured, title: 'Measure the delay', text: 'Do this once, in “Line up your tracks”. It makes your voice land on top of the guitar instead of just behind it.' },
    { done: has('guitar'), title: 'Record the guitar', text: 'Put your headphones on, choose “New guitar track” and press Record. You’ll hear the count-in, then play along with the click. Play it all the way through, even if you slip.' },
    { done: has('vocal'), title: 'Sing on top', text: 'Choose “New vocal track”. You’ll hear your guitar in the headphones while you sing. Try a few takes. You can pick the best one later.' },
    { done: has('harmonica'), title: 'Add harmonica', text: 'Choose “New harmonica track”. Stand a little further from the microphone, because harmonica is louder than you think. Leave gaps where you sing.' },
    { done: false, title: 'Balance and export', text: 'Press Play and move the volume sliders until you can hear every word. Then export the mix.' },
  ]
  const now = steps.findIndex((s) => !s.done)
  return (
    <section aria-labelledby="walk-heading" className="mt-6 max-w-4xl rounded-lg bg-raised px-5 py-4">
      <h2 id="walk-heading" className="text-xl">Your first layered song</h2>
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => (
          <li key={s.title} aria-current={i === now ? 'step' : undefined} className={i === now ? '' : 'text-dust'}>
            <span className={i === now ? 'font-semibold text-amber' : ''}>{i + 1}. {s.title}{s.done && ' (done)'}</span>
            {i === now && <p className="mt-0.5">{s.text}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}
