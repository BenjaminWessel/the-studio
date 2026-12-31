import { beforeEach, describe, expect, test } from 'vitest'
import { wavRate } from '../src/audio/decode'
import { readFloatWavHeader, wavHeader } from '../src/audio/wav'
import { nextStep } from '../src/content/nextStep'
import { PROMPTS, promptOfTheDay } from '../src/content/prompts'
import { getActivity } from '../src/data/activity'
import { createBackup, readBackup, restoreBackup } from '../src/data/backup'
import { db } from '../src/data/db'
import { createIdea } from '../src/data/ideas'
import { filterLibrary, listLibrary, type LibraryFilter } from '../src/data/library'
import { createProgression } from '../src/data/progressions'
import { createSong, listSections, trashSong, updateSection } from '../src/data/songs'
import { readSamples, settleTake, storeSound, takeToWav, trashTake, updateTake } from '../src/data/takes'

beforeEach(() => Promise.all(db.tables.map((t) => t.clear())))
const RATE = 8000
const ramp = (n: number, by: number): Float32Array<ArrayBuffer> => Float32Array.from({ length: n }, (_, i) => ((i % 100) / 100) * by)
const store = (name: string, more: Partial<Parameters<typeof storeSound>[0]> = {}, channels = [ramp(RATE, 0.5)]) => storeSound({ kind: 'guitar', sampleRate: RATE, device: 'x', name, ...more }, channels)
const all: LibraryFilter = { search: '', kind: null, songId: null, favorites: false, sort: 'newest' }

describe('sound with two sides', () => {
  const left = ramp(RATE * 2.5, 0.5)
  const right = ramp(RATE * 2.5, -0.25)
  test('is stored, exported and backed up without mixing up left and right', async () => {
    const id = await store('Mix', { origin: 'mix' }, [left, right])
    const take = (await db.takes.get(id))!
    expect(take).toMatchObject({ state: 'ready', frames: RATE * 2.5, channels: 2, origin: 'mix' })
    expect(take.peaks).toHaveLength(250)
    const samples = await readSamples(id)
    expect(samples.filter((_, i) => i % 2 === 0)).toEqual(left)
    expect(samples.filter((_, i) => i % 2 === 1)).toEqual(right)

    const wav = new DataView(await (await takeToWav(take)).arrayBuffer())
    expect(wav.getUint16(22, true)).toBe(2)
    expect(wav.byteLength).toBe(44 + RATE * 2.5 * 2 * 3)

    const contents = await readBackup((await createBackup()).blob)
    await Promise.all(db.tables.map((t) => t.clear()))
    await restoreBackup(contents)
    expect(await db.takes.get(id)).toEqual(take)
    expect(await readSamples(id)).toEqual(samples)
    await db.takes.update(id, { state: 'recording', frames: 0 })
    await settleTake(id)
    expect((await db.takes.get(id))!.frames).toBe(RATE * 2.5)
  })
  test('one-sided recordings look exactly as they always did', async () => {
    const take = (await db.takes.get(await store('Guitar')))!
    expect(take).not.toHaveProperty('channels')
    expect(take).not.toHaveProperty('origin')
  })
  test('nothing is left behind when storing fails', async () => {
    await expect(store('Broken', {}, [undefined as unknown as Float32Array<ArrayBuffer>])).rejects.toThrow()
    expect(await db.takes.count()).toBe(0)
    expect(await db.chunks.count()).toBe(0)
  })
  test('WAV headers say how they were sampled', () => {
    const head = new Uint8Array(wavHeader('float32', 2, 44100, 10))
    expect(wavRate(head)).toBe(44100)
    expect(readFloatWavHeader(head)).toEqual({ sampleRate: 44100, channels: 2, frames: 10, dataAt: 44 })
    expect(wavRate(new TextEncoder().encode('ID3 this is an mp3 file, not a wav'))).toBeNull()
  })
})

