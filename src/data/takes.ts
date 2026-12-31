import Dexie from 'dexie'
import { PeakCollector } from '../audio/levels'
import { wavHeader, toPcm24 } from '../audio/wav'
import { db } from './db'
import type { Take, TakeKind } from './types'

export const KIND_NAMES: Record<TakeKind, string> = {
  guitar: 'Guitar', vocal: 'Vocal', harmonica: 'Harmonica', memo: 'Voice memo', idea: 'Instrumental idea', other: 'Other',
}

export type NewTake = Pick<Take, 'kind' | 'sampleRate' | 'device'> &
  Partial<Pick<Take, 'songId' | 'sectionId' | 'trackId' | 'name' | 'start' | 'latencyMs' | 'notes' | 'channels' | 'origin'>>

const allChunks = (takeId: string) => db.chunks.where('[takeId+index]').between([takeId, Dexie.minKey], [takeId, Dexie.maxKey])

async function nextName(kind: TakeKind, songId: string | null) {
  const same = (await db.takes.toArray()).filter((t) => t.kind === kind && t.songId === songId)
  const highest = Math.max(0, ...same.map((t) => Number(t.name.match(/ (\d+)$/)?.[1] ?? 0)))
  return `${KIND_NAMES[kind]} ${Math.max(highest, same.length) + 1}`
}

export async function beginTake(info: NewTake): Promise<string> {
  const now = Date.now()
  const id = crypto.randomUUID()
  const songId = info.songId ?? null
  await db.takes.add({
    id, songId, sectionId: info.sectionId ?? null, trackId: info.trackId ?? null, kind: info.kind,
    ...(info.channels ? { channels: info.channels } : {}), ...(info.origin ? { origin: info.origin } : {}),
    name: info.name?.trim() || (await nextName(info.kind, songId)), favorite: false, notes: info.notes ?? '',
    sampleRate: info.sampleRate, frames: 0, peaks: new Uint8Array(), state: 'recording', device: info.device,
    start: info.start ?? 0, latencyMs: info.latencyMs ?? 0, hasGaps: false, createdAt: now, updatedAt: now, deletedAt: null,
  })
  return id
}

/** Writes a take to disk about once a second while it is being recorded. */
export class TakeWriter {
  frames = 0
  failed = false
  readonly peaks: PeakCollector
  onError: (() => void) | null = null
  private pending: Float32Array[] = []
  private waiting = 0
  private index = 0
  private queue: Promise<void> = Promise.resolve()
  private readonly takeId: string
  private readonly sampleRate: number

  constructor(takeId: string, sampleRate: number) {
    this.takeId = takeId
    this.sampleRate = sampleRate
    this.peaks = new PeakCollector(sampleRate)
  }

  add(samples: Float32Array) {
    if (this.failed) return
    this.pending.push(samples)
    this.waiting += samples.length
    this.frames += samples.length
    this.peaks.add(samples)
    if (this.waiting >= this.sampleRate) this.write()
  }

  private write() {
    if (this.waiting === 0) return
    const samples = joinSamples(this.pending)
    this.pending = []
    this.waiting = 0
    const index = this.index++
    this.queue = this.queue.then(async () => {
      if (this.failed) return
      try {
        await db.chunks.add({ takeId: this.takeId, index, samples: samples.buffer })
      } catch (error) {
        console.error('Could not store audio', error)
        this.failed = true
        this.onError?.()
      }
    })
  }

  /** Settles the take. If a write failed, it keeps everything up to that point. */
  async finish(hasGaps: boolean): Promise<void> {
    this.write()
    await this.queue
    if (this.failed) return void (await settleTake(this.takeId))
    await db.takes.update(this.takeId, {
      state: 'ready', frames: this.frames, peaks: this.peaks.finish(), hasGaps, updatedAt: Date.now(),
    })
  }
}

