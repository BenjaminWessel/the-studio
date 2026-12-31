import { readFloatWavHeader, wavHeader } from '../audio/wav'
import { db } from './db'
import { getLastBackupAt, setSetting } from './settings'
import { chunkCount, clearOrphanSound, channelsOf, readChunk, takeBytes } from './takes'
import {
  MAX_CAPO, SONG_STATUSES, TAKE_KINDS, type CustomTuning, type Idea, type Progress, type Progression, type Section, type Setting, type Snapshot, type Song, type Structure,
  type Take, type Track,
} from './types'
import { ZipReader, ZipWriter } from './zip'

/** 1: songs, sections, versions, settings. 2: adds ideas and structures. 3: adds recordings and tracks. 4: adds chords and progressions. 5: adds tunings and lesson progress. */
const FORMAT = 6
const WEEK = 7 * 24 * 60 * 60 * 1000
/** Plain zip files stop at 4 GB. */
const MAX_BYTES = 3.9e9
/** Facts about this browser rather than about the music, so they stay out of backups. */
const isLocal = (key: string) => ['lastBackupAt', 'micId'].includes(key) || key.startsWith('latency:')

export interface BackupContents {
  createdAt: number
  songs: Song[]
  sections: Section[]
  snapshots: Snapshot[]
  structures: Structure[]
  ideas: Idea[]
  takes: Take[]
  tracks: Track[]
  progressions: Progression[]
  tunings: CustomTuning[]
  progress: Progress[]
  settings: Setting[]
  /** The sound for each take, still inside the backup file. */
  audio: Map<string, Blob>
}

/** Counts of songs, loose ideas, and recordings and progressions that don't belong to a song. */
export interface RestoreResult {
  added: number
  copied: number
  unchanged: number
}

/** A problem worth showing to the user as is. */
export class BackupError extends Error {}

const audioName = (takeId: string) => `audio/${takeId}.wav`

function toBase64(bytes: Uint8Array) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(s)
}
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

