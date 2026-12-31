import { db } from './db'
import { updateSong } from './songs'
import type { Progression } from './types'

export const LONGEST_CHORD = 32

const newChord = (chord: string, beats = 4) => ({ id: crypto.randomUUID(), chord, beats })

export async function createProgression(songId: string | null, chords: string[] = [], details: Partial<Pick<Progression, 'name' | 'bpm' | 'tuningId' | 'capo'>> = {}): Promise<string> {
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.transaction('rw', db.progressions, db.songs, async () => {
    const count = await db.progressions.filter((p) => p.songId === songId).count()
    await db.progressions.add({
      id, songId, name: `Progression ${count + 1}`, chords: chords.map((c) => newChord(c)), bpm: 90, tuningId: 'standard', capo: 0,
      ...details, createdAt: now, updatedAt: now, deletedAt: null,
    })
    if (songId) await updateSong(songId, {})
  })
  return id
}

export const getProgression = async (id: string) => (await db.progressions.get(id)) ?? null

const live = (p: Progression) => p.deletedAt === null
export const listSongProgressions = async (songId: string) =>
  (await db.progressions.where({ songId }).toArray()).filter(live).sort((a, b) => a.createdAt - b.createdAt)

/** Every progression that isn't in the trash, newest work first, leaving out those whose song is. */
export async function listProgressions(): Promise<Progression[]> {
  const hidden = new Set((await db.songs.filter((s) => s.deletedAt !== null).toArray()).map((s) => s.id))
  return (await db.progressions.orderBy('updatedAt').reverse().toArray()).filter((p) => live(p) && !(p.songId && hidden.has(p.songId)))
}
export const listTrashedProgressions = async () =>
  (await db.progressions.toArray()).filter((p) => !live(p)).sort((a, b) => b.deletedAt! - a.deletedAt!)

/** Changes a progression from its latest stored form, so quick clicks can't undo each other. */
async function change(id: string, edit: (p: Progression) => Partial<Progression>) {
  await db.transaction('rw', db.progressions, db.songs, async () => {
    const p = await db.progressions.get(id)
    if (!p) throw new Error('That progression no longer exists.')
    const changes = edit(p)
    await db.progressions.update(id, { ...changes, updatedAt: Date.now() })
    for (const songId of new Set([p.songId, changes.songId])) if (songId) await updateSong(songId, {})
  })
}

export const updateProgression = (id: string, changes: Partial<Pick<Progression, 'name' | 'bpm' | 'tuningId' | 'capo'>>) => change(id, () => changes)
export const trashProgression = (id: string) => change(id, () => ({ deletedAt: Date.now() }))
export const untrashProgression = (id: string) => change(id, () => ({ deletedAt: null }))

/** Gives it to a song, or to none. Sections of the old song stop using it. */
export async function moveProgression(id: string, songId: string | null) {
  await db.transaction('rw', db.progressions, db.songs, db.sections, async () => {
    await change(id, () => ({ songId }))
    await db.sections.filter((s) => s.progressionId === id && s.songId !== songId).modify({ progressionId: null })
  })
}

export const addChords = (id: string, chords: string[]) => change(id, (p) => ({ chords: [...p.chords, ...chords.map((c) => newChord(c, p.chords.at(-1)?.beats))] }))
export const removeChordFrom = (id: string, chordId: string) => change(id, (p) => ({ chords: p.chords.filter((c) => c.id !== chordId) }))
export const editChord = (id: string, chordId: string, changes: { chord?: string; beats?: number }) =>
  change(id, (p) => ({
    chords: p.chords.map((c) => (c.id === chordId ? { ...c, ...changes, beats: Math.max(1, Math.min(LONGEST_CHORD, changes.beats ?? c.beats)) } : c)),
  }))
export const moveChord = (id: string, chordId: string, by: -1 | 1) =>
  change(id, (p) => {
    const chords = [...p.chords]
    const from = chords.findIndex((c) => c.id === chordId)
    if (from < 0 || from + by < 0 || from + by >= chords.length) return {}
    chords.splice(from + by, 0, ...chords.splice(from, 1))
    return { chords }
  })
