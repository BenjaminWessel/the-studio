import { LessonLink } from '../../components/LessonLink'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { songTitle } from '../../components/format'
import { Term } from '../../components/Term'
import { useProgressions, useSongs, useTunings } from '../../data/hooks'
import { chordPitches, parseChord, sounding } from '../../music/chords'
import { C_SCALE, capoRecipes, harmonicaFit, harpsFor, readTab, reed, reedLetter, reedMidi, tabName, TUNES, type Reed, type Step } from '../../music/harmonica'
import { isKey, keyName, shapeKey } from '../../music/keys'
import { mod12, pitchClass } from '../../music/notes'
import { chordPlayer, playChords, setupOf } from '../../studio/chordSound'
import { harpPlayer, hearReed, playSteps, useHarp } from '../../studio/harp'
import { useCurrentChord } from '../chords/usePlaying'

const HOLES = Array.from({ length: 10 }, (_, i) => i + 1)
const SHAPE_KEYS = ['C', 'G', 'D', 'A', 'E', 'F', 'Am', 'Em', 'Dm', 'Bm']

export function HarmonicaPage() {
  const { playing, step } = useHarp()
  const steps: Step[] = playing === 'scale' ? C_SCALE : readSteps(playing)
  const lit = steps[step]?.reed ?? null
  useEffect(() => () => {
    harpPlayer.stop()
    chordPlayer.stop()
  }, [])
  return (
    <div className="space-y-12">
      <section aria-labelledby="chart-heading">
        <h2 id="chart-heading" className="text-3xl">Your C harmonica</h2>
        <p className="mt-2 max-w-2xl text-dust">Press a hole to hear it. The top row is <strong className="text-cream">blow</strong>: breathe out. The bottom row is <strong className="text-cream">draw</strong>: breathe in. The small number is the <Term id="octave">octave</Term>.</p>
        <Chart lit={(r) => r === lit} />
        <div className="mt-6 grid max-w-4xl gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-xl">Why two notes in each hole?</h3>
            <p className="mt-1">Behind each hole are two thin metal strips called reeds. One moves when you blow and the other moves when you draw. So each hole gives you two different notes, and playing a tune means changing hole and changing breath.</p>
          </div>
          <div>
            <h3 className="text-xl">Two chords for free</h3>
            <p className="mt-1">Blow into holes 1, 2 and 3 together and you get C, E and G: a C chord. Draw on 2, 3 and 4 together and you get G, B and D: a G chord. That’s why it fits songs in C and G so well.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="scale-heading">
        <h2 id="scale-heading" className="text-3xl">C major scale</h2>
        <p className="mt-2 max-w-2xl text-dust">Start in the middle, on hole 4. A plain number means blow. A minus sign means draw. Watch out at hole 7, where the pattern flips and you draw first.</p>
        <Tab id="scale" steps={C_SCALE} bpm={80} />
      </section>

      <section aria-labelledby="tunes-heading">
        <h2 id="tunes-heading" className="text-3xl">Tunes to learn</h2>
        <p className="mt-2 max-w-2xl text-dust">All old enough to belong to everybody. Listen first, then play along slowly.</p>
        <ul className="mt-4 space-y-4">
          {TUNES.map((t) => (
            <li key={t.id} className="panel p-5">
              <h3 className="text-2xl">{t.title}</h3>
              <p className="mt-1 text-sm text-dust">{t.about}</p>
              <Tab id={t.id} steps={readTab(t.tab)} bpm={t.bpm} />
            </li>
          ))}
        </ul>
      </section>

      <KeyFinder />
      <PlayAlong />

      <section aria-labelledby="ways-heading">
        <h2 id="ways-heading" className="text-3xl">Ways of playing</h2>
        <dl className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
          {TECHNIQUES.map(([name, text]) => (
            <div key={name}><dt className="font-semibold text-amber">{name}</dt><dd className="mt-0.5">{text}</dd></div>
          ))}
        </dl>
      </section>
    </div>
  )
}

const readSteps = (id: string | null) => {
  const tune = TUNES.find((t) => t.id === id)
  return tune ? readTab(tune.tab) : []
}

