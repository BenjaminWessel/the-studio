import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { beforeEach, expect, test } from 'vitest'
import { backupIsOverdue, createBackup, readBackup, restoreBackup } from '../src/data/backup'
import { db } from '../src/data/db'
import { createIdea, getIdea, listIdeas, moveIdeaToSong, trashIdea, untrashIdea, updateIdea } from '../src/data/ideas'
import { restoreSnapshot, takeSnapshot, listSnapshots } from '../src/data/snapshots'
import { createSong, getSong, listSections, listSongs, setSectionOrder, updateSection, updateSong } from '../src/data/songs'
import {
  addToStructure, applyStructure, deleteStructure, leaveOutOfStructure, listStructures, reorderStructure, saveStructure, undeleteStructure,
} from '../src/data/structures'

const wipe = () => Promise.all(db.tables.map((t) => t.clear()))
beforeEach(wipe)
const lyricsOf = async (id: string) => (await listSections(id)).map((s) => [s.name, s.lyrics])
async function writtenSong(names = ['Verse', 'Chorus', 'Bridge']) {
  const id = await createSong('Song', names)
  for (const s of await listSections(id)) await updateSection(s.id, { lyrics: `words of ${s.name}` })
  return id
}

test('an idea becomes a song, and the original is kept', async () => {
  const text = 'first line\nsecond\n\n  \nthird\n'
  const idea = await createIdea(text)
  const split = await moveIdeaToSong(idea, { split: true })
  expect(await lyricsOf(split)).toEqual([['Idea 1', 'first line\nsecond'], ['Idea 2', 'third']])
  expect(await listIdeas()).toHaveLength(0)
  expect(await getIdea(idea)).toMatchObject({ text, usedInSongId: split })
  await untrashIdea(idea)
  const whole = await moveIdeaToSong(idea, { split: false })
  expect(await lyricsOf(whole)).toEqual([['Idea', text]])
})

test('adding an idea to a song leaves the rest of it alone', async () => {
  const song = await writtenSong()
  const before = await lyricsOf(song)
  await moveIdeaToSong(await createIdea('new'), { songId: song, split: true })
  expect(await lyricsOf(song)).toEqual([...before, ['Idea', 'new']])
})

test('a failed move changes nothing', async () => {
  const idea = await createIdea('keep me')
  await expect(moveIdeaToSong(idea, { songId: 'missing', split: true })).rejects.toThrow()
  expect(await getIdea(idea)).toMatchObject({ deletedAt: null, usedInSongId: null })
  expect(await db.sections.count()).toBe(0)
})

test('an incomplete or muddled order never drops a section', async () => {
  const song = await writtenSong()
  const [verse, chorus] = await listSections(song)
  await setSectionOrder(song, [chorus!.id, 'nonsense', chorus!.id])
  expect((await lyricsOf(song)).map((r) => r[0])).toEqual(['Chorus', 'Verse', 'Bridge'])
  expect((await listSections(song)).find((s) => s.id === verse!.id)?.lyrics).toBe('words of Verse')
})

test('saved orders repeat and leave out sections without touching lyrics', async () => {
  const song = await writtenSong()
  const before = await lyricsOf(song)
  const [verse, chorus, bridge] = await listSections(song)
  const id = await saveStructure(song, 'Chorus first')
  const get = async () => (await listStructures(song))[0]!
  await reorderStructure(id, [(await get()).items[1]!.id])
  await leaveOutOfStructure(id, (await get()).items[2]!.id)
  await Promise.all([addToStructure(id, chorus!.id), addToStructure(id, chorus!.id)])
  expect((await get()).items.map((i) => i.sectionId)).toEqual([chorus!.id, verse!.id, chorus!.id, chorus!.id])
  expect(await lyricsOf(song)).toEqual(before)

  await applyStructure(id)
  expect((await listSections(song)).map((s) => s.id)).toEqual([chorus!.id, verse!.id, bridge!.id])
  expect((await lyricsOf(song)).sort()).toEqual([...before].sort())

  const gone = await deleteStructure(id)
  expect(await listStructures(song)).toHaveLength(0)
  await undeleteStructure(gone)
  expect(await listStructures(song)).toHaveLength(1)
  expect(await lyricsOf(song)).toHaveLength(3)
})

test('using old lyrics keeps the newer ones and the song’s details', async () => {
  const song = await writtenSong()
  const old = await takeSnapshot(song, 'Old')
  const verse = (await listSections(song))[0]!
  await updateSection(verse.id, { lyrics: 'newer' })
  await updateSong(song, { title: 'New title', notes: 'new notes' })
  await restoreSnapshot(old.id, 'lyrics')
  expect((await lyricsOf(song))[0]).toEqual(['Verse', 'words of Verse'])
  expect(await getSong(song)).toMatchObject({ title: 'New title', notes: 'new notes' })
  expect((await listSnapshots(song))[0]!.sections[0]!.lyrics).toBe('newer')
})

test('backups carry ideas and orders, and never overwrite either', async () => {
  const song = await writtenSong()
  const order = await saveStructure(song, 'Other')
  await addToStructure(order, (await listSections(song))[1]!.id)
  const idea = await createIdea('an idea')
  await trashIdea(await createIdea('a deleted idea'))
  const dump = () => Promise.all(db.tables.map((t) => t.toArray()))
  const before = await dump()
  const contents = await readBackup((await createBackup()).blob)
  await wipe()
  expect(await restoreBackup(contents)).toEqual({ added: 3, copied: 0, unchanged: 0 })
  expect(await dump()).toEqual(before)
  expect(await restoreBackup(contents)).toEqual({ added: 0, copied: 0, unchanged: 3 })

  await updateIdea(idea, 'a better idea')
  await updateSection((await listSections(song))[0]!.id, { lyrics: 'better' })
  expect(await restoreBackup(contents)).toEqual({ added: 0, copied: 2, unchanged: 1 })
  expect((await listIdeas()).map((i) => i.text).sort()).toEqual(['a better idea', 'an idea'])
  const copy = (await listSongs()).find((s) => s.id !== song)!
  const ids = (await listSections(copy.id)).map((s) => s.id)
  const [copied] = await listStructures(copy.id)
  expect(copied!.items.map((i) => ids.indexOf(i.sectionId))).toEqual([0, 1, 2, 1])
})

test('backups made in phase 1 still restore', async () => {
  const song = await writtenSong()
  const files = unzipSync(new Uint8Array(await (await createBackup()).blob.arrayBuffer()))
  delete files['ideas.json']
  delete files['structures.json']
  delete files['takes.json']
  delete files['tracks.json']
  delete files['progressions.json']
  files['manifest.json'] = strToU8(strFromU8(files['manifest.json']!).replace(/"format": \d+/, '"format": 1'))
  const before = await lyricsOf(song)
  await wipe()
  expect(await restoreBackup(await readBackup(new Blob([zipSync(files)])))).toMatchObject({ added: 1 })
  expect(await lyricsOf(song)).toEqual(before)
})

test('ideas alone are enough to need a backup', async () => {
  await createIdea('x')
  expect(await backupIsOverdue(Date.now() + 8 * 86_400_000)).toBe(true)
})