export function joinSamples(parts: Float32Array[]): Float32Array<ArrayBuffer> {
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    all.set(p, at)
    at += p.length
  }
  return all
}

/** Rebuilds a take from whatever sound reached the disk. Returns false if there was none. */
export async function settleTake(id: string): Promise<boolean> {
  const take = await db.takes.get(id)
  if (!take) return false
  const channels = channelsOf(take)
  const peaks = new PeakCollector(take.sampleRate * channels)
  let frames = 0
  await allChunks(id).each((c) => {
    const samples = new Float32Array(c.samples)
    frames += samples.length / channels
    peaks.add(samples)
  })
  if (frames === 0) {
    await db.takes.delete(id)
    return false
  }
  await db.takes.update(id, { state: 'ready', frames, peaks: peaks.finish(), updatedAt: Date.now() })
  return true
}

/** Takes cut off by a crash or a closed tab. Ones being recorded right now hold a lock, so they don't count. */
export async function listInterruptedTakes(): Promise<Take[]> {
  const open = await db.takes.where({ state: 'recording' }).toArray()
  if (open.length === 0) return []
  const held = new Set(((await navigator.locks?.query())?.held ?? []).map((l) => l.name))
  const cut: Take[] = []
  for (const t of open) {
    if (held.has(lockName(t.id)) || Date.now() - t.createdAt < 2000) continue
    if ((await allChunks(t.id).count()) > 0) cut.push(t)
    else await db.takes.delete(t.id)
  }
  return cut
}

export const lockName = (takeId: string) => `the-studio-recording:${takeId}`

// ---------- Reading and organising

/** Clears sound left behind by a restore that failed, but never sound a recording uses. */
export async function clearOrphanSound(takeId: string) {
  if (!(await db.takes.get(takeId))) await allChunks(takeId).delete()
}

export const getTake = async (id: string) => (await db.takes.get(id)) ?? null

const visible = (t: Take) => t.state === 'ready' && t.deletedAt === null
const newestFirst = (a: Take, b: Take) => b.createdAt - a.createdAt

/** Every take that isn't in the trash, leaving out those whose song is. */
export async function listTakes(): Promise<Take[]> {
  const hidden = new Set((await db.songs.filter((s) => s.deletedAt !== null).toArray()).map((s) => s.id))
  return (await db.takes.toArray()).filter((t) => visible(t) && !(t.songId && hidden.has(t.songId))).sort(newestFirst)
}

export const listSongTakes = async (songId: string) =>
  (await db.takes.where({ songId }).toArray()).filter(visible).sort(newestFirst)

export const listTrashedTakes = async () =>
  (await db.takes.toArray()).filter((t) => t.deletedAt !== null).sort((a, b) => b.deletedAt! - a.deletedAt!)

export type TakeDetails = Partial<Pick<Take, 'name' | 'kind' | 'favorite' | 'notes' | 'songId' | 'sectionId' | 'latencyMs'>>

export async function updateTake(id: string, changes: TakeDetails) {
  await db.transaction('rw', db.takes, db.tracks, async () => {
    const take = await db.takes.get(id)
    if (!take) throw new Error('That recording no longer exists.')
    const moved = changes.songId !== undefined && changes.songId !== take.songId
    // A track and a section belong to one song, so leaving the song leaves them too.
    if (moved && take.trackId) await db.tracks.where({ id: take.trackId }).modify((t) => { if (t.takeId === id) t.takeId = null })
    await db.takes.update(id, { ...(moved ? { trackId: null, sectionId: null } : {}), ...changes, updatedAt: Date.now() })
  })
}

const mark = async (id: string, deletedAt: number | null) => {
  if ((await db.takes.update(id, { deletedAt, updatedAt: Date.now() })) === 0) throw new Error('That recording no longer exists.')
}
export const trashTake = (id: string) => mark(id, Date.now())
export const untrashTake = (id: string) => mark(id, null)

