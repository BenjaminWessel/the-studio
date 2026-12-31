import { useState } from 'react'
import { Dialog } from '../../components/Dialog'
import { attempt } from '../../components/notices'
import { trackWrite } from '../../data/drafts'
import { createTuning } from '../../data/tunings'
import { midiOf, noteName } from '../../music/notes'
import { findTuning } from '../../music/tunings'
import { hearNotes } from '../../studio/chordSound'

const STANDARD = findTuning('standard')!.notes
const NAMES = ['6th string (thickest)', '5th string', '4th string', '3rd string', '2nd string', '1st string (thinnest)']

export function TuningEditor({ from, onDone, onClose }: { from: readonly string[]; onDone: (id: string) => void; onClose: () => void }) {
  const [name, setName] = useState('')
  const [notes, setNotes] = useState([...from])
  const tight = notes.filter((n, i) => midiOf(n) - midiOf(STANDARD[i]!) > 2)
  const save = () => attempt('Saving the tuning', async () => {
    onDone(await trackWrite(() => createTuning(name, notes)))
    onClose()
  })
  return (
    <Dialog title="Make a tuning" onClose={onClose}>
      <label className="block">
        <span className="mb-1 block text-sm text-dust">Name</span>
        <input className="field" placeholder="Porch tuning" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {NAMES.map((label, i) => {
          const usual = midiOf(STANDARD[i]!)
          return (
            <label key={label}>
              <span className="mb-1 block text-sm text-dust">{label}</span>
              <select className="field" value={notes[i]} onChange={(e) => { setNotes(notes.map((n, k) => (k === i ? e.target.value : n))); void hearNotes([midiOf(e.target.value)]) }}>
                {Array.from({ length: 13 }, (_, k) => noteName(usual - 7 + k)).map((n) => <option key={n} value={n}>{n}{n === STANDARD[i] ? ' (standard)' : ''}</option>)}
              </select>
            </label>
          )
        })}
      </div>
      {tight.length > 0 && <p className="mt-4 text-alarm">Tuning a string more than two steps above normal can snap it or strain the guitar. A lower tuning with a capo is safer.</p>}
      <p className="mt-4 text-sm text-dust">There’s no hand-made chord list for your own tunings. The studio works out shapes from the notes instead.</p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn" onClick={() => void hearNotes(notes.map(midiOf), 0.12)}>Hear it</button>
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-main" onClick={() => void save()}>Save tuning</button>
      </div>
    </Dialog>
  )
}
