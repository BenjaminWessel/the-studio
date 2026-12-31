import { db } from './db'
import { listProgress } from './progress'
import { getLastBackupAt } from './settings'
import { listSongs, recentlyOpened } from './songs'
import { listTakes } from './takes'

/** What has really happened so far. Suggestions are built from this and nothing else. */
export interface Activity {
  songs: number
  ideas: number
  lessonsDone: number
  backedUp: boolean
  recordings: number
  /** The song opened last. */
  song: { id: string; title: string; status: string; lines: number; chords: number; versions: number; tracks: number; mixes: number } | null
}

export async function getActivity(): Promise<Activity> {
  const [songs, [last], ideas, progress, backup, takes] = await Promise.all([
    listSongs(), recentlyOpened(1), db.ideas.filter((i) => i.deletedAt === null && i.text.trim() !== '').count(), listProgress(), getLastBackupAt(), listTakes(),
  ])
  let song: Activity['song'] = null
  if (last) {
    const own = { songId: last.id }
    const [sections, progressions, versions, tracks] = await Promise.all([
      db.sections.where(own).filter((s) => s.deletedAt === null).toArray(), db.progressions.where(own).filter((p) => p.deletedAt === null && p.chords.length > 0).count(),
      db.snapshots.where(own).filter((s) => s.kind === 'named').count(), db.tracks.where(own).filter((t) => t.deletedAt === null && t.takeId !== null).count(),
    ])
    song = {
      id: last.id, title: last.title.trim() || 'Untitled song', status: last.status,
      lines: sections.reduce((n, s) => n + s.lyrics.split('\n').filter((l) => l.trim()).length, 0),
      chords: progressions + sections.filter((s) => s.chords?.length).length, versions, tracks,
      mixes: takes.filter((t) => t.origin === 'mix' && t.songId === last.id).length,
    }
  }
  return {
    songs: songs.length, ideas, song, backedUp: backup !== null, recordings: takes.filter((t) => !t.origin).length,
    lessonsDone: [...progress.values()].filter((p) => p.doneAt !== null).length,
  }
}