const TECHNIQUES = [
  ['One clean note', 'Pucker your lips as if you were about to whistle, and tilt the back of the harmonica up slightly. If you hear two notes, make the opening smaller. This takes a week or two, so don’t worry if it’s messy.'],
  ['Breathe from low down', 'Let the air come from your belly, not your cheeks. Soft breath sounds better than hard breath, and saves the reeds.'],
  ['Hand wah', 'Cup your hands around the back, then open and close them while you hold a note. With a neck holder your hands are on the guitar, so you’ll have to do without this one.'],
  ['Chords and rhythm', 'Play three holes at once and breathe in and out in time, like a train. It works well between sung lines.'],
  ['Vibrato', 'Make a held note waver with a gentle pulse in your throat, like a very soft cough. Slow is prettier than fast.'],
  ['Bending', 'Reshaping your mouth to pull a draw note lower, most often on holes 1 to 4 and 6. It’s the bluesy sound, and it’s hard. Leave it until single notes are easy, and don’t force it with extra air.'],
] as const

function Chart({ lit, faded }: { lit: (r: Reed) => boolean; faded?: (r: Reed) => boolean }) {
  const key = (r: Reed) => (
    <button
      type="button" aria-label={`Hole ${r.hole} ${r.breath}, ${r.note}`} data-lit={lit(r)}
      className={`h-16 w-full rounded-md border font-display text-2xl font-semibold ${lit(r) ? 'border-amber bg-amber text-room' : 'border-edge bg-panel hover:bg-raised'} ${faded?.(r) ? 'opacity-40' : ''}`}
      onClick={() => void hearReed(r)}
    >
      {reedLetter(r)}<sub className="font-sans text-xs font-normal">{r.note.slice(-1)}</sub>
    </button>
  )
  return (
    <div className="mt-4 overflow-x-auto pb-2">
      <div className="grid min-w-[40rem] grid-cols-[3.5rem_repeat(10,minmax(0,1fr))] gap-1.5">
        <span className="self-center text-sm text-dust">Blow</span>
        {HOLES.map((h) => <div key={h}>{key(reed(h, 'blow'))}</div>)}
        <span className="self-center text-sm text-dust">Hole</span>
        {HOLES.map((h) => <span key={h} className="wood rounded py-1 text-center font-semibold">{h}</span>)}
        <span className="self-center text-sm text-dust">Draw</span>
        {HOLES.map((h) => <div key={h}>{key(reed(h, 'draw'))}</div>)}
      </div>
    </div>
  )
}

