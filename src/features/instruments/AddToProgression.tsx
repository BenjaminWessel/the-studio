import { useState } from 'react'
import { Link } from 'react-router-dom'
import { songTitle } from '../../components/format'
import { attempt } from '../../components/notices'
import { trackWrite } from '../../data/drafts'
import { useProgressions, useSongs } from '../../data/hooks'
import { addChords, createProgression } from '../../data/progressions'

/** Sends a chord to a saved progression, or starts a new one with it. */
export function AddToProgression({ chord, tuningId, capo }: { chord: string; tuningId: string; capo: number }) {
  const all = useProgressions() ?? []
  const songs = useSongs() ?? []
  const [chosen, setChosen] = useState('')
  const [sent, setSent] = useState<{ id: string; text: string } | null>(null)
  const target = all.find((p) => p.id === chosen)
  const send = () => attempt('Adding the chord', async () => {
    let id = target?.id
    if (id) await trackWrite(() => addChords(id!, [chord]))
    else id = await trackWrite(() => createProgression(null, [chord], { tuningId, capo }))
    setChosen(id)
    setSent({ id, text: target ? `${chord} added to “${target.name}”.` : `New progression started with ${chord}.` })
  })
  const song = songs.find((s) => s.id === target?.songId)
  const differs = target && (song?.tuningId ?? target.tuningId) !== tuningId
  return (
    <div>
      <div className="flex flex-wrap items-end gap-2">
        <label>
          <span className="mb-1 block text-sm text-dust">Send {chord} to a progression</span>
          <select aria-label="Which progression?" className="field" value={target ? chosen : ''} onChange={(e) => { setChosen(e.target.value); setSent(null) }}>
            <option value="">A new one</option>
            {all.map((p) => {
              const owner = songs.find((s) => s.id === p.songId)
              return <option key={p.id} value={p.id}>{p.name}{owner ? ` (${songTitle(owner)})` : ''}: {p.chords.map((c) => c.chord).join(' ')}</option>
            })}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => void send()}>Add {chord}</button>
      </div>
      <p aria-live="polite" className="mt-2 text-sm">
        {sent && <>{sent.text} <Link className="link" to={target?.songId ? `/workshop/${target.songId}/chords` : `/workshop/chords/${sent.id}`}>Open it</Link></>}
        {differs && <span className="block text-dust">That progression is in another tuning, so it will use a different shape for {chord}.</span>}
      </p>
    </div>
  )
}
