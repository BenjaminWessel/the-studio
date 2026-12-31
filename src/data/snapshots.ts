import { db } from './db'
import { listSongProgressions } from './progressions'
import { listSections, updateSong } from './songs'
import type { Snapshot } from './types'

export async function listSnapshots(songId: string): Promise<Snapshot[]> {
  const all = await db.snapshots.where({ songId }).toArray()
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

export async function takeSnapshot(
  songId: string, name: string, kind: Snapshot['kind'] = 'named',
): Promise<Snapshot> {
  return db.transaction('rw', db.songs, db.sections, db.snapshots, db.progressions, async () => {
    const song = await db.songs.get(songId)
    if (!song) throw new Error('That song no longer exists.')
    const snapshot: Snapshot = {
      id: crypto.randomUUID(), songId, name: name.trim() || 'Untitled version', kind,
      createdAt: Date.now(), song, sections: await listSections(songId), progressions: await listSongProgressions(songId),
    }
    await db.snapshots.add(snapshot)
    await updateSong(songId, {})
    return snapshot
  })
}

/**
 * Puts a song back to how it was in a snapshot. The current state is saved as its
 * own snapshot first, in the same transaction, so nothing newer can be lost.
 * With 'lyrics', the words and the chords above them go back, and the title, key, notes and other details stay as they are now.
 */
export async function restoreSnapshot(id: string, only?: 'lyrics'): Promise<Snapshot> {
  return db.transaction('rw', db.songs, db.sections, db.snapshots, db.progressions, async () => {
    const target = await db.snapshots.get(id)
    if (!target) throw new Error('That version no longer exists.')
    const safety = await takeSnapshot(target.songId, `Before restoring “${target.name}”`, 'safety')

    if (only !== 'lyrics') {
      const { title, status, key, bpm, timeSignature, tuningId, capo, notes } = target.song
      await updateSong(target.songId, { title, status, key, bpm, timeSignature, tuningId, capo, notes })
      // Progressions made since then stay. They're in the safety copy too.
      await db.progressions.bulkPut((target.progressions ?? []).map((p) => ({ ...p, deletedAt: null, updatedAt: Date.now() })))
    }

    const now = Date.now()
    const kept = new Set(target.sections.map((s) => s.id))
    for (const s of safety.sections) {
      if (!kept.has(s.id)) await db.sections.update(s.id, { deletedAt: now })
    }
    await db.sections.bulkPut(target.sections.map((s) => ({ ...s, deletedAt: null, updatedAt: now })))
    return safety
  })
}
