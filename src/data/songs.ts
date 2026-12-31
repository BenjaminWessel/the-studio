import { db } from './db'
import type { Section, Song } from './types'

export const DEFAULT_SECTIONS = ['Intro', 'Verse 1', 'Pre-Chorus', 'Chorus', 'Verse 2', 'Bridge', 'Outro']

export type SongDetails = Partial<
  Pick<Song, 'title' | 'status' | 'key' | 'bpm' | 'timeSignature' | 'tuningId' | 'capo' | 'notes'>
>

const newId = () => crypto.randomUUID()

function makeSection(songId: string, name: string, order: number): Section {
  const now = Date.now()
  return { id: newId(), songId, name, order, lyrics: '', createdAt: now, updatedAt: now, deletedAt: null }
}

export async function createSong(title = '', sectionNames = DEFAULT_SECTIONS): Promise<string> {
  const now = Date.now()
  const song: Song = {
    id: newId(), title: title.trim(), status: 'idea', key: null, bpm: null, timeSignature: null,
    tuningId: 'standard', capo: 0, notes: '', createdAt: now, updatedAt: now, openedAt: now, deletedAt: null,
  }
  await db.transaction('rw', db.songs, db.sections, async () => {
    await db.songs.add(song)
    await db.sections.bulkAdd(sectionNames.map((name, i) => makeSection(song.id, name, i)))
  })
  return song.id
}

export const getSong = async (id: string) => (await db.songs.get(id)) ?? null

export async function listSongs(): Promise<Song[]> {
  const all = await db.songs.orderBy('updatedAt').reverse().toArray()
  return all.filter((s) => s.deletedAt === null)
}

/** Matches titles, notes and the lyrics of sections that are still in the song. */
export async function searchSongs(text: string): Promise<Song[]> {
  const songs = await listSongs()
  const wanted = text.trim().toLowerCase()
  if (!wanted) return songs
  const has = (s: string) => s.toLowerCase().includes(wanted)
  const inLyrics = new Set(
    (await db.sections.filter((s) => s.deletedAt === null && has(s.lyrics)).toArray()).map((s) => s.songId),
  )
  return songs.filter((s) => has(s.title) || has(s.notes) || inLyrics.has(s.id))
}

export async function recentlyOpened(limit: number): Promise<Song[]> {
  return db.songs.orderBy('openedAt').reverse().filter((s) => s.deletedAt === null).limit(limit).toArray()
}

export async function listTrashedSongs(): Promise<Song[]> {
  const all = await db.songs.filter((s) => s.deletedAt !== null).toArray()
  return all.sort((a, b) => b.deletedAt! - a.deletedAt!)
}

/** A write that touches nothing means the record is gone. Say so instead of reporting "Saved". */
async function mustUpdate(update: Promise<number>, what: string) {
  if ((await update) === 0) throw new Error(`That ${what} no longer exists.`)
}

export const updateSong = (id: string, changes: SongDetails) =>
  mustUpdate(db.songs.update(id, { ...changes, updatedAt: Date.now() }), 'song')

export const markOpened = async (id: string) => {
  await db.songs.update(id, { openedAt: Date.now() })
}

export const trashSong = (id: string) =>
  mustUpdate(db.songs.update(id, { deletedAt: Date.now(), updatedAt: Date.now() }), 'song')

export const untrashSong = (id: string) =>
  mustUpdate(db.songs.update(id, { deletedAt: null, updatedAt: Date.now() }), 'song')

// ---------- Sections

const byOrder = (a: Section, b: Section) => a.order - b.order || a.createdAt - b.createdAt

async function liveSections(songId: string) {
  const all = await db.sections.where({ songId }).toArray()
  return all.filter((s) => s.deletedAt === null).sort(byOrder)
}

export const listSections = liveSections

export async function listRemovedSections(songId: string) {
  const all = await db.sections.where({ songId }).toArray()
  return all.filter((s) => s.deletedAt !== null).sort((a, b) => b.deletedAt! - a.deletedAt!)
}

export async function addSection(songId: string, name: string, lyrics = ''): Promise<string> {
  return db.transaction('rw', db.songs, db.sections, async () => {
    await updateSong(songId, {})
    const last = (await liveSections(songId)).at(-1)
    const section = makeSection(songId, name.trim() || 'New section', (last?.order ?? -1) + 1)
    await db.sections.add({ ...section, lyrics })
    return section.id
  })
}

async function changeSection(id: string, changes: Partial<Section>) {
  await db.transaction('rw', db.songs, db.sections, async () => {
    const section = await db.sections.get(id)
    if (!section) throw new Error('That section no longer exists.')
    await db.sections.update(id, { ...changes, updatedAt: Date.now() })
    await updateSong(section.songId, {})
  })
}

export const updateSection = (id: string, changes: Partial<Pick<Section, 'name' | 'lyrics'>>) =>
  changeSection(id, changes)

export const removeSection = (id: string) => changeSection(id, { deletedAt: Date.now() })

/** Brings a removed section back at the end of the song. */
export async function returnSection(id: string) {
  await db.transaction('rw', db.songs, db.sections, async () => {
    const section = await db.sections.get(id)
    if (!section) throw new Error('That section no longer exists.')
    const last = (await liveSections(section.songId)).at(-1)
    await changeSection(id, { deletedAt: null, order: (last?.order ?? -1) + 1 })
  })
}

export async function moveSection(id: string, by: -1 | 1) {
  await db.transaction('rw', db.songs, db.sections, async () => {
    const section = await db.sections.get(id)
    if (!section) throw new Error('That section no longer exists.')
    const list = await liveSections(section.songId)
    const from = list.findIndex((s) => s.id === id)
    const to = from + by
    if (from < 0 || to < 0 || to >= list.length) return
    list.splice(to, 0, ...list.splice(from, 1))
    await setSectionOrder(section.songId, list.map((s) => s.id))
  })
}

/**
 * Puts sections in the given order. Any that aren't named follow in the order they had,
 * so an incomplete list can't drop one. Lyrics stay attached to each section's id.
 */
export async function setSectionOrder(songId: string, ids: string[]) {
  await db.transaction('rw', db.songs, db.sections, async () => {
    const list = await liveSections(songId)
    const wanted = [...new Set(ids)].flatMap((id) => list.find((s) => s.id === id) ?? [])
    const rest = list.filter((s) => !wanted.includes(s))
    await Promise.all([...wanted, ...rest].map((s, order) => db.sections.update(s.id, { order })))
    await updateSong(songId, {})
  })
}
