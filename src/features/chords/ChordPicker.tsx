import { useState, type FormEvent } from 'react'
import { ChordDiagram } from '../../components/ChordDiagram'
import { chordName, keyChords, parseChord, sounding } from '../../music/chords'
import { isKey, keyName, shapeKey } from '../../music/keys'
import { shapesFor } from '../../music/shapes'
import { hearChord, type Setup } from '../../studio/chordSound'

const COMMON = ['C', 'G', 'D', 'A', 'E', 'F', 'Am', 'Em', 'Dm', 'Bm', 'G7', 'D7', 'A7', 'Cadd9']

/** Type a chord or tap one. With a key set, the chords that belong to it come first. */
export function ChordPicker({ setup, songKey, recent = [], verb, onPick, disabled }: {
  setup: Setup
  /** The key the song sounds in. */
  songKey: string | null
  recent?: string[]
  verb: string
  onPick: (chord: string) => void
  disabled?: boolean
}) {
  const [text, setText] = useState('')
  const [last, setLast] = useState<string | null>(null)
  const typed = parseChord(text)
  const shapes = songKey && isKey(songKey) ? shapeKey(songKey, setup.capo) : null
  const fits = shapes ? keyChords(shapes).filter((k) => !k.chord.endsWith('dim')).map((k) => k.chord) : []
  const pick = (name: string) => {
    void hearChord(name, setup)
    setLast(name)
    onPick(name)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!typed) return
    pick(chordName(typed))
    setText('')
  }
  const shape = last ? shapesFor(last, setup.tuning)[0] : undefined
  const row = (label: string, chords: string[]) => chords.length > 0 && (
    <div>
      <p className="mb-1 text-sm text-dust">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {chords.map((c) => (
          <button
            key={c} type="button" disabled={disabled} aria-label={`${verb} ${c}`} className="btn min-w-12 px-3"
            // Keeps the cursor in the lyrics, so the chord lands where you were.
            onMouseDown={(e) => e.preventDefault()} onClick={() => pick(c)}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="min-w-64 flex-1 space-y-3">
        {row('Used so far', recent)}
        {shapes && row(setup.capo ? `Fit ${keyName(songKey!)} (as ${shapes} shapes with the capo on ${setup.capo})` : `Fit ${keyName(songKey!)}`, fits.filter((c) => !recent.includes(c)))}
        {row(shapes ? 'Other common chords' : 'Common chords', COMMON.filter((c) => !fits.includes(c) && !recent.includes(c)))}
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          <label>
            <span className="mb-1 block text-sm text-dust">Or type any chord</span>
            <input className="field w-40" placeholder="F#m7" value={text} aria-invalid={text !== '' && !typed} onChange={(e) => setText(e.target.value)} />
          </label>
          <button className="btn" disabled={disabled || !typed}>{verb}</button>
          {text && !typed && <p className="basis-full text-sm text-alarm">That’s not a chord the studio knows. Try something like Am, G7 or D/F#.</p>}
        </form>
      </div>
      {shape && (
        <figure className="text-center">
          <ChordDiagram shape={shape} size="small" />
          <figcaption className="text-sm">{last}{setup.capo > 0 && <span className="block text-dust">sounds as {sounding(last!, setup.capo)}</span>}</figcaption>
        </figure>
      )}
    </div>
  )
}
