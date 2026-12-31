import { LessonLink } from '../../components/LessonLink'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { formatDate, songTitle } from '../../components/format'
import { attempt } from '../../components/notices'
import { trackWrite } from '../../data/drafts'
import { useProgression, useProgressions, useSongs } from '../../data/hooks'
import { createProgression } from '../../data/progressions'
import { Desk } from '../workshop/Desk'
import { ProgressionEditor } from './ProgressionEditor'

/** Every progression, in songs or not. */
export function ProgressionsPage() {
  const all = useProgressions()
  const songs = useSongs()
  const navigate = useNavigate()
  if (!all || !songs) return null
  const make = () => attempt('Making a progression', async () => navigate(`/workshop/chords/${await trackWrite(() => createProgression(null))}`))
  return (
    <Desk title="Chord progressions">
      <p className="max-w-2xl text-dust">Try chords here without deciding what they’re for. You can give a progression to a song later.</p>
      <div className="mt-2"><LessonLink topic="progressions" /></div>
      <button type="button" className="btn btn-main mt-5" onClick={() => void make()}>New progression</button>
      {all.length === 0 && <p className="mt-8 text-dust">None yet.</p>}
      <ul className="mt-6 divide-y divide-line">
        {all.map((p) => {
          const song = songs.find((s) => s.id === p.songId)
          return (
            <li key={p.id}>
              <Link to={song ? `/workshop/${song.id}/chords` : `/workshop/chords/${p.id}`} className="block rounded-lg px-3 py-4 hover:bg-panel">
                <span className="font-display text-2xl">{p.name || 'Unnamed progression'}</span>
                <span className="block">{p.chords.map((c) => c.chord).join('  ') || 'No chords yet'}</span>
                <span className="block text-sm text-dust">{song ? `In ${songTitle(song)}` : 'No song yet'}, changed {formatDate(p.updatedAt)}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Desk>
  )
}

export function ProgressionPage() {
  const { id = '' } = useParams()
  const p = useProgression(id)
  const songs = useSongs()
  if (p === undefined || !songs) return null
  const song = songs.find((s) => s.id === p?.songId) ?? null
  return (
    <Desk title="Chord progression" nav={<Link className="link" to="/workshop/chords">All progressions</Link>}>
      {p && p.deletedAt === null ? <ProgressionEditor key={p.id} progression={p} song={song} songs={songs} /> : (
        <p>That progression isn’t here. It may be in the <Link className="link" to="/songs/trash">trash</Link>.</p>
      )}
      {song && <p className="mt-4">This one belongs to <Link className="link" to={`/workshop/${song.id}/chords`}>{songTitle(song)}</Link>.</p>}
    </Desk>
  )
}
