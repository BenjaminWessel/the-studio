import { useCallback, useRef, useState, type ReactNode } from 'react'
import { ChordDiagram } from '../../components/ChordDiagram'
import { Fretboard } from '../../components/Fretboard'
import { attempt } from '../../components/notices'
import { Slider } from '../../components/Slider'
import type { ActivityId } from '../../content/types'
import { chord, chordNotes, keyChords } from '../../music/chords'
import { keyName } from '../../music/keys'
import { midiOf, mod12, noteName, pitchClass, pitchName, scaleNotes, scaleSteps, type ScaleKind } from '../../music/notes'
import { meterOf, tapTempo } from '../../music/rhythm'
import { chordAt } from '../../music/progression'
import { shapesFor } from '../../music/shapes'
import { CIRCLE, circleNeighbors, INTERVALS, PATTERNS, patternChords, relativeMinor, stepsBetween } from '../../music/theory'
import { findTuning } from '../../music/tunings'
import { hearChord, hearNotes, notesOf } from '../../studio/chordSound'
import { lab, playLab, useLab, type LabNote } from '../../studio/lab'

const STANDARD = { tuning: findTuning('standard')!, capo: 0 }
const HOMES = ['G', 'C', 'D', 'A', 'E']
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G']

const play = (owner: string, notes: readonly LabNote[], options: { bpm: number; beats: number; loop?: boolean }) =>
  void attempt('Playing that', () => playLab(owner, notes, options))
const never = () => 0

function Choices<T extends string | number>({ label, options, value, onPick, name }: { label: string; options: readonly T[]; value: T; onPick: (v: T) => void; name?: (v: T) => ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => <button key={o} type="button" aria-pressed={o === value} className={`btn min-w-11 ${o === value ? 'border-amber text-amber' : ''}`} onClick={() => onPick(o)}>{name ? name(o) : o}</button>)}
    </div>
  )
}
function PlayStop({ playing, onPlay }: { playing: boolean; onPlay: () => void }) {
  return (
    <>
      <button type="button" className="btn btn-main" disabled={playing} onClick={onPlay}>Play</button>
      <button type="button" className="btn" disabled={!playing} onClick={() => lab.stop()}>Stop</button>
    </>
  )
}
const Pick = ({ label, value, options, onPick, name = (v) => v }: { label: string; value: string; options: readonly string[]; onPick: (v: string) => void; name?: (v: string) => string }) => (
  <label>
    <span className="mb-1 block text-sm text-dust">{label}</span>
    <select aria-label={label} className="field" value={value} onChange={(e) => onPick(e.target.value)}>{options.map((o) => <option key={o} value={o}>{name(o)}</option>)}</select>
  </label>
)

function Notes() {
  const [letter, setLetter] = useState('E')
  const lowest = 40 + mod12(pitchClass(letter) - 40)
  const spots = [lowest, lowest + 12, lowest + 24]
  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <Choices label="Note" options={LETTERS} value={letter} onPick={setLetter} />
        <button type="button" className="btn btn-main" onClick={() => play('notes', spots.map((n, i) => ({ at: i, notes: [n], lasts: 1 })), { bpm: 70, beats: 4 })}>Hear {letter} low, middle and high</button>
      </div>
      <div className="mt-5">
        <Fretboard tuning={STANDARD.tuning} mark={(_, __, midi) => (mod12(midi) === pitchClass(letter) ? { label: letter, strong: true } : null)} onPress={(m) => void hearNotes([m])} />
      </div>
    </>
  )
}

