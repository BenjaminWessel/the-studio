import { Link } from 'react-router-dom'
import { formatDate, songTitle, STATUS_NAMES } from '../../components/format'
import { NextStep } from '../../components/NextStep'
import { useBackupOverdue, useRecentSongs } from '../../data/hooks'
import { useCreateSong } from '../songs/useCreateSong'
import { useCreateIdea } from '../workshop/useCreateIdea'
import { GuitarNeck } from './GuitarNeck'

export function HomePage() {
  const songs = useRecentSongs(5)
  const overdue = useBackupOverdue()
  const create = useCreateSong()
  const jot = useCreateIdea()
  return (
    <>
      <section className="panel overflow-hidden">
        <GuitarNeck />
        <div className="flex flex-wrap items-end justify-between gap-6 p-6 sm:p-8">
          <div>
            <h1 className="text-5xl sm:text-6xl">Pull up a chair</h1>
            <p className="mt-2 max-w-md text-lg text-dust">Start with a title, one line, or nothing at all.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-quiet" onClick={jot}>Jot down a line</button>
            <button type="button" className="btn btn-main px-7 py-3 text-xl" onClick={() => void create()}>Start Creating</button>
          </div>
        </div>
      </section>

      {overdue && (
        <p className="mt-6 rounded-lg bg-raised px-4 py-3">
          You have work that hasn’t been backed up in over a week.{' '}
          <Link className="link" to="/storage">Make a backup</Link>
        </p>
      )}

      <section className="mt-10">
        <h2 className="text-3xl">Pick up where you left off</h2>
        {songs?.length === 0 && (
          <p className="mt-3 text-dust">Your songs will show up here. Press Start Creating to open a blank one.</p>
        )}
        <ul className="mt-4 divide-y divide-line">
          {songs?.map((s) => (
            <li key={s.id}>
              <Link to={`/songs/${s.id}`} className="flex flex-wrap items-baseline justify-between gap-x-6 rounded-lg px-3 py-4 hover:bg-panel">
                <span className="font-display text-2xl">{songTitle(s)}</span>
                <span className="text-sm text-dust">{STATUS_NAMES[s.status]}, changed {formatDate(s.updatedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 max-w-3xl">
        {songs && (
          <NextStep>
            {songs.length === 0
              ? 'press Start Creating. You’ll get a blank song with places for each part. Nothing has to be good yet.'
              : 'open a song and add one line to it. One is enough for today.'}
          </NextStep>
        )}
        <p className="mt-6 text-sm text-dust">Recordings and practice progress will join this page once those rooms are built.</p>
      </div>
    </>
  )
}
