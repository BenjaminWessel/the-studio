import Dexie from 'dexie'
import { beforeEach, describe, expect, test } from 'vitest'
import { pluck } from '../src/audio/pluck'
import { createBackup, readBackup, restoreBackup } from '../src/data/backup'
import { db } from '../src/data/db'
import {
  addChords, createProgression, editChord, listProgressions, listSongProgressions, moveChord, moveProgression, trashProgression, untrashProgression, updateProgression,
} from '../src/data/progressions'
import { listSnapshots, restoreSnapshot, takeSnapshot } from '../src/data/snapshots'
import { changeChord, createSong, listSections, placeChord, removeChord, setSectionProgression, shiftChord, updateSection } from '../src/data/songs'
import { beginTake, listSongTakes, TakeWriter, updateTake } from '../src/data/takes'
import { chordAt, strumsBetween } from '../src/music/progression'
import { chordsAsText, moveMarks } from '../src/words/chordMarks'

beforeEach(() => Promise.all(db.tables.map((t) => t.clear())))

describe('timing', () => {
  const items = [{ beats: 4 }, { beats: 2 }, { beats: 3 }]
  test('each chord starts and ends on its own beat, and the loop comes round exactly', () => {
    expect([0, 3.99, 4, 6, 8.9, 9, 13].map((b) => chordAt(items, b, true)!.index)).toEqual([0, 0, 1, 2, 2, 0, 1])
    expect(chordAt(items, 9, false)).toBeNull()
    expect(strumsBetween(items, 0, 9, false).filter((s) => s.first).map((s) => s.beat)).toEqual([0, 4, 6])
    expect(strumsBetween(items, 8999, 9001, true)).toEqual([
      { index: 2, beat: 8999, left: 1, first: false }, { index: 0, beat: 9000, left: 4, first: true },
    ])
  })
  test('booking in pieces never doubles or skips a strum', () => {
    const pieces = []
    for (let i = 0; i < 40; i += 3) pieces.push(...strumsBetween(items, i, Math.min(40, i + 3), true))
    expect(pieces).toEqual(strumsBetween(items, 0, 40, true))
  })
})

test('the preview strings are in tune to within 3 cents', () => {
  const rate = 48000
  for (const hz of [65.41, 82.41, 110, 146.83, 196, 246.94, 329.63, 440, 659.26]) {
    const s = pluck(hz, rate, rate * 1.5)
    // Find the average length of one cycle over many cycles, after the attack.
    const power = (lag: number) => { let sum = 0; for (let i = rate / 4; i < rate / 4 + 12000; i++) sum += s[i]! * s[i + lag]!; return sum }
    const cycles = Math.floor(0.4 * hz)
    const about = (cycles * rate) / hz
    let best = Math.round(about)
    for (let lag = Math.floor(about - (0.45 * rate) / hz); lag <= about + (0.45 * rate) / hz; lag++) if (power(lag) > power(best)) best = lag
    expect(Math.abs(1200 * Math.log2((cycles * rate) / best / hz)), `${hz} Hz`).toBeLessThan(3)
  }
})

