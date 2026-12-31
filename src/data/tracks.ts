import { db } from './db'
import { updateSong } from './songs'
import { KIND_NAMES } from './takes'
import type { Take, TakeKind, Track } from './types'

export async function listTracks(songId: string): Promise<Track[]> {
  return (await db.tracks.where({ songId }).toArray()).filter((t) => t.deletedAt === null).sort((a, b) => a.order - b.order)
}

async function change(id: string, changes: Partial<Track>) {
  await db.transaction('rw', db.tracks, db.songs, async () => {
    const track = await db.tracks.get(id)
    if (!track) throw new Error('That track no longer exists.')
    await db.tracks.update(id, { ...changes, updatedAt: Date.now() })
    await updateSong(track.songId, {})
  })
}
export const updateTrack = (id: string, changes: Partial<Pick<Track, 'name' | 'takeId' | 'volume' | 'pan' | 'muted' | 'solo' | 'nudgeMs'>>) => change(id, changes)
export const trashTrack = (id: string) => change(id, { deletedAt: Date.now() })
export const untrashTrack = (id: string) => change(id, { deletedAt: null })

/** Puts a take on a track and makes it the one that plays. Without a track, it gets a new one. */
export async function placeTake(takeId: string, trackId: string | null = null): Promise<string> {
  return db.transaction('rw', db.tracks, db.takes, db.songs, async () => {
    const take = await db.takes.get(takeId)
    if (!take?.songId) throw new Error('Only a song’s recordings can go on its tracks.')
    const now = Date.now()
    const existing = trackId ? await db.tracks.get(trackId) : undefined
    if (existing && existing.songId !== take.songId) throw new Error('That track belongs to another song.')
    if (existing) await db.tracks.update(existing.id, { takeId, deletedAt: null, updatedAt: now })
    const id = existing?.id ?? crypto.randomUUID()
    if (!existing) {
      const all = await db.tracks.where({ songId: take.songId }).toArray()
      await db.tracks.add({
        id, songId: take.songId, name: newTrackName(take.kind, all.filter((t) => t.deletedAt === null)), kind: take.kind,
        order: Math.max(-1, ...all.map((t) => t.order)) + 1, takeId, volume: 0.8, pan: 0, muted: false, solo: false,
        nudgeMs: 0, createdAt: now, updatedAt: now, deletedAt: null,
      })
    }
    await db.takes.update(takeId, { trackId: id, updatedAt: now })
    await updateSong(take.songId, {})
    return id
  })
}

function newTrackName(kind: TakeKind, tracks: Track[]) {
  const base = kind === 'other' || kind === 'idea' ? 'Track' : KIND_NAMES[kind]
  const names = new Set(tracks.map((t) => t.name))
  let n = 1
  while (names.has(n === 1 ? base : `${base} ${n}`)) n++
  return n === 1 ? base : `${base} ${n}`
}

/** Where a take's first sample belongs in the song, once its delay and the track's nudge are counted. */
export const placedAt = (take: Pick<Take, 'start' | 'latencyMs'>, track: Pick<Track, 'nudgeMs'>) =>
  take.start + (track.nudgeMs - take.latencyMs) / 1000
