import { Link } from 'react-router-dom'
import { formatDate, songTitle } from '../../components/format'
import { attempt, notify } from '../../components/notices'
import { useTrashedIdeas, useTrashedSongs } from '../../data/hooks'
import { untrashIdea } from '../../data/ideas'
import { untrashSong } from '../../data/songs'
import type { Song } from '../../data/types'

export function TrashPage() {
  const songs = useTrashedSongs()
  const ideas = useTrashedIdeas()
  const bringBack = (s: Song) =>
    attempt('Bringing the song back', async () => {
      await untrashSong(s.id)
      notify(`“${songTitle(s)}” is back in My Songs.`)
    })
  return (
    <>
      <Link to="/songs" className="link">Back to My Songs</Link>
      <h1 className="mt-4 text-5xl">Trash</h1>
      <p className="mt-2 text-dust">Deleted songs and ideas stay here until you want them back. Nothing is erased.</p>
      {songs?.length === 0 && ideas?.length === 0 && <p className="mt-10 text-lg text-dust">The trash is empty.</p>}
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
