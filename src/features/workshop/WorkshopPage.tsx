import { Link } from 'react-router-dom'
import { formatDate, songTitle } from '../../components/format'
import { NextStep } from '../../components/NextStep'
import { useIdeas, useSongs } from '../../data/hooks'
import { useCreateSong } from '../songs/useCreateSong'
import { useCreateIdea } from './useCreateIdea'

export function WorkshopPage() {
  const ideas = useIdeas()
  const songs = useSongs()
  const newIdea = useCreateIdea()
  const newSong = useCreateSong()
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-5xl">Songwriting Workshop</h1>
          <p className="mt-2 text-lg text-dust">The words are yours. The studio only helps you hear, count and arrange them.</p>
        </div>
        <button type="button" className="btn btn-main px-6 text-lg" onClick={() => newIdea()}>New lyric idea</button>
      </div>

      <section className="mt-10">
        <h2 className="text-3xl">Write in a song</h2>
        {songs?.length === 0 && <p className="mt-3 text-dust">No songs yet. Start with a loose idea, or make a song.</p>}
        <ul className="mt-2 divide-y divide-line">
          {songs?.map((s) => (
            <li key={s.id}>
              <Link to={`/workshop/${s.id}`} className="flex flex-wrap items-baseline justify-between gap-x-6 rounded-lg px-3 py-4 hover:bg-panel">
                <span className="font-display text-2xl">{songTitle(s)}</span>
                <span className="text-sm text-dust">Changed {formatDate(s.updatedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <button type="button" className="btn mt-4" onClick={() => void newSong(undefined, '/workshop')}>New song</button>
      </section>

      <section className="mt-12">
        <h2 className="text-3xl">Chord progressions</h2>
        <p className="mt-2 text-dust">Build a run of chords and loop it. It can belong to a song, or wait until one needs it.</p>
        <Link to="/workshop/chords" className="btn mt-4">Open chord progressions</Link>
      </section>

      <section className="mt-12">
        <h2 className="text-3xl">Loose ideas</h2>
        {ideas?.length === 0 && <p className="mt-3 text-dust">Lines that don’t belong to a song yet will wait here.</p>}
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {ideas?.map((i) => (
            <li key={i.id}>
              <Link to={`/workshop/ideas/${i.id}`} className="panel block h-full p-4 hover:bg-raised">
                <span className="line-clamp-4 whitespace-pre-line">{i.text.trim() || 'Nothing written yet'}</span>
                <span className="mt-2 block text-sm text-dust">{formatDate(i.updatedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 max-w-3xl">
        {ideas && songs && (
          <NextStep>
            {ideas.length === 0 ? 'press New lyric idea and write down something you heard someone say this week.'
              : 'open an idea and ask what happened just before that line. Write the answer down.'}
          </NextStep>
        )}
      </div>
    </>
  )
}