function Sharps() {
  const [flats, setFlats] = useState(false)
  const [string, setString] = useState(1)
  const [last, setLast] = useState<number | null>(null)
  const open = midiOf(STANDARD.tuning.notes[string]!)
  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <Pick label="String" value={String(string)} options={['0', '1', '2', '3', '4', '5']} name={(i) => `${STANDARD.tuning.notes[Number(i)]!.replace(/\d/, '')} (${['6th, thickest', '5th', '4th', '3rd', '2nd', '1st, thinnest'][Number(i)]})`} onPick={(i) => { setString(Number(i)); setLast(null) }} />
        <Choices label="Names" options={['Sharp names', 'Flat names']} value={flats ? 'Flat names' : 'Sharp names'} onPick={(v) => setFlats(v === 'Flat names')} />
      </div>
      <ol className="mt-5 flex gap-1.5 overflow-x-auto pb-2">
        {Array.from({ length: 13 }, (_, f) => {
          const name = pitchName(open + f, flats)
          const between = name.length > 1
          return (
            <li key={f} className="shrink-0 text-center">
              <button type="button" aria-label={`Fret ${f}, ${name}`} aria-pressed={last === f} className={`h-20 w-14 rounded-md border font-display text-2xl font-semibold ${last === f ? 'border-amber bg-amber text-room' : between ? 'border-edge bg-room' : 'border-edge bg-[#e9dcc3] text-room'}`} onClick={() => { setLast(f); void hearNotes([open + f]) }}>{name}</button>
              <span className="mt-1 block text-sm text-dust">{f === 0 ? 'open' : f}</span>
            </li>
          )
        })}
      </ol>
      <p className="mt-2">Dark boxes are the notes in between. Two pale ones side by side have nothing between them.</p>
    </>
  )
}

