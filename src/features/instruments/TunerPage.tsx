import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { centsBetween } from '../../audio/pitch'
import { TuningSelect } from '../../components/TuningSelect'
import { useTunings } from '../../data/hooks'
import { hzOf, midiOf, noteName } from '../../music/notes'
import { findTuning } from '../../music/tunings'
import { hearNotes } from '../../studio/chordSound'
import { useMic } from '../../studio/mic'
import { MicPanel } from '../recording/MicPanel'
import { useTuner } from './useTuner'

const CLOSE = 3
const NTH = ['6th', '5th', '4th', '3rd', '2nd', '1st']

export function TunerPage() {
  const [params, setParams] = useSearchParams()
  const tuning = useTunings().find((t) => t.id === params.get('tuning')) ?? findTuning('standard')!
  const mic = useMic((s) => s.mic)
  const hz = useTuner(mic)
  /** A string the user picked, or null to follow whichever is nearest. */
  const [fixed, setFixed] = useState<number | null>(null)
  const targets = tuning.notes.map((n) => hzOf(midiOf(n)))
  const nearest = hz === null ? null : targets.reduce((best, t, i) => (Math.abs(centsBetween(hz, t)) < Math.abs(centsBetween(hz, targets[best]!)) ? i : best), 0)
  const string = fixed ?? nearest
  const cents = hz !== null && string !== null ? centsBetween(hz, targets[string]!) : null
  const good = cents !== null && Math.abs(cents) <= CLOSE
  const far = cents !== null && Math.abs(cents) > 60
  const heard = hz === null ? null : noteName(Math.round(69 + 12 * Math.log2(hz / 440)))
  const place = cents === null ? 50 : 50 + Math.max(-50, Math.min(50, cents))

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-labelledby="tuner-heading" className="panel p-5 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="tuner-heading" className="text-3xl">Tuner</h2>
          <label>
            <span className="mb-1 block text-sm text-dust">Tuning</span>
            <TuningSelect value={tuning.id} onChange={(id) => { setFixed(null); setParams({ tuning: id }, { replace: true }) }} />
          </label>
        </div>
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Strings">
          {tuning.notes.map((n, i) => (
            <button key={i} type="button" aria-pressed={fixed === i} aria-label={`${NTH[i]} string, ${n}`} className={`btn min-h-16 min-w-16 flex-col gap-0 ${string === i ? 'border-amber bg-raised text-amber' : ''}`} onClick={() => setFixed(fixed === i ? null : i)}>
              <span className="font-display text-2xl leading-6">{n.replace(/\d/, '')}</span>
              <span className="text-xs font-normal">{NTH[i]}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-dust">{fixed === null ? 'Pluck one string. The tuner works out which it is. Press a string to tune only that one.' : `Tuning only the ${NTH[fixed]} string. Press it again to go back to any string.`}</p>

        <div className="mt-8 text-center" aria-live="off">
          <p className="font-display text-7xl font-semibold tabular-nums">{heard ? heard.replace(/-?\d+$/, '') : '–'}</p>
          <div className="relative mx-auto mt-4 h-12 max-w-xl rounded bg-room">
            <div className="absolute inset-y-0 left-[47%] w-[6%] bg-wood" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-cream/60" />
            {cents !== null && <div data-testid="needle" className={`absolute inset-y-1 w-1.5 -translate-x-1/2 rounded ${good ? 'bg-amber' : 'bg-cream'}`} style={{ left: `${place}%` }} />}
          </div>
          <div className="mx-auto flex max-w-xl justify-between text-sm text-dust"><span>Too low</span><span>Too high</span></div>
        </div>
        <p role="status" className="mt-4 min-h-16 text-center text-xl">
          {!mic ? 'Turn on the microphone to start.' : cents === null || string === null ? 'Listening. Pluck a string and let it ring.' : (
            <>
              <strong className={good ? 'text-amber' : ''}>{good ? 'In tune.' : cents < 0 ? 'Too low. Tighten the string.' : 'Too high. Loosen the string.'}</strong>
              <span className="block text-base text-dust">
                {far ? `That’s a long way from ${tuning.notes[string]!.replace(/\d/, '')}. Check it’s the ${NTH[string]} string, and turn the peg slowly.` : `${Math.abs(cents) < 0.5 ? 'Spot on' : `${Math.round(Math.abs(cents))} cents ${cents < 0 ? 'low' : 'high'}`}. A cent is a hundredth of a fret.`}
              </span>
            </>
          )}
        </p>
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-sm text-dust">Or tune by ear. These play the right notes:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {tuning.notes.map((n, i) => <button key={i} type="button" className="btn" aria-label={`Hear the ${NTH[i]} string, ${n}`} onClick={() => void hearNotes([midiOf(n)])}>{n.replace(/\d/, '')}</button>)}
          </div>
        </div>
        <ul className="mt-5 list-disc space-y-1 pl-5 text-sm text-dust">
          <li>Take the capo off first.</li>
          <li>Tune up to the note from below. If you go past it, drop under and come back. The string holds better that way.</li>
          <li>Go round all six strings twice, because changing one shifts the others a little.</li>
        </ul>
      </section>
      <MicPanel simple />
    </div>
  )
}
