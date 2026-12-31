import { LessonLink } from '../../components/LessonLink'
import { useRef, useState } from 'react'
import { attempt } from '../../components/notices'
import { Term } from '../../components/Term'
import { useSetting } from '../../data/hooks'
import { setSetting } from '../../data/settings'
import { BPM_RANGE, TIME_SIGNATURES } from '../../data/types'
import { DEFAULT_BPM, tapTempo } from '../../music/rhythm'
import { startPractice, stopPractice, useSession } from '../../studio/session'

const save = (key: string, value: unknown) => void attempt('Saving that setting', () => setSetting(key, value))

/** Speed and time signature belong to the song. How loud the click is belongs to the studio. */
export function MetronomePanel({ bpm, timeSignature, onChange, busy, hasTracks }: {
  bpm: number | null
  timeSignature: string | null
  onChange: (changes: { bpm?: number; timeSignature?: string }) => void
  busy: boolean
  hasTracks: boolean
}) {
  const on = useSetting('clickOn', true)
  const volume = useSetting('clickVolume', 0.6)
  const countIn = useSetting('countIn', 1)
  const practising = useSession((s) => s.practising)
  const speed = bpm ?? DEFAULT_BPM
  const [text, setText] = useState<string | null>(null)
  const taps = useRef<number[]>([])
  const [tapped, setTapped] = useState(false)
  const typed = Number(text)
  const ok = text === null || (Number.isInteger(typed) && typed >= BPM_RANGE.min && typed <= BPM_RANGE.max)
  const commit = () => {
    if (text !== null && ok && typed !== speed) onChange({ bpm: typed })
    if (ok) setText(null)
  }
  const tap = () => {
    taps.current = [...taps.current.slice(-9), performance.now()]
    const found = tapTempo(taps.current)
    setTapped(true)
    if (found !== null) onChange({ bpm: Math.max(BPM_RANGE.min, Math.min(BPM_RANGE.max, found)) })
  }

  return (
    <section aria-labelledby="click-heading" className="panel p-5">
      <h2 id="click-heading" className="text-2xl"><Term id="metronome">Metronome</Term></h2>
      <div className="mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="mb-1 block text-sm text-dust">Speed (BPM)</span>
            <input
              aria-label="Speed (BPM)" inputMode="numeric" className="field" disabled={busy} aria-invalid={!ok} value={text ?? speed}
              onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}
            />
          </label>
          <label>
            <span className="mb-1 block text-sm text-dust">Time signature</span>
            <select aria-label="Time signature" className="field" disabled={busy} value={timeSignature ?? '4/4'} onChange={(e) => onChange({ timeSignature: e.target.value })}>
              {TIME_SIGNATURES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
        </div>
        {!ok && <p className="text-sm text-alarm">Use a whole number from {BPM_RANGE.min} to {BPM_RANGE.max}.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" disabled={busy} onClick={() => (practising ? stopPractice() : void startPractice())}>
            {practising ? 'Stop the click' : 'Hear the click'}
          </button>
          <button type="button" className="btn" disabled={busy} onClick={tap}>Tap the speed</button>
        </div>
        {tapped && <p className="text-sm text-dust">Keep tapping in time. The speed follows you after three taps.</p>}
        {hasTracks && <p className="text-sm text-dust">Recordings keep the speed you played them at. If you change the speed now, the click won’t match them.</p>}
        <label className="block">
          <span className="mb-1 block text-sm text-dust">Click volume</span>
          <input
            type="range" aria-label="Click volume" className="w-full accent-amber" min={0} max={1} step={0.05} value={volume}
            onChange={(e) => save('clickVolume', Number(e.target.value))}
          />
        </label>
        <label className="flex items-center gap-3">
          <input type="checkbox" className="size-5 accent-amber" disabled={busy} checked={on} onChange={(e) => save('clickOn', e.target.checked)} />
          Click along while playing and recording
        </label>
        <div className="block">
          <span className="mb-1 block text-sm text-dust"><Term id="countIn">Count-in</Term> before recording</span>
          <select aria-label="Count-in before recording" className="field" disabled={busy} value={countIn} onChange={(e) => save('countIn', Number(e.target.value))}>
            <option value={0}>None</option>
            <option value={1}>1 bar</option>
            <option value={2}>2 bars</option>
          </select>
        </div>
        <p className="text-sm text-dust">The click goes only to your ears. It’s never part of a recording or an exported mix.</p>
        <LessonLink lesson="click" />
      </div>
    </section>
  )
}
