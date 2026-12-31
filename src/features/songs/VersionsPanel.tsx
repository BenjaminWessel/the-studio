import { useState, type FormEvent } from 'react'
import { Dialog } from '../../components/Dialog'
import { formatDate, songTitle, STATUS_NAMES } from '../../components/format'
import { attempt, notify } from '../../components/notices'
import { Term } from '../../components/Term'
import { useTunings } from '../../data/hooks'
import { flushDrafts, trackWrite } from '../../data/drafts'
import { restoreSnapshot, takeSnapshot } from '../../data/snapshots'
import type { Snapshot } from '../../data/types'

/** Versions are taken from the database, so the latest typing has to be in it first. */
async function saveTypingFirst() {
  if (!(await flushDrafts())) throw new Error('Some text could not be saved first')
}

export function VersionsPanel({ songId, versions }: { songId: string; versions: Snapshot[] }) {
  const [name, setName] = useState('')
  const [viewing, setViewing] = useState<Snapshot | null>(null)

  const save = (e: FormEvent) => {
    e.preventDefault()
    void attempt('Saving the version', async () => {
      await saveTypingFirst()
      const version = await trackWrite(() => takeSnapshot(songId, name))
      setName('')
      notify(`Version “${version.name}” saved.`)
    })
  }
  const restore = (version: Snapshot) => {
    setViewing(null)
    void attempt('Going back to that version', async () => {
      await saveTypingFirst()
      const safety = await trackWrite(() => restoreSnapshot(version.id))
      notify(`You’re back on “${version.name}”. What you had is saved as “${safety.name}”.`)
    })
  }
  return (
    <section aria-labelledby="versions-heading">
      <h2 id="versions-heading" className="text-3xl"><Term id="version">Versions</Term></h2>
      <form onSubmit={save} className="mt-4 flex items-end gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-sm text-dust">Name this version</span>
          <input className="field" placeholder="First draft" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="btn">Save version</button>
      </form>
      {versions.length === 0 && <p className="mt-3 text-sm text-dust">No versions yet.</p>}
      <ol className="mt-4 border-l-2 border-wood">
        {versions.map((v) => (
          <li key={v.id} className="flex items-center justify-between gap-2 py-2 pl-4">
            <div className="min-w-0">
              <p className={`break-words ${v.kind === 'safety' ? 'text-dust' : 'font-semibold'}`}>{v.name}</p>
              <p className="text-sm text-dust">{formatDate(v.createdAt)}</p>
            </div>
            <button type="button" className="btn btn-quiet shrink-0" aria-label={`View ${v.name}`} onClick={() => setViewing(v)}>View</button>
          </li>
        ))}
      </ol>
      {viewing && <VersionDialog version={viewing} onClose={() => setViewing(null)} onRestore={() => restore(viewing)} />}
    </section>
  )
}

function VersionDialog({ version, onClose, onRestore }: { version: Snapshot; onClose: () => void; onRestore: () => void }) {
  const tuning = useTunings().find((t) => t.id === version.song.tuningId)
  const { song, sections } = version
  const facts = [
    STATUS_NAMES[song.status], song.key && `key of ${song.key}`, song.bpm && `${song.bpm} BPM`, song.timeSignature,
    tuning && `${tuning.name} tuning`, song.capo > 0 && `capo ${song.capo}`,
  ].filter(Boolean)
  return (
    <Dialog title={version.name} onClose={onClose} wide>
      <p className="text-sm text-dust">“{songTitle(song)}” on {formatDate(version.createdAt)}. {facts.join(', ')}.</p>
      <div className="my-6 space-y-5">
        {sections.map((s) => (
          <div key={s.id}>
            <h3 className="text-xl text-amber">{s.name}</h3>
            <p className={`whitespace-pre-wrap ${s.lyrics ? '' : 'text-dust'}`}>{s.lyrics || 'Empty'}</p>
          </div>
        ))}
        {song.notes && <div><h3 className="text-xl text-amber">Notes</h3><p className="whitespace-pre-wrap">{song.notes}</p></div>}
      </div>
      <p className="text-sm text-dust">Going back keeps what you have now. It’s saved as its own version first.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn" onClick={onClose}>Close</button>
        <button type="button" className="btn btn-main" onClick={onRestore}>Go back to this version</button>
      </div>
    </Dialog>
  )
}
