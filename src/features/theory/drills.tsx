import { useState, type ReactNode } from 'react'
import { Fretboard } from '../../components/Fretboard'
import { attempt } from '../../components/notices'
import type { ActivityId } from '../../content/types'
import { useProgress } from '../../data/hooks'
import { recordAnswer } from '../../data/progress'
import { mod12, noteName, pitchClass } from '../../music/notes'
import { INTERVALS } from '../../music/theory'
import { findTuning } from '../../music/tunings'
import { hearNotes } from '../../studio/chordSound'
import { playLab } from '../../studio/lab'

const STANDARD = findTuning('standard')!
const pick = <T,>(from: readonly T[], not?: T): T => {
  const rest = from.filter((x) => x !== not)
  return rest[Math.floor(Math.random() * rest.length)]!
}
const save = (id: string, right: boolean) => void attempt('Saving your answer', () => recordAnswer(id, right))

function Drill({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const p = useProgress()?.get(id)
  return (
    <section aria-labelledby={`${id}-heading`} className="mt-10">
      <h2 id={`${id}-heading`} className="text-2xl">Practice: {title}</h2>
      {children}
      {!!p?.right && <p className="mt-3 text-sm text-dust">You’ve found {p.right} so far, over all your visits.</p>}
    </section>
  )
}

const ORDINALS = ['6th (thickest)', '5th', '4th', '3rd', '2nd', '1st (thinnest)']
function FindNote() {
  const [ask, setAsk] = useState(() => ({ string: 0, note: 'G' }))
  const [said, setSaid] = useState<{ right: boolean; text: string } | null>(null)
  const press = (midi: number, string: number, fret: number) => {
    void hearNotes([midi])
    if (string !== ask.string || said?.right) return
    const right = mod12(midi) === pitchClass(ask.note)
    save('drill:find-note', right)
    const name = noteName(midi).replace(/-?\d/, '')
    setSaid({ right, text: right ? `That’s ${ask.note}, ${fret === 0 ? 'on the open string' : `at fret ${fret}`}.` : `That one is ${name}. ${mod12(pitchClass(ask.note) - midi) <= 6 ? 'Go a little higher.' : 'Go a little lower, or much higher.'}` })
  }
  return (
    <Drill id="drill:find-note" title="find the note">
      <p className="mt-1 text-lg">Find <strong className="text-amber">{ask.note}</strong> on the <strong className="text-amber">{ORDINALS[ask.string]}</strong> string.</p>
      <div className="mt-3"><Fretboard tuning={STANDARD} label="Practice fretboard" mark={(s, f, m) => (f === 0 ? { label: noteName(m).replace(/\d/, ''), strong: false } : said?.right && s === ask.string && mod12(m) === pitchClass(ask.note) ? { label: ask.note, strong: true } : null)} onPress={press} /></div>
      <div className="mt-2 flex min-h-11 flex-wrap items-center gap-3">
        <p role="status">{said && <><strong className="text-amber">{said.right && 'Yes. '}</strong>{said.text}</>}</p>
        {said?.right && <button type="button" className="btn" onClick={() => { setSaid(null); setAsk({ string: pick([0, 1, 2, 3, 4]), note: pick(['A', 'B', 'C', 'D', 'E', 'F', 'G'], ask.note) }) }}>Another one</button>}
      </div>
    </Drill>
  )
}

/** Plays something, then asks which of a few things it was. */
function Ear<T extends string | number>({ id, title, intro, options, name, sound }: { id: string; title: string; intro: string; options: readonly T[]; name: (o: T) => string; sound: (o: T, root: number) => Promise<void> }) {
  const [now, setNow] = useState<{ answer: T; root: number } | null>(null)
  const [said, setSaid] = useState<T | null>(null)
  const right = !!now && said === now.answer
  const next = () => {
    const made = { answer: pick(options), root: pick([45, 47, 48, 50, 52, 43], now?.root) }
    setNow(made)
    setSaid(null)
    void attempt('Playing that', () => sound(made.answer, made.root))
  }
  return (
    <Drill id={id} title={title}>
      <p className="mt-1">{intro}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!now || right ? <button type="button" className="btn btn-main" onClick={next}>{now ? 'Another one' : 'Play me one'}</button>
          : <button type="button" className="btn btn-main" onClick={() => void attempt('Playing that', () => sound(now.answer, now.root))}>Hear it again</button>}
        {now && options.map((o) => <button key={o} type="button" className={`btn ${said === o ? (right ? 'btn-main' : 'bg-raised') : ''}`} disabled={right} onClick={() => { setSaid(o); save(id, o === now.answer) }}>{name(o)}</button>)}
      </div>
      <p role="status" className="mt-2 min-h-6">{said !== null && (right ? <><strong className="text-amber">Yes. </strong>That was {name(now!.answer).toLowerCase()}.</> : 'Not that one. Listen again.')}</p>
    </Drill>
  )
}

const MajorMinor = () => (
  <Ear
    id="drill:major-minor" title="major or minor?" intro="Listen to the mood, not the notes. You’ll guess at first, and that’s how ears learn." options={['major', 'minor'] as const}
    name={(o) => (o === 'major' ? 'Major' : 'Minor')} sound={(o, root) => hearNotes([root, root + 7, root + 12, root + (o === 'major' ? 16 : 15)])}
  />
)
const HearInterval = () => (
  <Ear
    id="drill:interval" title="how far apart?" intro="Two notes, then both together." options={[2, 4, 7, 12]} name={(o) => INTERVALS[o]!.name}
    sound={(o, root) => playLab('drill', [{ at: 0, notes: [root], lasts: 1 }, { at: 1, notes: [root + o], lasts: 1 }, { at: 2, notes: [root, root + o] }], { bpm: 80, beats: 4.5 })}
  />
)

export const DRILLS: Partial<Record<ActivityId, () => ReactNode>> = { notes: FindNote, chords: MajorMinor, intervals: HearInterval }
