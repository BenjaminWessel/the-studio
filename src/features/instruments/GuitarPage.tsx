import { LessonLink } from '../../components/LessonLink'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChordDiagram, describeStrings } from '../../components/ChordDiagram'
import { Fretboard } from '../../components/Fretboard'
import { attempt, notify } from '../../components/notices'
import { Term } from '../../components/Term'
import { TuningSelect } from '../../components/TuningSelect'
import { trackWrite } from '../../data/drafts'
import { useBeginnerMode, useTunings } from '../../data/hooks'
import { trashTuning, untrashTuning } from '../../data/tunings'
import { MAX_CAPO } from '../../data/types'
import { chord as readChord, chordName, chordNotes, parseChord, QUALITIES, QUALITY_IDS, rootsFor, sounding, type QualityId } from '../../music/chords'
import { mod12, pitchClass, pitchName } from '../../music/notes'
import { barreOf, LIBRARY, shapeNotes, shapesFor, type Shape } from '../../music/shapes'
import { findTuning, stringNames } from '../../music/tunings'
import { hearNotes } from '../../studio/chordSound'
import { AddToProgression } from './AddToProgression'
import { TuningEditor } from './TuningEditor'

type View = 'shape' | 'chord' | 'notes'

export function GuitarPage() {
  const [params, setParams] = useSearchParams()
  const beginner = useBeginnerMode()
  const tunings = useTunings()
  const tuning = tunings.find((t) => t.id === params.get('tuning')) ?? findTuning('standard')!
  const capo = Math.max(0, Math.min(MAX_CAPO, Math.floor(Number(params.get('capo'))) || 0))
  const chord = parseChord(params.get('chord') ?? '') ?? readChord(tuning.id === 'standard' ? 'G' : (LIBRARY[tuning.id]?.[0]?.chord ?? 'D'))
  const name = chordName(chord)
  const shapes = shapesFor(name, tuning)
  const [picked, setPicked] = useState<{ key: string; index: number }>({ key: '', index: 0 })
  const key = `${name}|${tuning.id}`
  const shape: Shape | undefined = shapes[picked.key === key ? picked.index : 0]
  const [view, setView] = useState<View>('shape')
  const [making, setMaking] = useState(false)
  const set = (changes: Record<string, string>) => setParams((old) => {
    const next = new URLSearchParams(old)
    for (const [k, v] of Object.entries(changes)) next.set(k, v)
    return next
  }, { replace: true })
  const notes = shape ? shapeNotes(shape.frets, tuning, capo).filter((n) => n !== null) : []
  const flats = name.includes('b') || chord.root === 'F'
  const quality = QUALITIES[chord.quality]
  const library = (LIBRARY[tuning.id] ?? []).filter((s) => !barreOf(s))
  const custom = tunings.find((t) => t.id === tuning.id)?.custom
  const heard = sounding(name, capo)

  const spelled = chordNotes(chord)
  const mark = (s: number, fret: number, midi: number) => {
    const letter = spelled.find((n) => pitchClass(n) === mod12(midi - capo))
    if (view === 'notes') return { label: heardNote(midi, flats), strong: false }
    if (!letter) return null
    const label = heardNote(midi, flats)
    if (view === 'shape') return shape?.frets[s] !== null && shape && shape.frets[s]! + capo === fret ? { label, strong: letter === chord.root } : null
    return { label, strong: letter === chord.root }
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-44">
          <span className="mb-1 block text-sm text-dust"><Term id="tuning" /></span>
          <TuningSelect value={tuning.id} onChange={(id) => set({ tuning: id, ...(shapesFor(name, tunings.find((t) => t.id === id) ?? tuning).length ? {} : { chord: LIBRARY[id]?.[0]?.chord ?? 'D' }) })} />
        </div>
        <div>
          <span className="mb-1 block text-sm text-dust"><Term id="capo" /></span>
          <select aria-label="Capo" className="field" value={capo} onChange={(e) => set({ capo: e.target.value })}>
            {Array.from({ length: MAX_CAPO + 1 }, (_, i) => <option key={i} value={i}>{i === 0 ? 'No capo' : `Fret ${i}`}</option>)}
          </select>
        </div>
        <button type="button" className="btn" onClick={() => setMaking(true)}>Make a tuning</button>
        {custom && (
          <button
            type="button" className="btn btn-quiet"
            onClick={() => void attempt('Deleting the tuning', async () => {
              await trackWrite(() => trashTuning(tuning.id))
              set({ tuning: 'standard' })
              notify(`“${tuning.name}” is gone from the list. Songs that use it still work.`, { label: 'Undo', run: () => void attempt('Bringing it back', () => untrashTuning(tuning.id)) })
            })}
          >
            Delete this tuning
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-dust">Strings, thickest first: {stringNames(tuning)}. {tuning.id !== 'standard' && 'Retune your guitar before you try these shapes, or they’ll sound wrong.'}</p>

      <div className="mt-8 grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="chord-heading" className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-end gap-3">
            <label>
              <span className="mb-1 block text-sm text-dust">Chord</span>
              <select aria-label="Root note" className="field" value={chord.root} onChange={(e) => set({ chord: e.target.value + chord.quality })}>
                {[...new Set([...rootsFor(chord.quality), chord.root])].map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-sm text-dust">Kind</span>
              <select aria-label="Kind of chord" className="field" value={chord.quality} onChange={(e) => {
                const q = e.target.value as QualityId
                set({ chord: rootsFor(q).find((r) => pitchClass(r) === pitchClass(chord.root))! + q })
              }}>
                {QUALITY_IDS.map((q) => <option key={q} value={q}>{QUALITIES[q].name}{q && ` (${q})`}</option>)}
              </select>
            </label>
          </div>
          <h2 id="chord-heading" className="mt-5 text-4xl">{name}</h2>
          {capo > 0 && <p className="mt-1 text-lg">Shape: <strong>{name}</strong>. With the capo on {capo}, it sounds as <strong className="text-amber">{heard}</strong>.</p>}
          <p className="mt-2 max-w-xl text-dust">{quality.about} Its notes{capo > 0 ? ' as a shape' : ''} are {spelled.join(', ')}{chord.bass ? `, with ${chord.bass} as the lowest` : ''}.</p>
          <LessonLink topic="chords" />

          {!shape ? <p className="mt-6">The studio can’t find a comfortable shape for this chord in this tuning. Try another kind of chord.</p> : (
            <>
              <div className="mt-5 flex flex-wrap items-start gap-8">
                <ChordDiagram shape={shape} />
                <div>
                  <ul className="text-sm">
                    {describeStrings(shape).map((s) => <li key={s.string}><span className="inline-block w-32 text-dust">{s.string}</span>{s.what}</li>)}
                  </ul>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-main" onClick={() => void hearNotes(notes)}>Strum it</button>
                    <button type="button" className="btn" onClick={() => void hearNotes(notes, 0.45)}>One string at a time</button>
                  </div>
                  <p className="mt-2 max-w-xs text-sm text-dust">A computer-made preview, not a real guitar. Play yours and compare.</p>
                </div>
              </div>
              {beginner && (
                <p className="mt-4 max-w-2xl text-dust">
                  Read the picture as if the guitar stood upright facing you. The thickest string is on the left. The numbers are fingers: 1 index, 2 middle, 3 ring, 4 little. A circle means let that string ring, and a cross means don’t play it.
                </p>
              )}
              {barreOf(shape) && barreOf(shape)!.from < 4 && shape.frets.some((f, i) => f !== null && f > barreOf(shape)!.fret && i > barreOf(shape)!.from) && (
                <p className="mt-3 max-w-2xl text-dust">This is a <Term id="barre">barre chord</Term>. Lay your index finger flat across the strings. It’s hard for everyone at first, so give it weeks, not minutes.</p>
              )}
              {shape.worked && <p className="mt-3 max-w-2xl text-dust">The studio worked this shape out from the notes. The notes are right, but nobody has checked how comfortable it is, so choose your own fingers.</p>}
              {shape.unsure && <p className="mt-3 max-w-2xl text-dust">The notes are right, but this fingering hasn’t been tried on a real guitar yet. If it feels awkward, use whatever fingers work.</p>}
              {shapes.length > 1 && (
                <div className="mt-5">
                  <p className="text-sm text-dust">Other ways to play it</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {shapes.map((s, i) => (
                      <button key={s.frets.join()} type="button" aria-pressed={s === shape} aria-label={`Shape ${i + 1}`} className={`rounded-lg border p-1 ${s === shape ? 'border-amber' : 'border-line hover:border-edge'}`} onClick={() => setPicked({ key, index: i })}>
                        <ChordDiagram shape={s} size="small" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-6 border-t border-line pt-4"><AddToProgression key={tuning.id} chord={name} tuningId={tuning.id} capo={capo} /></div>
            </>
          )}
        </section>

        {library.length > 0 && (
          <section aria-labelledby="library-heading">
            <h2 id="library-heading" className="text-2xl">Good shapes in {tuning.name}</h2>
            {beginner && tuning.id === 'standard' && <p className="mt-1 text-sm text-dust">New to this? Learn G, C, D and Em first. They cover a huge number of country and folk songs.</p>}
            <ul className="mt-3 grid grid-cols-3 gap-2 xl:max-h-[46rem] xl:overflow-y-auto">
              {library.map((s) => (
                <li key={s.chord + s.frets.join()}>
                  <button
                    type="button" aria-label={`Show ${s.chord}`} aria-pressed={s === shape} className={`panel w-full pt-2 text-center hover:bg-raised ${s === shape ? 'outline-2 outline-amber' : ''}`}
                    onClick={() => {
                      set({ chord: s.chord })
                      setPicked({ key: `${chordName(readChord(s.chord))}|${tuning.id}`, index: Math.max(0, shapesFor(s.chord, tuning).indexOf(s)) })
                    }}
                  >
                    <span className="font-display text-lg font-semibold">{s.chord}</span>
                    <span className="flex justify-center"><ChordDiagram shape={s} size="small" /></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section aria-labelledby="neck-heading" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="neck-heading" className="text-3xl">Fretboard</h2>
          <div role="group" aria-label="What to show" className="flex flex-wrap gap-1">
            {([['shape', `This ${name} shape`], ['chord', `Every note of ${name}`], ['notes', 'All note names']] as const).map(([v, text]) => (
              <button key={v} type="button" aria-pressed={view === v} className={`btn ${view === v ? 'border-amber text-amber' : ''}`} onClick={() => setView(v)}>{text}</button>
            ))}
          </div>
        </div>
        <p className="my-3 text-sm text-dust">Click any spot to hear it. The thickest string is at the bottom, as in guitar tab. {capo > 0 && 'Notes are named as they sound with the capo on.'} {view !== 'notes' && 'Amber marks the note the chord is named after.'}</p>
        <Fretboard tuning={tuning} capo={capo} mark={mark} flats={flats} onPress={(midi) => void hearNotes([midi])} />
      </section>
      {making && <TuningEditor from={tuning.notes} onClose={() => setMaking(false)} onDone={(id) => set({ tuning: id })} />}
    </>
  )
}

const heardNote = (midi: number, flats: boolean) => pitchName(midi, flats)
