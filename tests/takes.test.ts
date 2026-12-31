import { beforeEach, describe, expect, test, vi } from 'vitest'
import { describeLevel, PeakCollector } from '../src/audio/levels'
import { audible, placement } from '../src/audio/mix'
import { createBackup, readBackup, restoreBackup } from '../src/data/backup'
import { db } from '../src/data/db'
import { createSong, trashSong } from '../src/data/songs'
import {
  beginTake, eraseTake, listInterruptedTakes, listSongTakes, listTakes, listTrashedTakes, readSamples, settleTake,
  takeToWav, TakeWriter, trashTake, untrashTake, updateTake, type NewTake,
} from '../src/data/takes'

const RATE = 48000
const wipe = () => Promise.all(db.tables.map((t) => t.clear()))
beforeEach(wipe)

const ramp = (n: number, seed = 0) => Float32Array.from({ length: n }, (_, i) => Math.sin((i + seed) / 7) * 0.6)

async function record(samples: Float32Array, info: Partial<NewTake> = {}, finish = true) {
  const id = await beginTake({ kind: 'guitar', sampleRate: RATE, device: 'test', ...info })
  const writer = new TakeWriter(id, RATE)
  for (let i = 0; i < samples.length; i += 4096) writer.add(samples.slice(i, i + 4096))
  if (finish) await writer.finish(false)
  return { id, writer }
}

describe('takes', () => {
  test('every sample comes back exactly as it was recorded', async () => {
    const sound = ramp(RATE * 3 + 777)
    const { id } = await record(sound)
    expect(await readSamples(id)).toEqual(sound)
    expect(await db.takes.get(id)).toMatchObject({ state: 'ready', frames: sound.length, name: 'Guitar 1' })
    expect((await db.takes.get(id))!.peaks.length).toBe(302)
  })

  test('new takes never replace old ones, and get their own names', async () => {
    const song = await createSong('x')
    await record(ramp(100), { songId: song })
    await record(ramp(100), { songId: song })
    await record(ramp(100), { songId: song, name: 'Mine' })
    expect((await listSongTakes(song)).map((t) => t.name).sort()).toEqual(['Guitar 1', 'Guitar 2', 'Mine'])
  })

  test('a cut-off take is found and recovered from what reached the disk', async () => {
    const { id, writer } = await record(ramp(RATE * 2.5), {}, false)
    await vi.waitFor(async () => expect(await db.chunks.count()).toBe(2))
    void writer
    expect(await listInterruptedTakes()).toHaveLength(0)
    await db.takes.update(id, { createdAt: Date.now() - 60_000 })
    expect((await listInterruptedTakes()).map((t) => t.id)).toEqual([id])
    expect(await listTakes()).toHaveLength(0)
    expect(await settleTake(id)).toBe(true)
    const take = (await listTakes())[0]!
    expect(take.frames).toBeGreaterThanOrEqual(RATE * 2)
    expect(await readSamples(id)).toEqual(ramp(RATE * 2.5).slice(0, take.frames))
  })

  test('running out of room keeps the sound up to that point', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const id = await beginTake({ kind: 'guitar', sampleRate: RATE, device: 'test' })
    const writer = new TakeWriter(id, RATE)
    const failed = vi.fn()
    writer.onError = failed
    writer.add(ramp(RATE))
    await vi.waitFor(async () => expect(await db.chunks.count()).toBe(1))
    const add = vi.spyOn(db.chunks, 'add').mockRejectedValue(new Error('QuotaExceededError'))
    writer.add(ramp(RATE))
    await vi.waitFor(() => expect(failed).toHaveBeenCalled())
    await writer.finish(false)
    add.mockRestore()
    expect(await db.takes.get(id)).toMatchObject({ state: 'ready', frames: RATE })
  })

  test('ten minutes keeps at most about a second waiting in memory', async () => {
    const id = await beginTake({ kind: 'guitar', sampleRate: 8000, device: 'test' })
    const writer = new TakeWriter(id, 8000)
    let most = 0
    for (let i = 0; i < 600; i++) {
      writer.add(new Float32Array(8000).fill(0.1))
      most = Math.max(most, (writer as unknown as { waiting: number }).waiting)
    }
    await writer.finish(false)
    expect(most).toBe(0)
    expect((await db.takes.get(id))!.frames).toBe(8000 * 600)
  })

  test('trash, return, erase', async () => {
    const { id } = await record(ramp(RATE))
    await expect(eraseTake(id)).rejects.toThrow()
    await trashTake(id)
    expect(await listTrashedTakes()).toHaveLength(1)
    await untrashTake(id)
    expect(await readSamples(id)).toHaveLength(RATE)
    await trashTake(id)
    await eraseTake(id)
    expect(await db.chunks.count()).toBe(0)
    expect(await db.takes.count()).toBe(0)
  })

  test('takes of a trashed song are hidden with it, and moving songs leaves the section behind', async () => {
    const a = await createSong('a')
    const { id } = await record(ramp(10), { songId: a, sectionId: 's' })
    await updateTake(id, { songId: null })
    expect((await listTakes())[0]).toMatchObject({ songId: null, sectionId: null })
    await updateTake(id, { songId: a })
    await trashSong(a)
    expect(await listTakes()).toHaveLength(0)
  })
})