describe('library', () => {
  async function fill() {
    const song = await createSong('River Road')
    const [part] = await listSections(song)
    await updateSection(part!.id, { lyrics: 'Dust on the dashboard\nand nowhere to be' })
    await createIdea('A porch light left on')
    await createProgression(song, ['G', 'Cadd9'])
    await store('Slow strum', { songId: song })
    const memo = await store('Hum', { kind: 'memo' })
    await updateTake(memo, { favorite: true, notes: 'bridge maybe' })
    await store('Lick', { kind: 'idea' }, [ramp(RATE * 3, 0.5)])
    await store('Phone demo', { origin: 'imported' })
    await store('River Road mix', { origin: 'mix', songId: song })
    return song
  }
  test('gathers everything the spec lists, each under its own heading', async () => {
    await fill()
    const counts: Record<string, number> = {}
    for (const i of await listLibrary()) counts[i.kind] = (counts[i.kind] ?? 0) + 1
    expect(counts).toEqual({ song: 1, lyrics: 2, progression: 1, recording: 1, memo: 1, idea: 1, imported: 1, mix: 1 })
  })
  test('searches words, chords, notes and song names, filters and sorts', async () => {
    const song = await fill()
    const items = await listLibrary()
    const names = (f: Partial<LibraryFilter>) => filterLibrary(items, { ...all, ...f }).map((i) => i.title)
    expect(names({ search: 'dashboard' })).toEqual(['River Road, lyrics'])
    expect(names({ search: 'be NOWHERE' })).toEqual(['River Road, lyrics'])
    expect(names({ search: 'cadd9' })).toEqual(['Progression 1'])
    expect(names({ search: 'bridge' })).toEqual(['Hum'])
    expect(names({ search: 'river strum' })).toEqual(['Slow strum'])
    expect(names({ kind: 'imported' })).toEqual(['Phone demo'])
    expect(names({ favorites: true })).toEqual(['Hum'])
    expect(names({ songId: song }).sort()).toEqual(['Progression 1', 'River Road', 'River Road mix', 'River Road, lyrics', 'Slow strum'])
    expect(names({ sort: 'longest' })[0]).toBe('Lick')
    expect(names({ sort: 'name' })[0]).toBe('Hum')
    expect(names({ search: 'zzz' })).toEqual([])
  })
  test('leaves out anything in the trash, along with what belongs to a deleted song', async () => {
    const song = await fill()
    await trashSong(song)
    await trashTake((await db.takes.toArray()).find((t) => t.name === 'Hum')!.id)
    expect((await listLibrary()).map((i) => i.title).sort()).toEqual(['Lick', 'Loose idea', 'Phone demo'])
  })
})

describe('the next step', () => {
  test('follows what has really been done', async () => {
    expect(nextStep(await getActivity()).text).toContain('Start Creating')
    const song = await createSong('Porch')
    expect(nextStep(await getActivity()).text).toContain('write one line')
    const [part] = await listSections(song)
    await updateSection(part!.id, { lyrics: 'one\ntwo\nthree\nfour' })
    expect(nextStep(await getActivity()).label).toBe('Try some chords')
    await updateSection(part!.id, { lyrics: 'one\n'.repeat(9) })
    expect(nextStep(await getActivity()).label).toBe('Make a backup')
  })
  test('goes all the way to a finished song', () => {
    const song = { id: 's', title: 'Porch', status: 'writing', lines: 20, chords: 1, versions: 1, tracks: 0, mixes: 0 }
    const a = { songs: 1, ideas: 0, lessonsDone: 1, backedUp: true, recordings: 0, song }
    expect(nextStep(a).to).toBe('/learning/first-recording')
    expect(nextStep({ ...a, recordings: 1 }).label).toBe('Open its tracks')
    expect(nextStep({ ...a, song: { ...song, tracks: 1 } }).label).toBe('Add a layer')
    expect(nextStep({ ...a, song: { ...song, tracks: 3 } }).text).toContain('export')
    expect(nextStep({ ...a, song: { ...song, tracks: 3, mixes: 1, status: 'finished' } }).text).toContain('Well done')
  })
  test('prompts only ask questions', () => {
    for (const p of PROMPTS) expect(p).toMatch(/\?$/)
    expect(new Set(PROMPTS).size).toBe(PROMPTS.length)
    expect(PROMPTS[promptOfTheDay(Date.now())]).toBeTruthy()
  })
})