describe('chords stay with their words', () => {
  const before = 'Red dust on the window\nRain on the road tonight'
  const on = (text: string, marks: { at: number }[]) => marks.map((m) => text.slice(m.at).match(/^\S*/)![0])
  const marks = ['window', 'Rain', 'road'].map((w, i) => ({ id: String(i), chord: 'CGD'[i]!, at: before.indexOf(w) }))
  test.each([
    ['typing earlier in the line', 'Old red dust on the window\nRain on the road tonight', ['window', 'Rain', 'road']],
    ['typing right before a word', 'Red dust on the old window\nRain on the road tonight', ['window', 'Rain', 'road']],
    ['a new line above', 'A whole new line\nRed dust on the window\nRain on the road tonight', ['window', 'Rain', 'road']],
    ['splitting a line', 'Red dust on the\nwindow\nRain on the road tonight', ['window', 'Rain', 'road']],
    ['changing the word itself', 'Red dust on the mirror\nRain on the road tonight', ['mirror', 'Rain', 'road']],
    ['cutting another word', 'Red dust on the window\nRain on road tonight', ['window', 'Rain', 'road']],
    ['joining the lines', 'Red dust on the window Rain on the road tonight', ['window', 'Rain', 'road']],
  ])('%s', (_, after, expected) => {
    expect(on(after, moveMarks(marks, before, after))).toEqual(expected)
  })
  test('deleting everything keeps every chord', () => {
    expect(moveMarks(marks, before, '')).toMatchObject([{ at: 0 }, { at: 0 }, { at: 0 }])
  })
  test('words typed after a chord on an empty line sit under it', () => {
    expect(moveMarks([{ id: 'a', chord: 'G', at: 0 }], '', 'Hello')[0]!.at).toBe(0)
    expect(moveMarks([{ id: 'a', chord: 'G', at: 3 }], 'One\nTwo', 'One more\nTwo')[0]!.at).toBe(3)
  })

  test('in the real song, through many saves, a cut and an undo', async () => {
    const [section] = await listSections(await createSong('x'))
    const id = section!.id
    const get = async () => (await db.sections.get(id))!
    await updateSection(id, { lyrics: before })
    await placeChord(id, 'C', before.indexOf('window') + 3)
    await placeChord(id, 'G', before.indexOf('Rain'))
    const d = await placeChord(id, 'D', before.indexOf('road'))
    expect(on(before, (await get()).chords!)).toEqual(['window', 'Rain', 'road'])
    let text = before
    for (const c of 'So much ') await updateSection(id, { lyrics: (text = text.slice(0, 0) + c + text) })
    expect(on(text, (await get()).chords!)).toEqual(['window', 'Rain', 'road'])
    await updateSection(id, { lyrics: '' })
    expect((await get()).chords).toHaveLength(3)
    await updateSection(id, { lyrics: text })
    expect(on(text, (await get()).chords!)).toEqual(['window', 'Rain', 'road'])
    await shiftChord(id, d, 1)
    expect(on(text, (await get()).chords!)).toEqual(['window', 'Rain', 'tonight'])
    await changeChord(id, d, 'Em')
    await placeChord(id, 'Am', text.indexOf('window'))
    expect((await get()).chords!.map((c) => c.chord)).toEqual(['Am', 'G', 'Em'])
    await removeChord(id, d)
    expect((await get()).chords).toHaveLength(2)
  })

  test('plain-text chord sheets line up', () => {
    expect(chordsAsText('Rain on the road\nPlain', [{ id: 'a', chord: 'G', at: 0 }, { id: 'b', chord: 'Cadd9', at: 12 }])).toBe('G           Cadd9\nRain on the road\nPlain')
    expect(chordsAsText('I go', [{ id: 'a', chord: 'Cmaj7', at: 0 }, { id: 'b', chord: 'G', at: 2 }])).toBe('Cmaj7 G\nI     go')
  })
})

describe('progressions', () => {
  test('are built, changed, moved to a song and brought back from the trash', async () => {
    const id = await createProgression(null, ['G', 'C'])
    await addChords(id, ['D'])
    const chords = (await db.progressions.get(id))!.chords
    await editChord(id, chords[0]!.id, { beats: 8 })
    await moveChord(id, chords[2]!.id, -1)
    await moveChord(id, chords[0]!.id, -1)
    expect((await db.progressions.get(id))!.chords.map((c) => [c.chord, c.beats])).toEqual([['G', 8], ['D', 4], ['C', 4]])
    const song = await createSong('x')
    await moveProgression(id, song)
    const [section] = await listSections(song)
    await setSectionProgression(section!.id, id)
    expect(await listSongProgressions(song)).toHaveLength(1)
    await trashProgression(id)
    expect(await listProgressions()).toHaveLength(0)
    await untrashProgression(id)
    await moveProgression(id, null)
    expect((await db.sections.get(section!.id))!.progressionId).toBeNull()
  })

  test('go back with a full version, and the newer one is in the safety copy', async () => {
    const song = await createSong('x')
    const id = await createProgression(song, ['G'])
    const old = await takeSnapshot(song, 'old')
    await addChords(id, ['Em'])
    await restoreSnapshot(old.id)
    expect((await db.progressions.get(id))!.chords).toHaveLength(1)
    const safety = (await listSnapshots(song)).find((s) => s.kind === 'safety')!
    expect(safety.progressions![0]!.chords).toHaveLength(2)
  })
})