function Chords() {
  const [root, setRoot] = useState('G')
  const [kind, setKind] = useState<'major' | 'minor'>('major')
  const name = root + (kind === 'minor' ? 'm' : '')
  const c = chord(name)
  const base = 48 + pitchClass(root)
  const pitches = [base, base + (kind === 'minor' ? 3 : 4), base + 7]
  const shape = shapesFor(name, STANDARD.tuning)[0]
  const roles = ['Root', kind === 'minor' ? '3 frets up' : '4 frets up', kind === 'minor' ? '4 more' : '3 more']
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <Choices label="Root" options={['C', 'D', 'E', 'F', 'G', 'A', 'B']} value={root} onPick={setRoot} />
        <Choices label="Kind" options={['major', 'minor'] as const} value={kind} onPick={(k) => { setKind(k); void hearChord(root + (k === 'minor' ? 'm' : ''), STANDARD) }} />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-8">
        <div className="flex gap-2">
          {chordNotes(c).map((n, i) => (
            <button key={i} type="button" className={`rounded-lg border px-5 py-4 text-center ${i === 1 ? 'border-amber' : 'border-edge'} hover:bg-raised`} onClick={() => void hearNotes([pitches[i]!])}>
              <span className="block font-display text-3xl font-semibold">{n}</span><span className="text-sm text-dust">{roles[i]}</span>
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-main" onClick={() => void hearNotes(pitches)}>All three together</button>
        {shape && <div className="text-center"><p className="font-display text-2xl font-semibold">{name}</p><ChordDiagram shape={shape} size="small" /><button type="button" className="btn btn-quiet" onClick={() => void hearChord(name, STANDARD)}>Strum it</button></div>}
      </div>
    </>
  )
}

const COUNTS = ['1', 'and', '2', 'and', '3', 'and', '4', 'and']
function Rhythm() {
  const [on, setOn] = useState([true, false, true, true, false, true, true, true])
  const [bpm, setBpm] = useState(76)
  const step = useLab('rhythm', useCallback((s: number) => Math.floor((s * bpm) / 30) % 8, [bpm]))
  const start = (pattern: boolean[], speed: number) => {
    const strums = pattern.flatMap((yes, i) => (yes ? [{ i, next: 8 }] : [])).map((s, n, all) => ({ ...s, next: all[n + 1]?.i ?? 8 }))
    play('rhythm', [
      ...strums.map(({ i, next }) => ({ at: i / 2, notes: i % 2 ? notesOf('G', STANDARD).slice(2) : notesOf('G', STANDARD), up: i % 2 === 1, loudness: i % 2 ? 0.6 : 1, lasts: (next - i) / 2 })),
      ...[0, 1, 2, 3].map((b) => ({ at: b, click: b ? 'beat' as const : 'bar' as const })),
    ], { bpm: speed, beats: 4, loop: true })
  }
  const toggle = (i: number) => {
    const next = on.map((x, k) => (k === i ? !x : x))
    setOn(next)
    if (step !== null) start(next, bpm)
  }
  return (
    <>
      <ol className="grid max-w-2xl grid-cols-4 gap-2 sm:grid-cols-8">
        {COUNTS.map((c, i) => (
          <li key={i}>
            <button
              type="button" aria-pressed={on[i]} aria-label={`${c}${c === 'and' ? ` after ${COUNTS[i - 1]}` : ''}, ${i % 2 ? 'up' : 'down'} strum`}
              className={`flex h-24 w-full flex-col items-center justify-center rounded-lg border-2 ${step === i ? 'border-cream' : 'border-transparent'} ${on[i] ? 'bg-amber text-room' : 'bg-room text-dust'}`}
              onClick={() => toggle(i)}
            >
              <span aria-hidden className="text-3xl leading-none">{on[i] ? (i % 2 ? '↑' : '↓') : '·'}</span>
              <span className="mt-1 font-semibold">{c}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap items-end gap-4">
        <PlayStop playing={step !== null} onPlay={() => start(on, bpm)} />
        <Slider label="Speed" value={bpm} min={50} max={140} step={1} words={(v) => `${v} BPM`} onLive={never} onSave={(v) => { setBpm(v); if (step !== null) start(on, v) }} />
      </div>
    </>
  )
}

const SPEED_WORDS: [number, string][] = [[66, 'Slow. Room for a sad story.'], [90, 'Easy, like a slow walk.'], [116, 'Moving along. A good road song.'], [150, 'Lively. Feet start tapping.'], [999, 'Fast. Save this for a party.']]
function Tempo() {
  const [bpm, setBpm] = useState(80)
  const taps = useRef<number[]>([])
  const [tapped, setTapped] = useState(false)
  const beat = useLab('tempo', useCallback((s: number) => Math.floor((s * bpm) / 60 + 1e-6) % 4, [bpm]))
  const start = (speed: number) => play('tempo', [
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((b) => ({ at: b, notes: notesOf(b < 4 ? 'G' : 'C', STANDARD), loudness: b % 4 ? 0.5 : 1, lasts: 4 - (b % 4) })),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((b) => ({ at: b, click: b % 4 ? 'beat' as const : 'bar' as const })),
  ], { bpm: speed, beats: 8, loop: true })
  const change = (v: number) => {
    setBpm(v)
    if (beat !== null) start(v)
  }
  const tap = () => {
    taps.current = [...taps.current.slice(-9), performance.now()]
    setTapped(true)
    lab.stop()
    const found = tapTempo(taps.current)
    if (found) setBpm(Math.max(40, Math.min(200, found)))
  }
  return (
    <>
      <p className="font-display text-6xl font-semibold tabular-nums">{bpm} <span className="text-2xl text-dust">BPM</span></p>
      <p className="mt-1">{SPEED_WORDS.find(([top]) => bpm < top)![1]}</p>
      <div className="mt-4 flex gap-3" aria-hidden>{[0, 1, 2, 3].map((b) => <span key={b} className={`size-6 rounded-full ${beat === b ? 'bg-amber' : 'bg-line'}`} />)}</div>
      <div className="mt-5 flex flex-wrap items-end gap-4">
        <PlayStop playing={beat !== null} onPlay={() => start(bpm)} />
        <Slider label="Speed" value={bpm} min={40} max={200} step={1} words={(v) => `${v} BPM`} onLive={never} onSave={change} />
        <button type="button" className="btn" onClick={tap}>Tap the speed</button>
      </div>
      {tapped && <p className="mt-3 text-dust">Keep tapping in time with a song. The number follows after three taps.</p>}
    </>
  )
}

const METERS = {
  '4/4': { count: ['1', '2', '3', '4'], about: 'The most common of all. Steady, like walking.' },
  '3/4': { count: ['1', '2', '3'], about: 'A waltz. It turns round and round.' },
  '6/8': { count: ['1', '2', '3', '4', '5', '6'], about: 'Two big beats, each with three small ones inside. It rocks and rolls along.' },
} as const
function Meter() {
  const [which, setWhich] = useState<keyof typeof METERS>('4/4')
  const { count, about } = METERS[which]
  const { split } = meterOf(which)
  // In 6/8 the count is three times as quick as the foot, so slow the foot down.
  const bpm = split === 3 ? 56 : 96
  const now = useLab(`meter:${which}`, useCallback((s: number) => Math.floor((s * bpm * split) / 60 + 1e-6) % count.length, [bpm, split, count]))
  const strong = (i: number) => i === 0 || (which === '6/8' && i === 3)
  const start = () => {
    const c = notesOf('C', STANDARD)
    const g = notesOf('G', STANDARD)
    const bars = 4
    play(`meter:${which}`, Array.from({ length: bars * count.length }, (_, k) => {
      const i = k % count.length
      const notes = Math.floor(k / count.length) % 2 ? g : c
      return { at: k / split, notes: strong(i) ? notes.slice(0, 1) : notes.slice(-3), loudness: i === 0 ? 1 : strong(i) ? 0.75 : 0.35, lasts: (strong(i) ? 3 : 1) / split }
    }), { bpm, beats: (bars * count.length) / split, loop: true })
  }
  return (
    <>
      <Choices label="Time signature" options={Object.keys(METERS) as (keyof typeof METERS)[]} value={which} onPick={(w) => { lab.stop(); setWhich(w) }} />
      <p className="mt-3">{about}</p>
      <ol className="mt-5 flex flex-wrap items-center gap-4">
        {count.map((c, i) => <li key={c} className={`flex items-center justify-center rounded-full font-semibold ${i === 0 ? 'size-20 text-3xl' : strong(i) ? 'size-16 text-2xl' : 'size-12 text-lg'} ${now === i ? 'bg-amber text-room' : 'bg-room'}`}>{c}</li>)}
      </ol>
      <div className="mt-5 flex gap-2"><PlayStop playing={now !== null} onPlay={start} /></div>
    </>
  )
}

/** Chords in a row that light up as they play, four beats each. */
function ChordRow({ owner, chords, bpm = 92, numerals }: { owner: string; chords: readonly string[]; bpm?: number; numerals?: readonly string[] }) {
  const now = useLab(owner, useCallback((s: number) => Math.floor((s * bpm) / 240 + 1e-6) % chords.length, [bpm, chords.length]))
  const start = () => play(owner, chords.flatMap((c, i) => [0, 1, 2, 3].map((b) => ({ at: i * 4 + b, notes: notesOf(c, STANDARD), loudness: b ? 0.5 : 1, lasts: 4 - b }))), { bpm, beats: chords.length * 4, loop: true })
  return (
    <>
      <ol aria-label="Chords" className="mt-5 flex flex-wrap gap-3">
        {chords.map((c, i) => {
          const shape = shapesFor(c, STANDARD.tuning)[0]
          return (
            <li key={i}>
              <button type="button" aria-label={`Hear ${c}`} aria-current={now === i ? 'true' : undefined} className={`flex flex-col items-center rounded-lg border-2 bg-room px-3 pt-2 ${now === i ? 'border-amber' : 'border-transparent hover:bg-raised'}`} onClick={() => { lab.stop(); void hearChord(c, STANDARD) }}>
                <span className="font-display text-2xl font-semibold">{c}</span>
                {numerals && <span className="text-sm text-amber">{numerals[i]}</span>}
                {shape && <ChordDiagram shape={shape} size="small" />}
              </button>
            </li>
          )
        })}
      </ol>
      <div className="mt-5 flex gap-2"><PlayStop playing={now !== null} onPlay={start} /></div>
    </>
  )
}

function Progressions() {
  const [home, setHome] = useState('G')
  const [id, setId] = useState<string>('three')
  const pattern = PATTERNS.find((p) => p.id === id)!
  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <Pick label="Pattern" value={id} options={PATTERNS.map((p) => p.id)} name={(v) => PATTERNS.find((p) => p.id === v)!.name} onPick={(v) => { lab.stop(); setId(v) }} />
        <Pick label="Home chord" value={home} options={HOMES} onPick={(v) => { lab.stop(); setHome(v) }} />
      </div>
      <p className="mt-3">{pattern.about}</p>
      <ChordRow owner="progressions" chords={patternChords(home, pattern.steps)} />
    </>
  )
}

const PARTS = {
  Verse: { chords: ['G', 'C', 'G', 'D'], loudness: 0.55 },
  Chorus: { chords: ['C', 'G', 'D', 'G'], loudness: 1 },
  Bridge: { chords: ['Em', 'C', 'Em', 'D'], loudness: 0.7 },
} as const
type Part = keyof typeof PARTS
const SHAPES: { name: string; parts: Part[] }[] = [
  { name: 'Verse and chorus', parts: ['Verse', 'Chorus', 'Verse', 'Chorus'] },
  { name: 'With a bridge', parts: ['Verse', 'Chorus', 'Verse', 'Chorus', 'Bridge', 'Chorus'] },
  { name: 'Story song, no chorus', parts: ['Verse', 'Verse', 'Verse', 'Verse'] },
  { name: 'Chorus first', parts: ['Chorus', 'Verse', 'Chorus', 'Verse', 'Chorus'] },
]
const PART_LOOK: Record<Part, string> = { Verse: 'bg-wood', Chorus: 'bg-[#a8662a]', Bridge: 'bg-[#4d5a52]' }
function Structure() {
  const [parts, setParts] = useState<Part[]>(SHAPES[0]!.parts)
  const bpm = 132
  const now = useLab('structure', useCallback((s: number) => chordAt(parts.map(() => ({ beats: 8 })), (s * bpm) / 60, false)?.index ?? parts.length - 1, [parts]))
  const change = (p: Part[]) => { lab.stop(); setParts(p) }
  // Two beats for each chord, so a whole song shape goes by in under half a minute.
  const start = () => play('structure', parts.flatMap((p, i) => PARTS[p].chords.flatMap((c, k) => [0, 1].map((b) => ({ at: i * 8 + k * 2 + b, notes: notesOf(c, STANDARD), loudness: PARTS[p].loudness * (b ? 0.6 : 1), lasts: 2 - b })))), { bpm, beats: parts.length * 8 })
  return (
    <>
      <div className="flex flex-wrap gap-2">{SHAPES.map((s) => <button key={s.name} type="button" aria-pressed={s.parts.join() === parts.join()} className={`btn ${s.parts.join() === parts.join() ? 'border-amber text-amber' : ''}`} onClick={() => change(s.parts)}>{s.name}</button>)}</div>
      <ol aria-label="Song shape" className="mt-5 flex min-h-20 flex-wrap gap-2">
        {parts.map((p, i) => <li key={i} aria-current={now === i ? 'true' : undefined} className={`flex min-h-20 min-w-24 flex-col justify-end rounded-lg border-2 px-3 py-2 font-semibold ${PART_LOOK[p]} ${now === i ? 'border-amber' : 'border-transparent'}`}><span>{p}</span><span className="text-sm font-normal">{PARTS[p].chords.join(' ')}</span></li>)}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <PlayStop playing={now !== null} onPlay={start} />
        {(Object.keys(PARTS) as Part[]).map((p) => <button key={p} type="button" className="btn" disabled={parts.length >= 10} onClick={() => change([...parts, p])}>Add {p.toLowerCase()}</button>)}
        <button type="button" className="btn btn-quiet" disabled={parts.length < 2} onClick={() => change(parts.slice(0, -1))}>Take off the last one</button>
      </div>
      <p className="mt-3 text-sm text-dust">Each part goes by quickly here, so you can hear the whole shape at once.</p>
    </>
  )
}

/** The same scale around the middle of the neck, starting between low E and D sharp. */
const scaleFrom = (root: string, kind: ScaleKind) => {
  const base = 40 + mod12(pitchClass(root) - 40) + 12
  return [...scaleSteps(kind), 12].map((s) => base + s)
}
function Scales() {
  const [root, setRoot] = useState('G')
  const [kind, setKind] = useState<ScaleKind>('major')
  const names = scaleNotes(root, kind)
  const steps = stepsBetween(scaleSteps(kind))
  const midi = scaleFrom(root, kind)
  const now = useLab('scales', useCallback((s: number) => Math.min(7, Math.floor(s * 2 + 1e-6)), []))
  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <Pick label="Starting note" value={root} options={['C', 'D', 'E', 'F', 'G', 'A', 'B']} onPick={(v) => { lab.stop(); setRoot(v) }} />
        <Choices label="Scale" options={['major', 'minor'] as const} value={kind} onPick={(k) => { lab.stop(); setKind(k) }} />
        <PlayStop playing={now !== null} onPlay={() => play('scales', midi.map((n, i) => ({ at: i, notes: [n], lasts: i === 7 ? 2 : 1 })), { bpm: 120, beats: 9 })} />
      </div>
      <ol className="mt-5 flex flex-wrap items-center gap-1">
        {midi.map((m, i) => (
          <li key={i} className="flex items-center gap-1">
            <button type="button" aria-label={`Hear ${noteName(m)}, step ${i + 1}`} className={`size-14 rounded-full font-display text-xl font-semibold ${now === i ? 'bg-amber text-room' : 'bg-room hover:bg-raised'}`} onClick={() => { lab.stop(); void hearNotes([m]) }}>{names[i % 7]}</button>
            {i < 7 && <span className={`w-11 text-center text-sm ${steps[i] === 1 ? 'text-amber' : 'text-dust'}`}>{steps[i] === 1 ? 'half' : 'whole'}</span>}
          </li>
        ))}
      </ol>
      <div className="mt-5"><Fretboard tuning={STANDARD.tuning} mark={(_, __, m) => { const i = names.findIndex((n) => pitchClass(n) === mod12(m)); return i < 0 ? null : { label: names[i]!, strong: i === 0 } }} onPress={(m) => void hearNotes([m])} label="Every note of the scale on the neck" /></div>
    </>
  )
}

function Keys() {
  const [root, setRoot] = useState('G')
  const [kind, setKind] = useState<ScaleKind>('major')
  const [last, setLast] = useState<string | null>(null)
  const key = root + (kind === 'minor' ? 'm' : '')
  const family = keyChords(key)
  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <Pick label="Key" value={root} options={['C', 'D', 'E', 'F', 'G', 'A', 'B']} onPick={(v) => { setRoot(v); setLast(null) }} />
        <Choices label="Kind of key" options={['major', 'minor'] as const} value={kind} onPick={(k) => { setKind(k); setLast(null) }} />
      </div>
      <p className="mt-4">Notes in {keyName(key)}: <strong>{scaleNotes(root, kind).join(', ')}</strong></p>
      <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {family.map((c, i) => {
          const shape = shapesFor(c.chord, STANDARD.tuning)[0]
          const tense = c.numeral.includes('°')
          return (
            <li key={c.numeral}>
              <button type="button" aria-label={`Hear ${c.chord}, chord ${c.numeral}`} aria-pressed={last === c.chord} className={`flex h-full w-full flex-col items-center rounded-lg border-2 bg-room px-2 pt-2 hover:bg-raised ${last === c.chord ? 'border-amber' : 'border-transparent'} ${tense ? 'opacity-70' : ''}`} onClick={() => { setLast(c.chord); void hearChord(c.chord, STANDARD) }}>
                <span className="text-sm text-amber">{c.numeral}{i === 0 && ', home'}</span>
                <span className="font-display text-2xl font-semibold">{c.chord}</span>
                {tense ? <span className="my-auto pb-2 text-center text-sm text-dust">Tense, and seldom used</span> : shape && <ChordDiagram shape={shape} size="small" />}
              </button>
            </li>
          )
        })}
      </ol>
    </>
  )
}

function Intervals() {
  const [size, setSize] = useState(7)
  const root = 45
  const both = [root, root + size]
  return (
    <>
      <Choices label="Distance in frets" options={INTERVALS.map((_, i) => i)} value={size} onPick={(s) => { setSize(s); play('intervals', [{ at: 0, notes: [root], lasts: 1 }, { at: 1, notes: [root + s], lasts: 1 }, { at: 2, notes: [root, root + s] }], { bpm: 80, beats: 4.5 }) }} />
      <p className="mt-4 font-display text-3xl font-semibold">{INTERVALS[size]!.name}</p>
      <p className="mt-1">{size} {size === 1 ? 'fret' : 'frets'}. {INTERVALS[size]!.feel}</p>
      <button type="button" className="btn btn-main mt-3" onClick={() => play('intervals', [{ at: 0, notes: [root], lasts: 1 }, { at: 1, notes: [root + size], lasts: 1 }, { at: 2, notes: both }], { bpm: 80, beats: 4.5 })}>Hear it again</button>
      <div className="mt-5"><Fretboard tuning={STANDARD.tuning} mark={(s, f, m) => (s === 1 && f === 0 ? { label: 'A', strong: true } : s === 1 && f === size ? { label: pitchName(m), strong: false } : null)} onPress={(m) => void hearNotes([m])} label="The two notes on the A string" /></div>
    </>
  )
}

function Circle() {
  const [key, setKey] = useState('G')
  const { left, right } = circleNeighbors(key)
  const minor = relativeMinor(key)
  const at = (i: number, r: number) => ({ left: `${50 + r * Math.sin((i * Math.PI) / 6)}%`, top: `${50 - r * Math.cos((i * Math.PI) / 6)}%` })
  const look = (k: string) => (k === key ? 'border-amber bg-amber text-room' : k === left || k === right ? 'border-amber bg-raised' : 'border-edge bg-room')
  return (
    <div className="flex flex-wrap items-center gap-10">
      <div role="group" aria-label="Circle of fifths" className="wood relative aspect-square w-full max-w-[26rem] rounded-full">
        <div aria-hidden className="absolute inset-[29%] rounded-full bg-panel" />
        {CIRCLE.map((k, i) => (
          <button
            key={k} type="button" aria-pressed={k === key} aria-label={`${k} major${k === left ? ', left neighbor' : k === right ? ', right neighbor' : ''}`} style={at(i, 40)}
            className={`absolute flex size-[15%] -translate-1/2 items-center justify-center rounded-full border-2 font-display text-xl font-semibold ${look(k)}`}
            onClick={() => { lab.stop(); setKey(k); void hearChord(k, STANDARD) }}
          >
            {k}
          </button>
        ))}
        {CIRCLE.map((k, i) => <span key={k} aria-hidden style={at(i, 24.5)} className={`absolute -translate-1/2 text-sm ${k === key ? 'font-bold text-amber' : ''}`}>{relativeMinor(k)}</span>)}
        <div className="absolute inset-[34%] flex flex-col items-center justify-center text-center">
          <span className="font-display text-3xl font-semibold">{key}</span><span className="text-sm text-dust">and {minor}</span>
        </div>
      </div>
      <div className="min-w-60 flex-1">
        <p className="text-lg" role="status">The three main chords in {key} major are <strong>{key}</strong>, <strong>{left}</strong> and <strong>{right}</strong>. Its relative minor is <strong>{minor}</strong>.</p>
        <ChordRow owner={`circle:${key}`} chords={[key, left, right, key]} numerals={['I', 'IV', 'V', 'I']} />
      </div>
    </div>
  )
}

export const ACTIVITIES: Record<ActivityId, () => ReactNode> = {
  notes: Notes, sharps: Sharps, chords: Chords, rhythm: Rhythm, tempo: Tempo, meter: Meter, progressions: Progressions,
  structure: Structure, scales: Scales, keys: Keys, intervals: Intervals, circle: Circle,
}