function Tab({ id, steps, bpm }: { id: string; steps: Step[]; bpm: number }) {
  const { playing, step } = useHarp()
  const [slow, setSlow] = useState(false)
  const mine = playing === id
  return (
    <>
      <ol className="mt-3 flex flex-wrap gap-1">
        {steps.map((s, i) => (
          <li key={i} className={`min-w-10 rounded px-1.5 py-1 text-center ${mine && step === i ? 'bg-amber text-room' : 'bg-room'}`}>
            {s.reed ? <><span className="block font-semibold">{tabName(s.reed)}</span><span className="block text-xs">{reedLetter(s.reed)}</span></> : <span className="text-xs">rest</span>}
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => (mine ? harpPlayer.stop() : void playSteps(id, steps, slow ? bpm * 0.6 : bpm))}>{mine ? 'Stop' : 'Listen'}</button>
        <button type="button" className={`btn ${slow ? 'border-amber text-amber' : ''}`} aria-pressed={slow} disabled={mine} onClick={() => setSlow(!slow)}>Slowly</button>
      </div>
    </>
  )
}

/** Goes from what your hands play to what people hear, and says whether the harmonica fits. */
function KeyFinder() {
  const songs = useSongs()?.filter((s) => s.key && isKey(s.key)) ?? []
  const [shapes, setShapes] = useState('G')
  const [capo, setCapo] = useState(0)
  // Going up by the capo is the same as going "down" by what's left of the octave.
  const heard = shapeKey(shapes, 12 - capo)
  const fit = harmonicaFit(heard)
  const major = !heard.endsWith('m')
  const harps = major ? harpsFor(heard) : null
  return (
    <section aria-labelledby="keys-heading">
      <h2 id="keys-heading" className="text-3xl">Will it fit my song?</h2>
      <p className="mt-2 max-w-2xl text-dust">What counts is the <Term id="key">key</Term> people hear, not the shapes your hand makes. A capo changes one but not the other.</p>
      <LessonLink topic="keys" />
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label>
          <span className="mb-1 block text-sm text-dust">I play shapes in the key of</span>
          <select aria-label="I play shapes in the key of" className="field" value={shapes} onChange={(e) => setShapes(e.target.value)}>
            {[...new Set([...SHAPE_KEYS, shapes])].map((k) => <option key={k} value={k}>{keyName(k)}</option>)}
          </select>
        </label>
        <label>
          <span className="mb-1 block text-sm text-dust">with a capo on</span>
          <select aria-label="with a capo on" className="field" value={capo} onChange={(e) => setCapo(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i}>{i === 0 ? 'No capo' : `Fret ${i}`}</option>)}
          </select>
        </label>
        {songs.length > 0 && (
          <label>
            <span className="mb-1 block text-sm text-dust">or read it from a song</span>
            <select aria-label="or read it from a song" className="field" value="" onChange={(e) => {
              const song = songs.find((s) => s.id === e.target.value)!
              setCapo(song.capo % 12)
              setShapes(shapeKey(song.key!, song.capo))
            }}>
              <option value="" disabled>Choose a song</option>
              {songs.map((s) => <option key={s.id} value={s.id}>{songTitle(s)} (sounds in {s.key})</option>)}
            </select>
          </label>
        )}
      </div>
      <div role="status" className="mt-4 max-w-2xl rounded-lg bg-raised px-4 py-3">
        <p className="text-lg"><strong className={fit.suits ? 'text-amber' : ''}>{fit.suits ? 'Yes, it fits.' : 'Not a natural fit.'}</strong> {keyName(shapes)} shapes{capo ? ` with a capo on ${capo}` : ' with no capo'} sound in {keyName(heard)}.</p>
        <p className="mt-1">{fit.why}</p>
        {!fit.suits && harps && <p className="mt-1">For this one you’d want a {harps.straight} harmonica, or a {harps.cross} harmonica for the bluesier sound. Or change the capo, using the list below.</p>}
      </div>
      <h3 className="mt-6 text-xl">Capo spots that suit a C harmonica</h3>
      <table className="mt-2 text-left">
        <thead><tr className="text-sm text-dust"><th className="pr-8 font-normal">Play these shapes</th><th className="pr-8 font-normal">Capo</th><th className="font-normal">It sounds in</th></tr></thead>
        <tbody>
          {capoRecipes().map((r) => (
            <tr key={r.shapes + r.capo}><td className="py-1 pr-8 font-semibold">{r.shapes}</td><td className="pr-8">{r.capo === 0 ? 'none' : `fret ${r.capo}`}</td><td>{r.sounds}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** Loops a saved progression and lights up the holes that belong to the chord of the moment. */
function PlayAlong() {
  const all = useProgressions()?.filter((p) => p.chords.length > 0) ?? []
  const songs = useSongs() ?? []
  const tunings = useTunings()
  const [chosen, setChosen] = useState('')
  const p = all.find((x) => x.id === chosen) ?? all[0]
  const song = songs.find((s) => s.id === p?.songId) ?? null
  const now = useCurrentChord(p ? `harp:${p.id}` : '')
  if (!p) {
    return (
      <section aria-labelledby="along-heading">
        <h2 id="along-heading" className="text-3xl">Play along with your chords</h2>
        <p className="mt-2 text-dust">Save a progression first, then come back and it will loop here while you try notes. <Link className="link" to="/workshop/chords">Make a progression</Link></p>
      </section>
    )
  }
  const setup = setupOf(p, song, tunings)
  const current = now === null ? null : p.chords[now]!
  const shape = current && parseChord(sounding(current.chord, setup.capo))
  const inChord = new Set(shape ? [...chordPitches(shape), ...(shape.bass ? [pitchClass(shape.bass)] : [])] : [])
  return (
    <section aria-labelledby="along-heading">
      <h2 id="along-heading" className="text-3xl">Play along with your chords</h2>
      <p className="mt-2 max-w-2xl text-dust">The chords loop while you try notes, on the chart or on your real harmonica. Lit holes belong to the chord you’re hearing, so they’re safe places to land. The others work as steps on the way.</p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label>
          <span className="mb-1 block text-sm text-dust">Progression</span>
          <select aria-label="Progression" className="field" value={p.id} onChange={(e) => { chordPlayer.stop(); setChosen(e.target.value) }}>
            {all.map((x) => <option key={x.id} value={x.id}>{x.name}: {x.chords.map((c) => c.chord).join(' ')}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-main" disabled={now !== null} onClick={() => void playChords(`harp:${p.id}`, p.chords, setup, true)}>Play the chords</button>
        <button type="button" className="btn" disabled={now === null} onClick={() => chordPlayer.stop()}>Stop the chords</button>
        {current && <p className="font-display text-3xl font-semibold text-amber">{sounding(current.chord, setup.capo)}{setup.capo > 0 && <span className="font-sans text-base font-normal text-dust"> ({current.chord} shape)</span>}</p>}
      </div>
      <Chart lit={(r) => inChord.has(mod12(reedMidi(r)))} />
    </section>
  )
}