export async function createBackup(): Promise<{ blob: Blob; filename: string; createdAt: number }> {
  const createdAt = Date.now()
  const { rows, takes } = await db.transaction('r', db.tables, async () => {
    const takes = (await db.takes.toArray()).filter((t) => t.state === 'ready')
    return {
      takes,
      rows: {
        'manifest.json': { app: 'the-studio', format: FORMAT, createdAt },
        'songs.json': await db.songs.toArray(),
        'sections.json': await db.sections.toArray(),
        'snapshots.json': await db.snapshots.toArray(),
        'structures.json': await db.structures.toArray(),
        'ideas.json': await db.ideas.toArray(),
        'takes.json': takes.map((t) => ({ ...t, peaks: toBase64(t.peaks) })),
        'tracks.json': await db.tracks.toArray(),
        'progressions.json': await db.progressions.toArray(),
        'tunings.json': await db.tunings.toArray(),
        'progress.json': await db.progress.toArray(),
        'settings.json': (await db.settings.toArray()).filter((s) => !isLocal(s.key)),
      },
    }
  })
  if (takes.reduce((n, t) => n + takeBytes(t), 0) > MAX_BYTES) {
    throw new BackupError('Your recordings are too big for one backup file (the limit is about 3.9 GB). Download the ones you want to keep as WAV files, erase some from the trash, then try again.')
  }
  const zip = new ZipWriter()
  for (const [name, data] of Object.entries(rows)) zip.text(name, JSON.stringify(data, null, 1))
  for (const take of takes) await zip.raw(audioName(take.id), wavPieces(take))
  const d = new Date(createdAt)
  const two = (n: number) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`
  return { blob: zip.finish(), filename: `the-studio-backup-${stamp}.zip`, createdAt }
}

async function* wavPieces(take: Take) {
  yield new Uint8Array(wavHeader('float32', channelsOf(take), take.sampleRate, take.frames))
  const count = await chunkCount(take.id)
  let frames = 0
  for (let i = 0; i < count; i++) {
    const samples = await readChunk(take.id, i)
    if (!samples) break
    frames += samples.byteLength / 4 / channelsOf(take)
    yield new Uint8Array(samples)
  }
  if (frames !== take.frames) throw new Error(`Recording ${take.name} is incomplete`)
}

export const recordBackup = (createdAt: number) => setSetting('lastBackupAt', createdAt)

// ---------- Reading a backup. Everything is checked before anything is written.

type Row = Record<string, unknown>
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown) => typeof v === 'string'
const isId = (v: unknown) => typeof v === 'string' && v !== ''
const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const isBool = (v: unknown) => typeof v === 'boolean'
const orNull = (check: (v: unknown) => boolean) => (v: unknown) => v === null || check(v)

const songOk = (v: unknown): v is Song =>
  isRow(v) && isId(v.id) && [v.title, v.notes, v.tuningId].every(isStr) &&
  SONG_STATUSES.includes(v.status as Song['status']) && orNull(isStr)(v.key) && orNull(isNum)(v.bpm) &&
  orNull(isStr)(v.timeSignature) && isNum(v.capo) && (v.capo as number) >= 0 && (v.capo as number) <= MAX_CAPO &&
  [v.createdAt, v.updatedAt, v.openedAt].every(isNum) && orNull(isNum)(v.deletedAt)

const chordsOk = (v: unknown) => Array.isArray(v) && v.every((c) => isRow(c) && isId(c.id) && isStr(c.chord))
const orMissing = (check: (v: unknown) => boolean) => (v: unknown) => v === undefined || check(v)

const sectionOk = (v: unknown): v is Section =>
  isRow(v) && orMissing((c) => chordsOk(c) && (c as Row[]).every((m) => isNum(m.at)))(v.chords) && orMissing(orNull(isStr))(v.progressionId) && isId(v.id) && [v.songId, v.name, v.lyrics].every(isStr) &&
  [v.order, v.createdAt, v.updatedAt].every(isNum) && orNull(isNum)(v.deletedAt)

const progressionOk = (v: unknown): v is Progression =>
  isRow(v) && isId(v.id) && [v.name, v.tuningId].every(isStr) && orNull(isStr)(v.songId) && chordsOk(v.chords) &&
  (v.chords as Row[]).every((c) => isNum(c.beats) && (c.beats as number) > 0) && [v.bpm, v.capo, v.createdAt, v.updatedAt].every(isNum) &&
  (v.bpm as number) > 0 && orNull(isNum)(v.deletedAt)

const tuningOk = (v: unknown): v is CustomTuning =>
  isRow(v) && isId(v.id) && isStr(v.name) && Array.isArray(v.notes) && v.notes.length === 6 && v.notes.every((n) => isStr(n) && /^[A-G][#b]?\d$/.test(n as string)) &&
  [v.createdAt, v.updatedAt].every(isNum) && orNull(isNum)(v.deletedAt)

const progressOk = (v: unknown): v is Progress =>
  isRow(v) && isId(v.id) && orNull(isNum)(v.doneAt) && [v.tries, v.right, v.updatedAt].every(isNum)

const snapshotOk = (v: unknown): v is Snapshot =>
  isRow(v) && isId(v.id) && [v.songId, v.name].every(isStr) && isNum(v.createdAt) &&
  (v.kind === 'named' || v.kind === 'safety') && songOk(v.song) &&
  Array.isArray(v.sections) && v.sections.every(sectionOk) &&
  orMissing((p) => Array.isArray(p) && p.every(progressionOk))(v.progressions)

const structureOk = (v: unknown): v is Structure =>
  isRow(v) && isId(v.id) && [v.songId, v.name].every(isStr) && [v.createdAt, v.updatedAt].every(isNum) &&
  Array.isArray(v.items) && v.items.every((i) => isRow(i) && isStr(i.id) && isStr(i.sectionId))

const ideaOk = (v: unknown): v is Idea =>
  isRow(v) && isId(v.id) && isStr(v.text) && [v.createdAt, v.updatedAt].every(isNum) &&
  orNull(isNum)(v.deletedAt) && orNull(isStr)(v.usedInSongId)

const takeOk = (v: unknown): v is Omit<Take, 'peaks'> & { peaks: string } =>
  isRow(v) && isId(v.id) && [v.name, v.notes, v.device, v.peaks].every(isStr) && TAKE_KINDS.includes(v.kind as Take['kind']) &&
  [v.songId, v.sectionId, v.trackId].every(orNull(isStr)) && [v.favorite, v.hasGaps].every(isBool) && v.state === 'ready' &&
  [v.sampleRate, v.frames, v.start, v.latencyMs, v.createdAt, v.updatedAt].every(isNum) && (v.sampleRate as number) > 0 &&
  orNull(isNum)(v.deletedAt) && orMissing((c) => c === 2)(v.channels) && orMissing((o) => o === 'imported' || o === 'mix')(v.origin)

const trackOk = (v: unknown): v is Track =>
  isRow(v) && isId(v.id) && [v.songId, v.name].every(isStr) && TAKE_KINDS.includes(v.kind as Take['kind']) &&
  orNull(isStr)(v.takeId) && [v.order, v.volume, v.pan, v.nudgeMs, v.createdAt, v.updatedAt].every(isNum) &&
  [v.muted, v.solo].every(isBool) && orNull(isNum)(v.deletedAt)

const settingOk = (v: unknown): v is Setting => isRow(v) && isStr(v.key) && 'value' in v

export async function readBackup(file: Blob): Promise<BackupContents> {
  const zip = await ZipReader.open(file).catch(() => null)
  if (!zip) {
    throw new BackupError('That file isn’t a backup The Studio can read, or it didn’t finish copying. Look for a file named “the-studio-backup” ending in .zip.')
  }
  const damaged = () =>
    new BackupError('This backup is damaged or incomplete, so nothing was restored. Try an earlier backup file.')
  const json = async (name: string): Promise<unknown> => {
    try {
      return JSON.parse((await zip.text(name))!)
    } catch {
      throw damaged()
    }
  }
  if (!zip.has('manifest.json')) {
    throw new BackupError('That zip file didn’t come from The Studio, so nothing was restored.')
  }
  const manifest = await json('manifest.json')
  if (!isRow(manifest) || manifest.app !== 'the-studio' || !isNum(manifest.format) || !isNum(manifest.createdAt)) {
    throw damaged()
  }
  const format = manifest.format as number
  if (format > FORMAT) {
    throw new BackupError('This backup was made by a newer version of The Studio. Reload the page to update, then try again.')
  }
  /** Older backups don't have the newer files, and that's fine. */
  const list = async <T>(since: number, name: string, ok: (v: unknown) => v is T): Promise<T[]> => {
    if (format < since) return []
    const rows = await json(name)
    if (!Array.isArray(rows) || !rows.every(ok)) throw damaged()
    return rows
  }
  const contents: BackupContents = {
    createdAt: manifest.createdAt as number,
    songs: await list(1, 'songs.json', songOk),
    sections: await list(1, 'sections.json', sectionOk),
    snapshots: await list(1, 'snapshots.json', snapshotOk),
    structures: await list(2, 'structures.json', structureOk),
    ideas: await list(2, 'ideas.json', ideaOk),
    takes: (await list(3, 'takes.json', takeOk)).map((t) => ({ ...t, peaks: fromBase64(t.peaks) })),
    tracks: await list(3, 'tracks.json', trackOk),
    progressions: await list(4, 'progressions.json', progressionOk),
    tunings: await list(5, 'tunings.json', tuningOk),
    progress: await list(5, 'progress.json', progressOk),
    settings: await list(1, 'settings.json', settingOk),
    audio: new Map(),
  }
  const ids = new Set(contents.songs.map((s) => s.id))
  const owned = [...contents.sections, ...contents.snapshots, ...contents.structures, ...contents.tracks, ...contents.takes.filter((t) => t.songId), ...contents.progressions.filter((p) => p.songId)]
  if (owned.some((r) => !ids.has(r.songId!))) throw damaged()
  for (const take of contents.takes) {
    const wav = await zip.raw(audioName(take.id))
    const head = wav && readFloatWavHeader(new Uint8Array(await wav.slice(0, 44).arrayBuffer()))
    if (!head || head.frames !== take.frames || head.channels !== channelsOf(take) || head.sampleRate !== take.sampleRate || wav.size !== head.dataAt + takeBytes(take)) throw damaged()
    contents.audio.set(take.id, wav.slice(head.dataAt))
  }
  return contents
}

interface Bundle {
  song: Song
  sections: Section[]
  snapshots: Snapshot[]
  structures: Structure[]
  takes: Take[]
  tracks: Track[]
  progressions: Progression[]
}

const byId = <T extends { id: string }>(rows: T[]) => [...rows].sort((a, b) => (a.id < b.id ? -1 : 1))
const takePrint = (t: Take) => [t.id, t.name, t.kind, t.favorite, t.notes, t.sectionId, t.trackId, t.frames, t.start, t.latencyMs, t.deletedAt !== null]

const progressionPrint = (p: Progression) => [p.id, p.name, p.chords.map((c) => [c.chord, c.beats]), p.bpm, p.tuningId, p.capo, p.deletedAt !== null]

/** What the user would notice as different. Timestamps alone don't count. */
function fingerprint({ song, sections, snapshots, structures, takes, tracks, progressions }: Bundle) {
  return JSON.stringify([
    [song.title, song.status, song.key, song.bpm, song.timeSignature, song.tuningId, song.capo, song.notes, song.deletedAt !== null],
    byId(sections).map((s) => [s.id, s.name, s.order, s.lyrics, (s.chords ?? []).map((c) => [c.chord, c.at]), s.progressionId ?? null, s.deletedAt !== null]),
    byId(snapshots).map((s) => s.id),
    byId(structures).map((s) => [s.id, s.name, s.items.map((i) => i.sectionId)]),
    byId(takes).map(takePrint),
    byId(tracks).map((t) => [t.id, t.name, t.kind, t.order, t.takeId, t.volume, t.pan, t.muted, t.solo, t.nudgeMs, t.deletedAt !== null]),
    byId(progressions).map(progressionPrint),
  ])
}

/** Gives a bundle fresh ids throughout, so it can sit beside the original. */
function asCopy(b: Bundle, newId: (old: string) => string): Bundle {
  const songId = newId(b.song.id)
  const maybe = (id: string | null) => (id === null ? null : newId(id))
  const copySection = (s: Section): Section => ({ ...s, id: newId(s.id), songId, progressionId: maybe(s.progressionId ?? null) })
  const copyProgression = (p: Progression): Progression => ({ ...p, id: newId(p.id), songId })
  return {
    song: { ...b.song, id: songId, title: `${b.song.title || 'Untitled song'} (from backup)` },
    sections: b.sections.map(copySection),
    snapshots: b.snapshots.map((s) => ({
      ...s, id: newId(s.id), songId, song: { ...s.song, id: songId }, sections: s.sections.map(copySection),
      ...(s.progressions ? { progressions: s.progressions.map(copyProgression) } : {}),
    })),
    structures: b.structures.map((s) => ({
      ...s, id: newId(s.id), songId, items: s.items.map((i) => ({ ...i, sectionId: newId(i.sectionId) })),
    })),
    takes: b.takes.map((t) => ({ ...t, id: newId(t.id), songId, sectionId: maybe(t.sectionId), trackId: maybe(t.trackId) })),
    tracks: b.tracks.map((t) => ({ ...t, id: newId(t.id), songId, takeId: maybe(t.takeId) })),
    progressions: b.progressions.map(copyProgression),
  }
}

/** Adds a backup to whatever is here. Existing work is never changed or replaced. */
export async function restoreBackup(contents: BackupContents): Promise<RestoreResult> {
  const result: RestoreResult = { added: 0, copied: 0, unchanged: 0 }
  const songs: Bundle[] = []
  const ideas: Idea[] = []
  const looseTakes: Take[] = []
  const looseProgressions: Progression[] = []
  /** Sound to copy: the take's new id, and which file in the backup it comes from. */
  const sound = new Map<string, Blob>()
  const of = <T extends { songId: string | null }>(rows: T[], songId: string) => rows.filter((r) => r.songId === songId)

  // 1. Decide what to add, without writing.
  for (const song of contents.songs) {
    const incoming: Bundle = {
      song, sections: of(contents.sections, song.id), snapshots: of(contents.snapshots, song.id),
      structures: of(contents.structures, song.id), takes: of(contents.takes, song.id), tracks: of(contents.tracks, song.id),
      progressions: of(contents.progressions, song.id),
    }
    const existing = await db.songs.get(song.id)
    if (existing) {
      const [sections, snapshots, structures, takes, tracks, progressions] = await Promise.all([
        db.sections.where({ songId: song.id }).toArray(), db.snapshots.where({ songId: song.id }).toArray(),
        db.structures.where({ songId: song.id }).toArray(), db.takes.where({ songId: song.id }).toArray(),
        db.tracks.where({ songId: song.id }).toArray(), db.progressions.where({ songId: song.id }).toArray(),
      ])
      if (fingerprint({ song: existing, sections, snapshots, structures, takes, tracks, progressions }) === fingerprint(incoming)) {
        result.unchanged++
        continue
      }
    }
    // A recording or progression may have moved to another song since, so its id can be taken even when the song is new.
    const taken = [
      ...(await db.takes.bulkGet(incoming.takes.map((t) => t.id))), ...(await db.progressions.bulkGet(incoming.progressions.map((p) => p.id))),
    ].some(Boolean)
    const ids = new Map<string, string>()
    const newId = (old: string) => ids.get(old) ?? (ids.set(old, crypto.randomUUID()), ids.get(old)!)
    const bundle = existing || taken ? asCopy(incoming, newId) : incoming
    bundle.takes.forEach((t, i) => sound.set(t.id, contents.audio.get(incoming.takes[i]!.id)!))
    songs.push(bundle)
    if (existing || taken) result.copied++
    else result.added++
  }
  for (const idea of contents.ideas) {
    const existing = await db.ideas.get(idea.id)
    if (existing && existing.text === idea.text && (existing.deletedAt === null) === (idea.deletedAt === null)) result.unchanged++
    else {
      ideas.push(existing ? { ...idea, id: crypto.randomUUID() } : idea)
      if (existing) result.copied++
      else result.added++
    }
  }
  for (const take of contents.takes.filter((t) => t.songId === null)) {
    const existing = await db.takes.get(take.id)
    if (existing && JSON.stringify(takePrint(existing)) === JSON.stringify(takePrint(take))) result.unchanged++
    else {
      const id = existing ? crypto.randomUUID() : take.id
      looseTakes.push({ ...take, id })
      sound.set(id, contents.audio.get(take.id)!)
      if (existing) result.copied++
      else result.added++
    }
  }

  for (const p of contents.progressions.filter((x) => x.songId === null)) {
    const existing = await db.progressions.get(p.id)
    if (existing && JSON.stringify(progressionPrint(existing)) === JSON.stringify(progressionPrint(p))) result.unchanged++
    else {
      looseProgressions.push(existing ? { ...p, id: crypto.randomUUID() } : p)
      if (existing) result.copied++
      else result.added++
    }
  }

  // 2. Copy the sound in first. Nothing points at it yet, so a failure here changes nothing the user can see.
  const written: string[] = []
  try {
    for (const [takeId, blob] of sound) {
      written.push(takeId)
      const step = 4 * 48000
      for (let at = 0, index = 0; at < blob.size; at += step, index++) {
        await db.chunks.add({ takeId, index, samples: await blob.slice(at, at + step).arrayBuffer() })
      }
    }
    // 3. Then everything else, all or nothing. add, not put: a clash cancels it instead of overwriting.
    await db.transaction('rw', db.tables, async () => {
      for (const b of songs) {
        await db.songs.add(b.song)
        await db.sections.bulkAdd(b.sections)
        await db.snapshots.bulkAdd(b.snapshots)
        await db.structures.bulkAdd(b.structures)
        await db.takes.bulkAdd(b.takes)
        await db.tracks.bulkAdd(b.tracks)
        await db.progressions.bulkAdd(b.progressions)
      }
      await db.ideas.bulkAdd(ideas)
      await db.takes.bulkAdd(looseTakes)
      await db.progressions.bulkAdd(looseProgressions)
      // Tunings never change their notes, so one that's already here is the same tuning.
      for (const t of contents.tunings) if (!(await db.tunings.get(t.id))) await db.tunings.add(t)
      for (const p of contents.progress) {
        const here = await db.progress.get(p.id)
        // Learning only adds up: keep whichever side got further.
        if (!here) await db.progress.add(p)
        else if ((here.doneAt === null && p.doneAt !== null) || p.tries > here.tries) {
          const further = p.tries > here.tries ? p : here
          await db.progress.put({ ...here, doneAt: here.doneAt ?? p.doneAt, tries: further.tries, right: further.right })
        }
      }
      for (const setting of contents.settings) {
        if (!isLocal(setting.key) && !(await db.settings.get(setting.key))) await db.settings.add(setting)
      }
    })
  } catch (error) {
    for (const takeId of written) await clearOrphanSound(takeId).catch(() => {})
    throw error
  }
  return result
}

/** True when there is work newer than the last backup and that backup is over a week old. */
export async function backupIsOverdue(now = Date.now()): Promise<boolean> {
  const work = [...(await db.songs.toArray()), ...(await db.ideas.toArray()), ...(await db.takes.toArray()), ...(await db.progressions.toArray())]
  if (work.length === 0) return false
  const last = await getLastBackupAt()
  const newest = Math.max(...work.map((s) => s.updatedAt))
  if (last !== null && newest <= last) return false
  const since = last ?? Math.min(...work.map((s) => s.createdAt))
  return now - since > WEEK
}
