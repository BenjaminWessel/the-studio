import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { songTitle } from '../../components/format'
import { NextStep } from '../../components/NextStep'
import { attempt } from '../../components/notices'
import { SaveStatus } from '../../components/SaveStatus'
import { useDraft, useSections, useSnapshots, useSong, useSongProgressions, useSongTakes } from '../../data/hooks'
import { markOpened, untrashSong, updateSong } from '../../data/songs'
import type { Song } from '../../data/types'
import { sounding } from '../../music/chords'
import { ImportButton } from '../library/ImportButton'
import { TakeList } from '../recording/TakeList'
import { SongDetailsPanel } from './SongDetailsPanel'
import { SectionList } from './SectionList'
import { VersionsPanel } from './VersionsPanel'

export function SongPage() {
  const { id = '' } = useParams()
  const song = useSong(id)
  useEffect(() => void markOpened(id), [id])

  if (song === undefined) return null
  if (song === null) {
    return (
      <>
        <h1 className="text-4xl">This song isn’t in this browser</h1>
        <p className="mt-3 max-w-xl text-dust">Songs stay in the browser where you made them. If you made it somewhere else, bring it over with a backup.</p>
        <Link to="/songs" className="btn btn-main mt-6">Go to My Songs</Link>
      </>
    )
  }
  if (song.deletedAt !== null) {
    return (
      <>
        <h1 className="text-4xl">“{songTitle(song)}” is in the trash</h1>
        <button
          type="button" className="btn btn-main mt-6"
          onClick={() => void attempt('Bringing the song back', () => untrashSong(song.id))}
        >
          Bring it back
        </button>
      </>
    )
  }
  return <OpenSong key={song.id} song={song} />
}

function OpenSong({ song }: { song: Song }) {
  const title = useDraft(`song:${song.id}:title`, song.title, (v) => updateSong(song.id, { title: v }))
  const sections = useSections(song.id)
  const versions = useSnapshots(song.id)
  const takes = useSongTakes(song.id)
  const progressions = useSongProgressions(song.id)
  const hasLyrics = sections?.some((s) => s.lyrics.trim())

  return (
    <>
      <div className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-room py-3">
        <Link to="/songs" className="link">My Songs</Link>
        <SaveStatus />
      </div>
      <input
        aria-label="Song title" placeholder="Untitled song"
        className="field field-bare mt-2 -ml-3 font-display text-4xl font-semibold sm:text-5xl"
        value={title.value} onChange={(e) => title.onChange(e.target.value)} onBlur={title.onBlur}
      />
      <Link to={`/workshop/${song.id}`} className="btn mt-3">Write in the workshop</Link>
      {sections && versions && (
        <div className="mt-4 max-w-3xl">
          <NextStep>
            {!hasLyrics ? 'pick any part below and write one line. You don’t have to start at the beginning.'
              : versions.length === 0 ? 'before you change anything big, save a version. You can always come back to it.'
              : 'sing it through out loud and mark any line you trip over.'}
          </NextStep>
        </div>
      )}
      <div className="mt-8 grid items-start gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <SectionList songId={song.id} sections={sections ?? []} />
          <section aria-labelledby="chords-heading" className="mt-12">
            <h2 id="chords-heading" className="text-3xl">Chords</h2>
            {progressions?.length === 0 && <p className="mt-2 text-dust">No progressions for this song yet.</p>}
            <ul className="mt-3 space-y-2">
              {progressions?.map((p) => (
                <li key={p.id}>
                  <span className="text-dust">{p.name}: </span>
                  <span className="font-semibold">{p.chords.map((c) => c.chord).join('  ') || 'empty'}</span>
                  {song.capo > 0 && p.chords.length > 0 && <span className="text-dust"> (sounds as {p.chords.map((c) => sounding(c.chord, song.capo)).join('  ')})</span>}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link to={`/workshop/${song.id}/chords`} className="btn">Work on the chords</Link>
              <Link to={`/workshop/${song.id}/melody`} className="btn">Melody ideas</Link>
            </div>
          </section>
          <section aria-labelledby="recordings-heading" className="mt-12">
            <h2 id="recordings-heading" className="text-3xl">Recordings</h2>
            {takes?.length === 0 && <p className="mt-2 text-dust">None for this song yet.</p>}
            <TakeList takes={takes ?? []} />
            <div className="mt-4 flex flex-wrap gap-3">
              <Link to={`/recording/${song.id}`} className="btn">Record in layers</Link>
              <Link to={`/recording?song=${song.id}`} className="btn">Record a single take</Link>
              <ImportButton songId={song.id} />
            </div>
          </section>
        </div>
        <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-1">
          <SongDetailsPanel song={song} />
          <VersionsPanel songId={song.id} versions={versions ?? []} />
        </div>
      </div>
    </>
  )
}
