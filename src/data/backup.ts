import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { MAX_CAPO, SONG_STATUSES, type Section, type Setting, type Snapshot, type Song } from './types'
import { db } from './db'
import { getLastBackupAt, setSetting } from './settings'

const FORMAT = 1
const WEEK = 7 * 24 * 60 * 60 * 1000
/** Facts about this browser rather than about the music, so they stay out of backups. */
const LOCAL_ONLY = new Set(['lastBackupAt'])

export interface BackupContents {
  createdAt: number
  songs: Song[]
  sections: Section[]
  snapshots: Snapshot[]
  settings: Setting[]
}

export interface RestoreResult {
  added: number
  copied: number
  unchanged: number
}

/** A problem worth showing to the user as is. */
export class BackupError extends Error {}

export async function createBackup(): Promise<{ bytes: Uint8Array<ArrayBuffer>; filename: string; createdAt: number }> {
  const createdAt = Date.now()
  const files = await db.transaction('r', db.songs, db.sections, db.snapshots, db.settings, async () => ({
    'manifest.json': { app: 'the-studio', format: FORMAT, createdAt },
    'songs.json': await db.songs.toArray(),
    'sections.json': await db.sections.toArray(),
    'snapshots.json': await db.snapshots.toArray(),
    'settings.json': (await db.settings.toArray()).filter((s) => !LOCAL_ONLY.has(s.key)),
  }))
  const zipped = zipSync(
    Object.fromEntries(Object.entries(files).map(([name, data]) => [name, strToU8(JSON.stringify(data, null, 1))])),
  )
  const d = new Date(createdAt)
  const two = (n: number) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`
  return { bytes: new Uint8Array(zipped), filename: `the-studio-backup-${stamp}.zip`, createdAt }
}

export const recordBackup = (createdAt: number) => setSetting('lastBackupAt', createdAt)

// ---------- Reading a backup. Everything is checked before anything is written.

type Row = Record<string, unknown>
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown) => typeof v === 'string'
const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const orNull = (check: (v: unknown) => boolean) => (v: unknown) => v === null || check(v)

const songOk = (v: unknown): v is Song =>
  isRow(v) && [v.id, v.title, v.notes, v.tuningId].every(isStr) && v.id !== '' &&
  SONG_STATUSES.includes(v.status as Song['status']) && orNull(isStr)(v.key) && orNull(isNum)(v.bpm) &&
  orNull(isStr)(v.timeSignature) && isNum(v.capo) && (v.capo as number) >= 0 && (v.capo as number) <= MAX_CAPO &&
  [v.createdAt, v.updatedAt, v.openedAt].every(isNum) && orNull(isNum)(v.deletedAt)

const sectionOk = (v: unknown): v is Section =>
  isRow(v) && [v.id, v.songId, v.name, v.lyrics].every(isStr) && v.id !== '' &&
  [v.order, v.createdAt, v.updatedAt].every(isNum) && orNull(isNum)(v.deletedAt)

const snapshotOk = (v: unknown): v is Snapshot =>
  isRow(v) && [v.id, v.songId, v.name].every(isStr) && v.id !== '' && isNum(v.createdAt) &&
  (v.kind === 'named' || v.kind === 'safety') && songOk(v.song) &&
  Array.isArray(v.sections) && v.sections.every(sectionOk)

const settingOk = (v: unknown): v is Setting => isRow(v) && isStr(v.key) && 'value' in v

export function readBackup(bytes: Uint8Array): BackupContents {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes)
  } catch {
    throw new BackupError('That file isn’t a backup The Studio can read. Look for a file named “the-studio-backup” ending in .zip.')
  }
  const damaged = () =>
    new BackupError('This backup is damaged or incomplete, so nothing was restored. Try an earlier backup file.')
  const json = (name: string): unknown => {
    try {
      return JSON.parse(strFromU8(files[name]!))
    } catch {
      throw damaged()
    }
  }
  if (!files['manifest.json']) {
    throw new BackupError('That zip file didn’t come from The Studio, so nothing was restored.')
  }
  const manifest = json('manifest.json')
  if (!isRow(manifest) || manifest.app !== 'the-studio' || !isNum(manifest.format) || !isNum(manifest.createdAt)) {
    throw damaged()
  }
  if ((manifest.format as number) > FORMAT) {
    throw new BackupError('This backup was made by a newer version of The Studio. Reload the page to update, then try again.')
  }
  const list = <T>(name: string, ok: (v: unknown) => v is T): T[] => {
    const rows = json(name)
    if (!Array.isArray(rows) || !rows.every(ok)) throw damaged()
    return rows
  }
  const contents: BackupContents = {
    createdAt: manifest.createdAt as number,
    songs: list('songs.json', songOk),
    sections: list('sections.json', sectionOk),
    snapshots: list('snapshots.json', snapshotOk),
    settings: list('settings.json', settingOk),
  }
  const ids = new Set(contents.songs.map((s) => s.id))
  if ([...contents.sections, ...contents.snapshots].some((r) => !ids.has(r.songId))) throw damaged()
  return contents
}

interface Bundle {
  song: Song
  sections: Section[]
  snapshots: Snapshot[]
}

/** What the user would notice as different. Timestamps alone don't count. */
function fingerprint({ song, sections, snapshots }: Bundle) {
  const order = <T extends { id: string }>(rows: T[]) => [...rows].sort((a, b) => (a.id < b.id ? -1 : 1))
  return JSON.stringify([
    [song.title, song.status, song.key, song.bpm, song.timeSignature, song.tuningId, song.capo, song.notes, song.deletedAt !== null],
    order(sections).map((s) => [s.id, s.name, s.order, s.lyrics, s.deletedAt !== null]),
    order(snapshots).map((s) => s.id),
  ])
}

/** Gives a bundle fresh ids throughout, so it can sit beside the original. */
function asCopy({ song, sections, snapshots }: Bundle): Bundle {
  const songId = crypto.randomUUID()
  const ids = new Map<string, string>()
  const idFor = (old: string) => {
    if (!ids.has(old)) ids.set(old, crypto.randomUUID())
    return ids.get(old)!
  }
  const copySection = (s: Section): Section => ({ ...s, id: idFor(s.id), songId })
  return {
    song: { ...song, id: songId, title: `${song.title || 'Untitled song'} (from backup)` },
    sections: sections.map(copySection),
    snapshots: snapshots.map((s) => ({
      ...s, id: crypto.randomUUID(), songId, song: { ...s.song, id: songId }, sections: s.sections.map(copySection),
    })),
  }
}

/** Adds a backup to whatever is here. Existing work is never changed or replaced. */
export async function restoreBackup(contents: BackupContents): Promise<RestoreResult> {
  const result: RestoreResult = { added: 0, copied: 0, unchanged: 0 }
  await db.transaction('rw', db.songs, db.sections, db.snapshots, db.settings, async () => {
    for (const song of contents.songs) {
      const incoming: Bundle = {
        song,
        sections: contents.sections.filter((s) => s.songId === song.id),
        snapshots: contents.snapshots.filter((s) => s.songId === song.id),
      }
      const existing = await db.songs.get(song.id)
      let bundle = incoming
      if (existing) {
        const current: Bundle = {
          song: existing,
          sections: await db.sections.where({ songId: song.id }).toArray(),
          snapshots: await db.snapshots.where({ songId: song.id }).toArray(),
        }
        if (fingerprint(current) === fingerprint(incoming)) {
          result.unchanged++
          continue
        }
        bundle = asCopy(incoming)
        result.copied++
      } else {
        result.added++
      }
      // add, not put: a clash cancels the whole restore instead of overwriting.
      await db.songs.add(bundle.song)
      await db.sections.bulkAdd(bundle.sections)
      await db.snapshots.bulkAdd(bundle.snapshots)
    }
    for (const setting of contents.settings) {
      if (!LOCAL_ONLY.has(setting.key) && !(await db.settings.get(setting.key))) await db.settings.add(setting)
    }
  })
  return result
}

/** True when there is work newer than the last backup and that backup is over a week old. */
export async function backupIsOverdue(now = Date.now()): Promise<boolean> {
  const songs = await db.songs.toArray()
  if (songs.length === 0) return false
  const last = await getLastBackupAt()
  const newest = Math.max(...songs.map((s) => s.updatedAt))
  if (last !== null && newest <= last) return false
  const since = last ?? Math.min(...songs.map((s) => s.createdAt))
  return now - since > WEEK
}
