import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../../components/Dialog'
import { formatDate, songTitle, STATUS_NAMES } from '../../components/format'
import { attempt, notify } from '../../components/notices'
import { flushDrafts } from '../../data/drafts'
import { useSongSearch, useSongs } from '../../data/hooks'
import { trashSong, untrashSong } from '../../data/songs'
import type { Song } from '../../data/types'
import { useCreateSong } from './useCreateSong'

export function SongsPage() {
  const [search, setSearch] = useState('')
  const [title, setTitle] = useState('')
  const [deleting, setDeleting] = useState<Song | null>(null)
  const all = useSongs()
  const found = useSongSearch(search)
  const create = useCreateSong()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void create(title)
  }
  const trash = (song: Song) =>
    attempt('Deleting the song', async () => {
      await flushDrafts()
      await trashSong(song.id)
      notify(`“${songTitle(song)}” is in the trash.`, {
        label: 'Undo', run: () => void attempt('Bringing the song back', () => untrashSong(song.id)),
      })
    })

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-5xl">My Songs</h1>
        <Link to="/songs/trash" className="btn btn-quiet">Open the trash</Link>
      </div>

      <form onSubmit={submit} className="mt-8 flex max-w-2xl flex-wrap items-end gap-2">
        <label className="min-w-56 flex-1">
          <span className="mb-1 block text-sm text-dust">New song title (you can change it later)</span>
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <button className="btn btn-main">Create song</button>
      </form>

      {all && all.length > 0 && (
        <label className="mt-6 block max-w-2xl">
          <span className="mb-1 block text-sm text-dust">Search titles, lyrics and notes</span>
          <input type="search" className="field" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      )}

      {all?.length === 0 && <p className="mt-10 text-lg text-dust">No songs yet. Create one above, even without a title.</p>}
      {all && all.length > 0 && found?.length === 0 && <p className="mt-10 text-lg text-dust">Nothing matches “{search}”.</p>}

      <ul className="mt-8 divide-y divide-line">
        {found?.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-4">
            <Link to={`/songs/${s.id}`} className="min-w-56 flex-1 rounded-lg px-3 py-4 hover:bg-panel">
              <span className="block font-display text-2xl">{songTitle(s)}</span>
              <span className="text-sm text-dust">
                {[STATUS_NAMES[s.status], s.key && `key of ${s.key}`, s.bpm && `${s.bpm} BPM`, `changed ${formatDate(s.updatedAt)}`]
                  .filter(Boolean).join(', ')}
              </span>
            </Link>
            <button type="button" className="btn btn-quiet" aria-label={`Delete ${songTitle(s)}`} onClick={() => setDeleting(s)}>
              Delete
            </button>
          </li>
        ))}
      </ul>

      {deleting && (
        <ConfirmDialog
          title={`Delete “${songTitle(deleting)}”?`} confirm="Move to trash"
          onConfirm={() => void trash(deleting)} onClose={() => setDeleting(null)}
        >
          It goes to the trash with its lyrics and versions. You can bring it back any time.
        </ConfirmDialog>
      )}
    </>
  )
}
