import { LessonLink } from '../../components/LessonLink'
import { useState } from 'react'
import type { DelayResult } from '../../audio/latency'
import { attempt } from '../../components/notices'
import { Term } from '../../components/Term'
import { measureLatency, useDelay, useMeasuring } from '../../studio/latency'
import { useMic } from '../../studio/mic'
import { stop } from '../../studio/session'

const PROBLEMS = {
  silent: 'The microphone didn’t hear anything. Turn your headphones up and hold one earcup right against the microphone.',
  unclear: 'The clicks were too faint to be sure. Hold the earcup closer, turn your headphones up a little, and keep the room quiet.',
  inconsistent: 'The answers didn’t agree with each other, so nothing was saved. Hold everything still and try again. Bluetooth headphones often cause this, so use wired ones if you can.',
}

/** Measures how late sound arrives, so new tracks can be lined up with the old ones. */
export function DelayPanel({ busy }: { busy: boolean }) {
  const { mic, devices } = useMic()
  const measuring = useMeasuring((s) => s.measuring)
  const delay = useDelay(mic, devices)
  const [result, setResult] = useState<DelayResult | null>(null)
  const run = () => attempt('Measuring the delay', async () => {
    if (!mic) return
    stop()
    setResult(null)
    setResult(await measureLatency(mic))
  })
  return (
    <section aria-labelledby="delay-heading" className="panel p-5">
      <h2 id="delay-heading" className="text-2xl">Line up your tracks</h2>
      <p className="mt-2 text-sm text-dust">
        Every computer adds a small <Term id="latency">delay</Term>. Measure it once for each microphone and pair of headphones, and new tracks land in the right place.
      </p>
      <LessonLink lesson="delay" />
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        <li>Plug in wired headphones and take them off.</li>
        <li>Hold one earcup against the microphone.</li>
        <li>Press the button and keep still for ten seconds of clicks.</li>
      </ol>
      <button type="button" className="btn mt-4" disabled={!mic || busy || measuring} onClick={() => void run()}>
        {measuring ? 'Listening to the clicks…' : delay?.measured ? 'Measure again' : 'Measure the delay'}
      </button>
      {!mic && <p className="mt-2 text-sm text-dust">Turn on the microphone first.</p>}
      <div aria-live="polite" className="mt-3 text-sm">
        {result && !result.ok && <p className="text-alarm">{PROBLEMS[result.problem]}</p>}
        {result?.ok && <p className="font-semibold">Measured: {result.ms} milliseconds. New takes will be moved earlier by that much.</p>}
        {result?.ok && result.ms > 150 && <p className="mt-1 text-alarm">That’s a long delay, which usually means Bluetooth. It’s corrected, but wired headphones are steadier.</p>}
        {!result && delay && (delay.measured
          ? <p>Saved for this pair: {delay.ms} milliseconds.</p>
          : <p>Not measured yet for this pair. Until it is, the studio uses the browser’s guess of {delay.ms} milliseconds, which may be off.</p>)}
        {delay && <p className="mt-1 text-dust">Microphone: {mic?.label}. Sound comes out of: {delay.output}.</p>}
      </div>
    </section>
  )
}
