import { useEffect } from 'react'
import { attempt } from '../../components/notices'
import { Rich } from '../../components/Rich'
import type { Demo } from '../../content/types'
import { demoPlayer, playDemo, useDemo } from '../../studio/demos'

/** Two or three versions of the same playing. Switching keeps the place in the music. */
export function DemoPlayer({ demo }: { demo: Demo }) {
  const now = useDemo()
  const playing = now.demo === demo.id
  useEffect(() => demoPlayer.stop, [])
  return (
    <section aria-labelledby="demo-heading" className="wood mt-8 rounded-lg p-5">
      <h2 id="demo-heading" className="text-2xl">Hear the difference</h2>
      <p className="mt-1 max-w-2xl"><Rich>{demo.listen}</Rich></p>
      <div className="mt-4 flex flex-wrap gap-2">
        {demo.names.map((name, i) => {
          const on = playing && now.version === i
          return (
            <button key={name} type="button" aria-pressed={on} disabled={now.loading} className={`btn ${on ? 'btn-main' : 'bg-room'}`} onClick={() => void attempt('Playing the example', () => playDemo(demo.id, i))}>
              {on ? 'Playing: ' : 'Play: '}{name}
            </button>
          )
        })}
        <button type="button" className="btn" disabled={!playing} onClick={demoPlayer.stop}>Stop</button>
      </div>
      <p role="status" className="mt-2 text-sm">{now.loading ? 'Making the sound…' : 'Switch while it plays to compare the same moment. The playing is computer-made, and the change you hear is real.'}</p>
    </section>
  )
}
