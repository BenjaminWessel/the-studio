import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, songTitle } from '../../components/format'
import { useLibrary, useSongs } from '../../data/hooks'
import { filterLibrary, LIBRARY_KINDS, SORTS, type LibraryFilter, type LibraryItem, type LibraryKind } from '../../data/library'
import { TakeRow } from '../recording/TakeList'
import { ImportButton } from './ImportButton'

const KINDS = Object.keys(LIBRARY_KINDS) as LibraryKind[]
const SINGLE: Record<LibraryKind, string> = {
  song: 'Song', lyrics: 'Lyrics', progression: 'Chord progression', recording: 'Recording', memo: 'Voice memo', idea: 'Instrumental idea', imported: 'Imported', mix: 'Exported song',
}
const EMPTY: Record<LibraryKind, string> = {
  song: 'No songs yet. Press Start Creating on the home page.',
  lyrics: 'No lyrics yet. Write a line in any song, or jot down a loose idea.',
  progression: 'No chord progressions yet. Build one in the Songwriting Workshop.',
  recording: 'No recordings yet. They’ll appear here as soon as you make one.',
  memo: 'No voice memos yet. Hum one under Melody ideas in a song, or import one from your phone.',
  idea: 'No instrumental ideas yet. Record one and choose “Instrumental idea” as what it is.',
  imported: 'Nothing imported yet. Use “Import a sound file” above.',
  mix: 'No exported songs yet. When you export a mix, a copy is kept here.',
}
const PAGE = 30
const START: LibraryFilter = { search: '', kind: null, songId: null, favorites: false, sort: 'newest' }

export function LibraryPage() {
  const all = useLibrary()
  const songs = useSongs() ?? []
  const [filter, setFilter] = useState(START)
  const [shown, setShown] = useState(PAGE)
  const set = (changes: Partial<LibraryFilter>) => {
    setFilter({ ...filter, ...changes })
    setShown(PAGE)
  }
  const found = useMemo(() => filterLibrary(all ?? [], filter), [all, filter])
  if (!all) return null
  const count = (k: LibraryKind) => all.filter((i) => i.kind === k).length
  const narrowed = filter.search.trim() !== '' || filter.songId !== null || filter.favorites
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-5xl">My Library</h1>
          <p className="mt-2 text-lg text-dust">Everything you’ve made, in one place.</p>
        </div>
        <ImportButton className="btn btn-main" />
      </div>

      <div className="mt-6 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_14rem_15rem_auto]">
        <label>
          <span className="mb-1 block text-sm text-dust">Search names, words, chords and notes</span>
          <input type="search" aria-label="Search your library" className="field" value={filter.search} onChange={(e) => set({ search: e.target.value })} />
        </label>
        <label>
          <span className="mb-1 block text-sm text-dust">Song</span>
          <select aria-label="Song" className="field" value={filter.songId ?? ''} onChange={(e) => set({ songId: e.target.value || null })}>
            <option value="">Any song, or none</option>
            {songs.map((s) => <option key={s.id} value={s.id}>{songTitle(s)}</option>)}
          </select>
        </label>
        <label>
          <span className="mb-1 block text-sm text-dust">Sort by</span>
          <select aria-label="Sort by" className="field" value={filter.sort} onChange={(e) => set({ sort: e.target.value as LibraryFilter['sort'] })}>
            {Object.entries(SORTS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <button type="button" className={`btn ${filter.favorites ? 'border-amber text-amber' : ''}`} aria-pressed={filter.favorites} onClick={() => set({ favorites: !filter.favorites })}>Favorites only</button>
      </div>
      <div role="group" aria-label="What to show" className="mt-4 flex flex-wrap gap-2">
        <Chip on={filter.kind === null} onClick={() => set({ kind: null })}>Everything {all.length}</Chip>
        {KINDS.map((k) => <Chip key={k} on={filter.kind === k} onClick={() => set({ kind: k })}>{LIBRARY_KINDS[k]} {count(k)}</Chip>)}
      </div>

      <p role="status" className="mt-6 text-dust">
        {found.length > 0 ? (narrowed ? `${found.length} found.` : '')
          : narrowed ? 'Nothing matches. Try fewer words, or show everything.'
          : filter.kind ? EMPTY[filter.kind] : 'Nothing here yet. Songs, lyrics, chords and recordings all show up here as you make them.'}
      </p>
      {found.length === 0 && narrowed && <button type="button" className="btn mt-3" onClick={() => set(START)}>Show everything</button>}
      <ul aria-label="Library" className="mt-3 space-y-2">
        {found.slice(0, shown).map((i) => (i.take ? <TakeRow key={i.id} take={i.take} showSong label={i.kind === 'mix' || i.kind === 'imported' ? SINGLE[i.kind] : undefined} compact /> : <Row key={i.id} item={i} song={i.songId ? songs.find((s) => s.id === i.songId) : undefined} />))}
      </ul>
      {found.length > shown && <button type="button" className="btn mt-5" onClick={() => setShown(shown + PAGE)}>Show more ({found.length - shown} left)</button>}
    </>
  )
}

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-pressed={on} className={`min-h-11 rounded-full border px-4 ${on ? 'border-amber text-amber' : 'border-line hover:border-edge'}`} onClick={onClick}>{children}</button>
)

function Row({ item: i, song }: { item: LibraryItem; song: Parameters<typeof songTitle>[0] | undefined }) {
  return (
    <li>
      <Link to={i.to!} className="panel flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 hover:bg-raised">
        <span className="min-w-48 flex-1">
          <span className="block font-display text-xl font-semibold">{i.title}</span>
          {i.detail && <span className="block">{i.detail}</span>}
        </span>
        <span className="text-sm text-dust">{[SINGLE[i.kind], i.kind === 'progression' && song && songTitle(song), formatDate(i.changedAt)].filter(Boolean).join(', ')}</span>
      </Link>
    </li>
  )
}
