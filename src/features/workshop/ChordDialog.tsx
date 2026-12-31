import { useState } from 'react'
import { ChordDiagram } from '../../components/ChordDiagram'
import { Dialog } from '../../components/Dialog'
import { attempt } from '../../components/notices'
import { trackWrite } from '../../data/drafts'
import { changeChord, removeChord, shiftChord } from '../../data/songs'
import type { Section } from '../../data/types'
import { chordName, parseChord, sounding } from '../../music/chords'
import { shapesFor } from '../../music/shapes'
import { hearChord, type Setup } from '../../studio/chordSound'

/** Change, move or remove one chord above the lyrics. */
export function ChordDialog({ section, markId, setup, onClose }: { section: Section | undefined; markId: string; setup: Setup; onClose: () => void }) {
  const mark = section?.chords?.find((c) => c.id === markId)
  const [text, setText] = useState(mark?.chord ?? '')
  if (!section || !mark) return null
  const read = parseChord(text)
  const shape = shapesFor(mark.chord, setup.tuning)[0]
  const word = section.lyrics.slice(mark.at).match(/^[^\s-]+/)?.[0]
  const run = (what: string, change: () => Promise<unknown>) => void attempt(what, () => trackWrite(change))
  const save = () => {
    if (read && chordName(read) !== mark.chord) run('Changing the chord', () => changeChord(section.id, markId, chordName(read)))
  }
  return (
    <Dialog title={`${mark.chord}${word ? ` over “${word}”` : ''}`} onClose={onClose}>
      <div className="flex items-start gap-5">
        {shape && <ChordDiagram shape={shape} />}
        <div className="space-y-3">
          {setup.capo > 0 && <p className="text-sm text-dust">Sounds as {sounding(mark.chord, setup.capo)} with the capo on {setup.capo}.</p>}
          <button type="button" className="btn" onClick={() => void hearChord(mark.chord, setup)}>Hear it</button>
          <label className="block">
            <span className="mb-1 block text-sm text-dust">Change it to</span>
            <input className="field" value={text} aria-invalid={!read} onChange={(e) => setText(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && save()} />
          </label>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => run('Moving the chord', () => shiftChord(section.id, markId, -1))}>Move a word back</button>
        <button type="button" className="btn" onClick={() => run('Moving the chord', () => shiftChord(section.id, markId, 1))}>Move a word on</button>
        <button type="button" className="btn" onClick={() => { run('Removing the chord', () => removeChord(section.id, markId)); onClose() }}>Remove</button>
        <button type="button" className="btn btn-main" onClick={() => { save(); onClose() }}>Done</button>
      </div>
    </Dialog>
  )
}