test('exported WAV files have the right header, length and sound', async () => {
  const sound = ramp(RATE + 1)
  const { id } = await record(sound)
  const bytes = new DataView(await (await takeToWav((await db.takes.get(id))!)).arrayBuffer())
  const text = (at: number) => String.fromCharCode(...new Uint8Array(bytes.buffer, at, 4))
  expect([text(0), text(8), text(36)]).toEqual(['RIFF', 'WAVE', 'data'])
  expect([bytes.getUint16(20, true), bytes.getUint16(22, true), bytes.getUint32(24, true), bytes.getUint16(34, true)]).toEqual([1, 1, RATE, 24])
  expect(bytes.getUint32(40, true)).toBe(sound.length * 3)
  expect(bytes.getUint32(4, true)).toBe(bytes.byteLength - 8)
  for (const i of [0, 1, 500, RATE]) {
    const n = bytes.getUint8(44 + i * 3) | (bytes.getUint8(45 + i * 3) << 8) | (bytes.getInt8(46 + i * 3) << 16)
    expect(n / 8388608).toBeCloseTo(sound[i]!, 5)
  }
})

describe('backup of recordings', () => {
  test('sound survives the round trip exactly', async () => {
    const song = await createSong('With sound')
    const long = ramp(RATE * 5 + 3)
    const { id } = await record(long, { songId: song })
    const { id: loose } = await record(ramp(5000, 9))
    const takes = await db.takes.toArray()
    const contents = await readBackup((await createBackup()).blob)
    await wipe()
    expect(await restoreBackup(contents)).toEqual({ added: 2, copied: 0, unchanged: 0 })
    expect(await db.takes.toArray()).toEqual(takes)
    expect(await readSamples(id)).toEqual(long)
    expect(await readSamples(loose)).toEqual(ramp(5000, 9))
    expect(await restoreBackup(contents)).toEqual({ added: 0, copied: 0, unchanged: 2 })
  })

  test('a changed song comes back as a copy with its own sound', async () => {
    const song = await createSong('Mine')
    const { id } = await record(ramp(6000), { songId: song })
    const contents = await readBackup((await createBackup()).blob)
    await updateTake(id, { name: 'Better name' })
    expect(await restoreBackup(contents)).toMatchObject({ copied: 1 })
    const copy = (await db.takes.toArray()).find((t) => t.id !== id)!
    expect(copy.songId).not.toBe(song)
    expect(await readSamples(copy.id)).toEqual(ramp(6000))
    expect((await db.takes.get(id))!.name).toBe('Better name')
  })

  test('a restore that fails halfway leaves no trace', async () => {
    await record(ramp(6000), { songId: await createSong('x') })
    const contents = await readBackup((await createBackup()).blob)
    await wipe()
    const broken = vi.spyOn(db.takes, 'bulkAdd').mockRejectedValue(new Error('disk full'))
    await expect(restoreBackup(contents)).rejects.toThrow()
    broken.mockRestore()
    for (const t of db.tables) expect(await t.count()).toBe(0)
  })
})

test('levels are described in plain words', () => {
  expect([0, 0.01, 0.3, 0.95].map(describeLevel)).toEqual(['silent', 'quiet', 'good', 'loud'])
  const p = new PeakCollector(100)
  p.add(Float32Array.from([0.5, -1, 0]))
  expect([...p.finish()]).toEqual([128, 255, 0])
})

test('tracks are placed exactly, and solo and mute behave', () => {
  expect(placement(2, 0, 10)).toEqual({ when: 12, offset: 0 })
  expect(placement(-0.05, 0, 10)).toEqual({ when: 10, offset: 0.05 })
  expect(placement(2, 5, 10)).toEqual({ when: 10, offset: 3 })
  expect(audible({ muted: false, solo: false }, true)).toBe(false)
  expect(audible({ muted: true, solo: true }, true)).toBe(false)
  expect(audible({ muted: false, solo: true }, true)).toBe(true)
})
