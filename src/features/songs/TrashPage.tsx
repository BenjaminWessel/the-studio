import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../../components/Dialog'
import { formatBytes, formatDate, formatTime, songTitle } from '../../components/format'
import { attempt, notify } from '../../components/notices'
import { useTrashedIdeas, useTrashedProgressions, useTrashedSongs, useTrashedTakes } from '../../data/hooks'
import { untrashProgression } from '../../data/progressions'
import { untrashIdea } from '../../data/ideas'
import { eraseTake, takeSeconds, TAKE_BYTES_PER_FRAME, untrashTake } from '../../data/takes'
import { untrashSong } from '../../data/songs'
import type { Song, Take } from '../../data/types'

export function TrashPage() {
  const songs = useTrashedSongs()
  const ideas = useTrashedIdeas()
  const takes = useTrashedTakes()
  const progressions = useTrashedProgressions()
  const [erasing, setErasing] = useState<Take | null>(null)
  const bringBack = (s: Song) =>
    attempt('Bringing the song back', async () => {
      await untrashSong(s.id)
      notify(`“${songTitle(s)}” is back in My Songs.`)
    })
  return (
    <>
      <Link to="/songs" className="link">Back to My Songs</Link>
      <h1 className="mt-4 text-5xl">Trash</h1>
      <p className="mt-2 text-dust">Deleted things stay here until you want them back. Only recordings can be erased for good, because they take up room, and only by you.</p>
      {songs?.length === 0 && ideas?.length === 0 && takes?.length === 0 && progressions?.length === 0 && <p className="mt-10 text-lg text-dust">The trash is empty.</p>}
      <ul className="mt-8 divide-y divide-line">
        {songs?.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div>
              <p className="font-display text-2xl">{songTitle(s)}</p>
              <p className="text-sm text-dust">Deleted {formatDate(s.deletedAt!)}</p>
            </div>
            <button type="button" className="btn" aria-label={`Bring back ${songTitle(s)}`} onClick={() => void bringBack(s)}>Bring back</button>
          </li>
        ))}
      </ul>
      {takes && takes.length > 0 && (
        <>
          <h2 className="mt-10 text-3xl">Recordings</h2>
          <ul className="mt-2 divide-y divide-line">
            {takes.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-sm text-dust">{formatTime(takeSeconds(t))}, {formatBytes(t.frames * TAKE_BYTES_PER_FRAME)}, deleted {formatDate(t.deletedAt!)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn" aria-label={`Bring back ${t.name}`} onClick={() => void attempt('Bringing it back', () => untrashTake(t.id))}>Bring back</button>
                  <button type="button" className="btn btn-quiet" aria-label={`Erase ${t.name} forever`} onClick={() => setErasing(t)}>Erase forever</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {erasing && (
        <ConfirmDialog
          title={`Erase “${erasing.name}” forever?`} confirm="Erase forever" onClose={() => setErasing(null)}
          onConfirm={() => void attempt('Erasing the recording', () => eraseTake(erasing.id))}
        >
          This can’t be undone. The only copy left would be in a backup you’ve already downloaded.
        </ConfirmDialog>
      )}
      {progressions && progressions.length > 0 && (
        <>
          <h2 className="mt-10 text-3xl">Chord progressions</h2>
          <ul className="mt-2 divide-y divide-line">
            {progressions.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-semibold">{p.name}: {p.chords.map((c) => c.chord).join(' ')}</p>
                  <p className="text-sm text-dust">Deleted {formatDate(p.deletedAt!)}</p>
                </div>
                <button type="button" className="btn" aria-label={`Bring back ${p.name}`} onClick={() => void attempt('Bringing it back', () => untrashProgression(p.id))}>Bring back</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {ideas && ideas.length > 0 && (
        <>
          <h2 className="mt-10 text-3xl">Loose ideas</h2>
          <ul className="mt-2 divide-y divide-line">
            {ideas.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="line-clamp-3 whitespace-pre-line">{i.text.trim() || 'Nothing written'}</p>
                  <p className="text-sm text-dust">{i.usedInSongId ? 'Moved into a song' : 'Deleted'} {formatDate(i.deletedAt!)}</p>
                </div>
                <button type="button" className="btn shrink-0" onClick={() => void attempt('Bringing the idea back', () => untrashIdea(i.id))}>Bring back idea</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
