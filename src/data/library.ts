import { listIdeas } from './ideas'
import { listProgressions } from './progressions'
import { db } from './db'
import { listSongs } from './songs'
import { listTakes, takeSeconds } from './takes'
import type { Song, Take } from './types'

export const LIBRARY_KINDS = {
  song: 'Songs', lyrics: 'Lyrics', progression: 'Chord progressions', recording: 'Recordings', memo: 'Voice memos',
  idea: 'Instrumental ideas', imported: 'Imported audio', mix: 'Exported songs',
} as const
export type LibraryKind = keyof typeof LIBRARY_KINDS

export interface LibraryItem {
  id: string
  kind: LibraryKind
  title: string
  detail: string
  /** Where it opens. Sound opens where its song is, and plays right in the list. */
  to: string | null
  songId: string | null
  changedAt: number
  seconds: number | null
  favorite: boolean
  take?: Take
  /** Everything a search should look through, in lower case. */
  text: string
}

const titleOf = (s: Pick<Song, 'title'> | undefined) => s?.title.trim() || 'Untitled song'
const takeKind = (t: Take): LibraryKind => (t.origin === 'mix' ? 'mix' : t.origin === 'imported' ? 'imported' : t.kind === 'memo' ? 'memo' : t.kind === 'idea' ? 'idea' : 'recording')

/** Everything the user has made that isn't in the trash. */
export async function listLibrary(): Promise<LibraryItem[]> {
  const [songs, ideas, progressions, takes, allSections] = await Promise.all([listSongs(), listIdeas(), listProgressions(), listTakes(), db.sections.toArray()])
  const byId = new Map(songs.map((s) => [s.id, s]))
  const lyricsOf = new Map<string, { text: string; at: number }>()
  for (const s of allSections.filter((x) => x.deletedAt === null && x.lyrics.trim() && byId.has(x.songId)).sort((a, b) => a.order - b.order)) {
    const had = lyricsOf.get(s.songId)
    lyricsOf.set(s.songId, { text: had ? `${had.text}\n${s.lyrics}` : s.lyrics, at: Math.max(had?.at ?? 0, s.updatedAt) })
  }
  const item = (i: Omit<LibraryItem, 'text' | 'seconds' | 'favorite'> & Partial<LibraryItem>, ...more: (string | null | undefined)[]): LibraryItem => ({
    seconds: null, favorite: false, ...i, text: [i.title, i.detail, i.songId && titleOf(byId.get(i.songId)), ...more].filter(Boolean).join('\n').toLowerCase(),
  })
  const firstLines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 2).join(' / ')
  return [
    ...songs.map((s) => item({ id: s.id, kind: 'song', title: titleOf(s), detail: [s.key && `Key of ${s.key}`, s.bpm && `${s.bpm} BPM`].filter(Boolean).join(', '), to: `/songs/${s.id}`, songId: null, changedAt: s.updatedAt }, s.notes, s.status)),
    ...[...lyricsOf].map(([id, l]) => item({ id: `lyrics-${id}`, kind: 'lyrics', title: `${titleOf(byId.get(id))}, lyrics`, detail: firstLines(l.text), to: `/workshop/${id}`, songId: id, changedAt: l.at }, l.text)),
    ...ideas.filter((i) => i.text.trim()).map((i) => item({ id: i.id, kind: 'lyrics', title: 'Loose idea', detail: firstLines(i.text), to: `/workshop/ideas/${i.id}`, songId: null, changedAt: i.updatedAt }, i.text)),
    ...progressions.map((p) => item({ id: p.id, kind: 'progression', title: p.name || 'Unnamed progression', detail: p.chords.map((c) => c.chord).join('  ') || 'No chords yet', to: p.songId ? `/workshop/${p.songId}/chords` : `/workshop/chords/${p.id}`, songId: p.songId, changedAt: p.updatedAt })),
    ...takes.map((t) => item({ id: t.id, kind: takeKind(t), title: t.name, detail: '', to: t.songId ? `/recording/${t.songId}` : null, songId: t.songId, changedAt: t.updatedAt, seconds: takeSeconds(t), favorite: t.favorite, take: t }, t.notes, t.kind)),
  ]
}

export const SORTS = { newest: 'Changed most recently', oldest: 'Changed longest ago', name: 'Name, A to Z', longest: 'Longest first' } as const
export type LibrarySort = keyof typeof SORTS

export interface LibraryFilter {
  search: string
  kind: LibraryKind | null
  songId: string | null
  favorites: boolean
  sort: LibrarySort
}

/** Every word has to match somewhere, in any order. */
export function filterLibrary(items: readonly LibraryItem[], { search, kind, songId, favorites, sort }: LibraryFilter): LibraryItem[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const order: Record<LibrarySort, (a: LibraryItem, b: LibraryItem) => number> = {
    newest: (a, b) => b.changedAt - a.changedAt,
    oldest: (a, b) => a.changedAt - b.changedAt,
    name: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }),
    longest: (a, b) => (b.seconds ?? -1) - (a.seconds ?? -1) || b.changedAt - a.changedAt,
  }
  return items
    .filter((i) => (!kind || i.kind === kind) && (!songId || i.songId === songId || i.id === songId) && (!favorites || i.favorite) && words.every((w) => i.text.includes(w)))
    .sort(order[sort])
}
