import { useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../../components/Dialog'
import { formatDate } from '../../components/format'
import { NextStep } from '../../components/NextStep'
import { attempt, notify } from '../../components/notices'
import { flushDrafts, trackWrite } from '../../data/drafts'
import { useSnapshots } from '../../data/hooks'
import { restoreSnapshot, takeSnapshot } from '../../data/snapshots'
import type { Section, Snapshot } from '../../data/types'
import { changedLines } from '../../words/text'
import { useDesk } from './SongDesk'

const NOW = 'now'

async function saveTypingFirst() {
  if (!(await flushDrafts())) throw new Error('Some text could not be saved first')
}

export function VersionsPage() {
  const { song, sections } = useDesk()
  const versions = useSnapshots(song.id)
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<{ left?: string; right?: string }>({})
  const [restoring, setRestoring] = useState<Snapshot | null>(null)
  if (!versions) return null

  const save = (e: FormEvent) => {
    e.preventDefault()
    void attempt('Saving the version', async () => {
      await saveTypingFirst()
      const version = await trackWrite(() => takeSnapshot(song.id, name))
      setName('')
      notify(`Version “${version.name}” saved. Keep writing. It won’t change.`)
    })
  }
  const restore = (version: Snapshot) =>
    attempt('Using those lyrics', async () => {
      await saveTypingFirst()
      const safety = await trackWrite(() => restoreSnapshot(version.id, 'lyrics'))
      setPicked({ left: safety.id, right: NOW })
      notify(`The song now has the lyrics from “${version.name}”. What you had is saved as “${safety.name}”.`)
    })

  const find = (id: string | undefined, fallback: string) => (id === NOW || versions.some((v) => v.id === id) ? id! : fallback)
  const left = find(picked.left, versions[0]?.id ?? NOW)
  const right = find(picked.right, NOW)
  const lyrics = (id: string) => versions.find((v) => v.id === id)?.sections ?? sections

  const column = (side: 'left' | 'right', id: string) => {
    const version = versions.find((v) => v.id === id)
    return (
      <div>
        <label className="block">
          <span className="mb-1 block text-sm text-dust">{side === 'left' ? 'Compare' : 'With'}</span>
          <select className="field" value={id} onChange={(e) => setPicked({ left, right, [side]: e.target.value })}>
            <option value={NOW}>The song now</option>
            {versions.map((v) => <option key={v.id} value={v.id}>{v.name} ({formatDate(v.createdAt)})</option>)}
          </select>
        </label>
        {version
          ? <button type="button" className="btn mt-2" onClick={() => setRestoring(version)}>Use these lyrics</button>
          : <p className="mt-2 flex min-h-11 items-center text-sm text-dust">What’s in the song at the moment</p>}
      </div>
    )
  }
  return (
    <>
      <h2 className="text-4xl">Lyric versions</h2>
      <p className="mt-2 max-w-2xl text-dust">Save the words as they are, then change them freely. These are the same versions you see on the song’s page.</p>
      <form onSubmit={save} className="mt-6 flex max-w-xl flex-wrap items-end gap-2">
        <label className="min-w-48 flex-1">
          <span className="mb-1 block text-sm text-dust">Name this version</span>
          <input className="field" placeholder="Sadder second verse" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="btn btn-main">Save version</button>
      </form>
      {versions.length === 0 ? (
        <div className="mt-8 max-w-2xl"><NextStep>save a version, change a few lines, then come back here to see both side by side.</NextStep></div>
      ) : (
        <div className="mt-10">
          <div className="grid grid-cols-2 gap-6">{column('left', left)}{column('right', right)}</div>
          <Comparison left={lyrics(left)} right={lyrics(right)} />
        </div>
      )}
      {restoring && (
        <ConfirmDialog
          title={`Use the lyrics from “${restoring.name}”?`} confirm="Use these lyrics"
          onConfirm={() => void restore(restoring)} onClose={() => setRestoring(null)}
        >
          The lyrics and sections go back to that version. The title, key and notes stay as they are. What you have now is saved as its own version first.
        </ConfirmDialog>
      )}
    </>
  )
}

function Comparison({ left, right }: { left: Section[]; right: Section[] }) {
  const rows = [...left.map((l) => [l, right.find((r) => r.id === l.id)] as const),
    ...right.filter((r) => !left.some((l) => l.id === r.id)).map((r) => [undefined, r] as const)]
    .filter(([l, r]) => l?.lyrics.trim() || r?.lyrics.trim())
  if (rows.length === 0) return <p className="mt-8 text-dust">Neither has any lyrics yet.</p>
  return (
    <>
      <p className="mt-6 text-sm text-dust">Lines with a bar beside them are different on the other side.</p>
      {rows.map(([l, r]) => {
        const [a, b] = changedLines(l?.lyrics ?? '', r?.lyrics ?? '')
        return (
          <div key={(l ?? r)!.id} className="mt-6 grid grid-cols-2 gap-6">
            <Lines section={l} changed={a} />
            <Lines section={r} changed={b} />
          </div>
        )
      })}
    </>
  )
}

function Lines({ section, changed }: { section: Section | undefined; changed: boolean[] }) {
  if (!section) return <p className="text-dust">Not in this version</p>
  return (
    <div>
      <h3 className="text-xl text-amber">{section.name || 'Unnamed section'}</h3>
      {section.lyrics.trim() ? section.lyrics.split('\n').map((line, i) => (
        <p key={i} className={`min-h-7 border-l-4 pl-3 break-words whitespace-pre-wrap ${changed[i] && line.trim() ? 'border-amber bg-raised' : 'border-transparent'}`}>
          {changed[i] && line.trim() && <span className="sr-only">Different: </span>}
          {line}
        </p>
      )) : <p className="text-dust">Empty</p>}
    </div>
  )
}