test('chords, progressions and melody ideas survive a backup, and a clash makes a full copy', async () => {
  const song = await createSong('Mine')
  const [section] = await listSections(song)
  const p = await createProgression(song, ['G', 'C'])
  const loose = await createProgression(null, ['Am'])
  await setSectionProgression(section!.id, p)
  await updateSection(section!.id, { lyrics: 'Hello there' })
  await placeChord(section!.id, 'G', 6)
  await takeSnapshot(song, 'v')
  const memo = await beginTake({ kind: 'memo', songId: song, sectionId: section!.id, sampleRate: 48000, device: 'x' })
  const w = new TakeWriter(memo, 48000)
  w.add(new Float32Array(500).fill(0.2))
  await w.finish(false)
  await updateTake(memo, { notes: 'Slower' })
  const all = async () => ({ sections: await db.sections.toArray(), progressions: await db.progressions.toArray(), takes: await db.takes.toArray(), snapshots: await db.snapshots.toArray() })
  const before = await all()

  const contents = await readBackup((await createBackup()).blob)
  await Promise.all(db.tables.map((t) => t.clear()))
  expect(await restoreBackup(contents)).toEqual({ added: 2, copied: 0, unchanged: 0 })
  expect(await all()).toEqual(before)
  expect((await listSongTakes(song))[0]).toMatchObject({ kind: 'memo', sectionId: section!.id, notes: 'Slower' })
  expect(await restoreBackup(contents)).toEqual({ added: 0, copied: 0, unchanged: 2 })

  await addChords(p, ['D'])
  await updateProgression(loose, { name: 'New name' })
  expect(await restoreBackup(contents)).toEqual({ added: 0, copied: 2, unchanged: 0 })
  const copySong = (await db.songs.toArray()).find((s) => s.id !== song)!
  const [copied] = await listSongProgressions(copySong.id)
  expect(copied!.chords.map((c) => c.chord)).toEqual(['G', 'C'])
  const copiedSection = (await listSections(copySong.id)).find((s) => s.chords?.length)!
  expect(copiedSection).toMatchObject({ progressionId: copied!.id, chords: [{ chord: 'G', at: 6 }] })
})

test('a version 3 database gains progressions and keeps everything', async () => {
  const name = 'migration-v3-to-4'
  const old = new Dexie(name)
  old.version(3).stores({
    songs: 'id, updatedAt, openedAt', sections: 'id, songId', snapshots: 'id, songId', settings: 'key', ideas: 'id, updatedAt', structures: 'id, songId',
    takes: 'id, songId, trackId, state, updatedAt', chunks: '[takeId+index]', tracks: 'id, songId',
  })
  const row = { id: 's', songId: 'x', name: 'Verse', order: 0, lyrics: 'Words', createdAt: 1, updatedAt: 1, deletedAt: null }
  await old.table('sections').add(row)
  old.close()
  const { StudioDB } = await import('../src/data/db')
  const now = new StudioDB(name)
  expect(await now.sections.get('s')).toEqual(row)
  expect(await now.progressions.count()).toBe(0)
  now.close()
})

test('custom tunings and learning progress survive a backup, and progress never goes backwards', async () => {
  const { createTuning } = await import('../src/data/tunings')
  await Promise.all(db.tables.map((t) => t.clear()))
  const id = await createTuning('Porch', ['C2', 'A2', 'D3', 'G3', 'B3', 'E4'])
  await db.progress.add({ id: 'lesson', doneAt: 5, tries: 2, right: 1, updatedAt: 5 })
  const contents = await readBackup((await createBackup()).blob)
  await Promise.all(db.tables.map((t) => t.clear()))
  await db.progress.add({ id: 'lesson', doneAt: null, tries: 9, right: 7, updatedAt: 9 })
  await restoreBackup(contents)
  expect(await db.tunings.get(id)).toMatchObject({ name: 'Porch', notes: ['C2', 'A2', 'D3', 'G3', 'B3', 'E4'] })
  expect(await db.progress.get('lesson')).toMatchObject({ doneAt: 5, tries: 9, right: 7 })
})
