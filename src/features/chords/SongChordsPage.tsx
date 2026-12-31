import { NextStep } from '../../components/NextStep'
import { attempt } from '../../components/notices'
import { trackWrite } from '../../data/drafts'
import { useProgressions, useSongs, useSongProgressions } from '../../data/hooks'
import { createProgression, moveProgression } from '../../data/progressions'
import { setSectionProgression } from '../../data/songs'
import { useDesk } from '../workshop/SongDesk'
import { ProgressionEditor } from './ProgressionEditor'

/** A song's progressions, and which section uses which. */
export function SongChordsPage() {
  const { song, sections } = useDesk()
  const mine = useSongProgressions(song.id)
  const songs = useSongs() ?? []
  const loose = useProgressions()?.filter((p) => p.songId === null) ?? []
  if (!mine) return null
  const write = (what: string, run: () => Promise<unknown>) => void attempt(what, () => trackWrite(run))
  return (
    <>
      <h2 className="text-4xl">Chords</h2>
      <p className="mt-2 max-w-2xl text-dust">Build the chords for each part and loop them while you try out words. To put chord names above your lyrics, use the Chords button on the Write page.</p>
      {mine.length === 0 && <div className="mt-6 max-w-2xl"><NextStep>make a progression with just two chords, loop it, and hum over it.</NextStep></div>}
      <div className="mt-6 space-y-6">
        {mine.map((p) => <ProgressionEditor key={p.id} progression={p} song={song} songs={songs} />)}
      </div>
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <button type="button" className="btn btn-main" onClick={() => write('Making a progression', () => createProgression(song.id))}>New progression</button>
        {loose.length > 0 && (
          <label>
            <span className="mb-1 block text-sm text-dust">Or bring in one that has no song</span>
            <select aria-label="Bring in a progression" className="field" value="" onChange={(e) => write('Bringing it in', () => moveProgression(e.target.value, song.id))}>
              <option value="" disabled>Choose a progression</option>
              {loose.map((p) => <option key={p.id} value={p.id}>{p.name}: {p.chords.map((c) => c.chord).join(' ')}</option>)}
            </select>
          </label>
        )}
      </div>
      {mine.length > 0 && (
        <section className="mt-12">
          <h2 className="text-3xl">Which part uses which?</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sections.map((s) => (
              <li key={s.id}>
                <label>
                  <span className="mb-1 block text-amber">{s.name || 'Unnamed section'}</span>
                  <select
                    aria-label={`Chords for ${s.name || 'Unnamed section'}`} className="field" value={mine.some((p) => p.id === s.progressionId) ? s.progressionId! : ''}
                    onChange={(e) => write('Saving that', () => setSectionProgression(s.id, e.target.value || null))}
                  >
                    <option value="">None picked</option>
                    {mine.map((p) => <option key={p.id} value={p.id}>{p.name}: {p.chords.map((c) => c.chord).join(' ')}</option>)}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