/** The only way anything is truly erased. Sound takes real space, so the trash can be emptied by hand. */
export async function eraseTake(id: string) {
  await db.transaction('rw', db.takes, db.chunks, db.tracks, async () => {
    const take = await db.takes.get(id)
    if (!take || take.deletedAt === null) throw new Error('Only recordings in the trash can be erased.')
    await db.tracks.filter((t) => t.takeId === id).modify({ takeId: null })
    await allChunks(id).delete()
    await db.takes.delete(id)
  })
}

/** Samples as stored. With two channels, left and right take turns. */
export async function readSamples(id: string): Promise<Float32Array<ArrayBuffer>> {
  const take = await db.takes.get(id)
  if (!take) throw new Error('That recording no longer exists.')
  const all = new Float32Array(take.frames * channelsOf(take))
  let at = 0
  await allChunks(id).each((c) => {
    const samples = new Float32Array(c.samples)
    all.set(samples.subarray(0, all.length - at), at)
    at += samples.length
  })
  if (at < all.length) throw new Error('Part of that recording is missing.')
  return all
}

/** Stores sound that already exists, such as an imported file or a finished mix. It appears only once it's all there. */
export async function storeSound(info: Omit<NewTake, 'channels'>, channels: Float32Array[]): Promise<string> {
  const [left, right] = channels
  const id = await beginTake({ ...info, ...(right ? { channels: 2 as const } : {}) })
  const write = async () => {
    const peaks = new PeakCollector(info.sampleRate * (right ? 2 : 1))
    try {
      for (let at = 0, index = 0; at < left!.length; at += info.sampleRate, index++) {
        const to = Math.min(left!.length, at + info.sampleRate)
        const samples = right ? interleave(left!.subarray(at, to), right.subarray(at, to)) : left!.slice(at, to)
        peaks.add(samples)
        await db.chunks.add({ takeId: id, index, samples: samples.buffer as ArrayBuffer })
      }
      await db.takes.update(id, { state: 'ready', frames: left!.length, peaks: peaks.finish(), updatedAt: Date.now() })
    } catch (error) {
      // Most likely a full disk. Leave nothing half-stored behind.
      await allChunks(id).delete().catch(() => {})
      await db.takes.delete(id).catch(() => {})
      throw error
    }
  }
  // The same lock a recording holds, so another tab doesn't take this for one that was cut off.
  await (navigator.locks ? navigator.locks.request(lockName(id), write) : write())
  return id
}
function interleave(left: Float32Array, right: Float32Array) {
  const both = new Float32Array(left.length * 2)
  for (let i = 0; i < left.length; i++) {
    both[i * 2] = left[i]!
    both[i * 2 + 1] = right[i]!
  }
  return both
}

export async function chunkCount(id: string) {
  return allChunks(id).count()
}
export const readChunk = async (takeId: string, index: number) => (await db.chunks.get([takeId, index]))?.samples ?? null

export async function takeToWav(take: Take): Promise<Blob> {
  const parts: BlobPart[] = [wavHeader('pcm24', channelsOf(take), take.sampleRate, take.frames)]
  const n = await chunkCount(take.id)
  let frames = 0
  for (let i = 0; i < n; i++) {
    const samples = new Float32Array((await readChunk(take.id, i))!)
    frames += samples.length / channelsOf(take)
    parts.push(toPcm24([samples]))
  }
  if (frames !== take.frames) throw new Error('Part of that recording is missing.')
  if ((frames * 3 * channelsOf(take)) % 2) parts.push(new Uint8Array(1))
  return new Blob(parts, { type: 'audio/wav' })
}

export const channelsOf = (t: Pick<Take, 'channels'>) => t.channels ?? 1
export const takeSeconds = (t: Pick<Take, 'frames' | 'sampleRate'>) => t.frames / t.sampleRate
export const takeBytes = (t: Pick<Take, 'frames' | 'channels'>) => t.frames * channelsOf(t) * 4
