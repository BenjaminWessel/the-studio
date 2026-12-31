import { strToU8, zipSync } from 'fflate'
import { beforeEach, describe, expect, test } from 'vitest'
import { backupIsOverdue, BackupError, createBackup, readBackup, recordBackup, restoreBackup } from '../src/data/backup'
import { db } from '../src/data/db'
import { setBeginnerMode, getBeginnerMode } from '../src/data/settings'
import { listSnapshots, restoreSnapshot, takeSnapshot } from '../src/data/snapshots'
import {
  addSection, createSong, DEFAULT_SECTIONS, getSong, listRemovedSections, listSections, listSongs, listTrashedSongs,
  moveSection, removeSection, returnSection, searchSongs, trashSong, untrashSong, updateSection, updateSong,
} from '../src/data/songs'

const tables = () => db.tables
const wipe = () => Promise.all(tables().map((t) => t.clear()))
beforeEach(wipe)

const lyricsOf = async (id: string) => (await listSections(id)).map((s) => [s.name, s.lyrics])

async function writtenSong(title = 'Test song') {
  const id = await createSong(title)
  for (const s of await listSections(id)) await updateSection(s.id, { lyrics: `words of ${s.name}` })
  return id
}

describe('songs and sections', () => {
  test('a new song starts with the usual sections', async () => {
    const id = await createSong('  My song ')
    expect((await getSong(id))?.title).toBe('My song')
    expect((await listSections(id)).map((s) => s.name)).toEqual(DEFAULT_SECTIONS)
  })

  test('reordering never loses or mixes up lyrics', async () => {
    const id = await writtenSong()
    const start = await listSections(id)
    for (const [i, by] of [[0, 1], [6, -1], [3, 1], [3, -1]] as const) await moveSection(start[i]!.id, by)
    const after = await listSections(id)
    expect(after).toHaveLength(7)
    expect(after.map((s) => s.id)).not.toEqual(start.map((s) => s.id))
    for (const s of after) expect(s.lyrics).toBe(`words of ${s.name}`)
  })

  test('simultaneous moves keep every section', async () => {
    const id = await writtenSong()
    const s = await listSections(id)
    await Promise.all([moveSection(s[0]!.id, 1), moveSection(s[2]!.id, 1), moveSection(s[6]!.id, -1)])
    expect((await listSections(id)).map((x) => x.order)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  test('removed sections and trashed songs come back whole', async () => {
    const id = await writtenSong()
    const chorus = (await listSections(id))[3]!
    await removeSection(chorus.id)
    expect((await listRemovedSections(id)).map((s) => s.id)).toEqual([chorus.id])
    await addSection(id, 'Tag')
    await returnSection(chorus.id)
    expect((await lyricsOf(id)).at(-1)).toEqual(['Chorus', 'words of Chorus'])

    await trashSong(id)
    expect(await listSongs()).toHaveLength(0)
    expect(await listTrashedSongs()).toHaveLength(1)
    await untrashSong(id)
    expect((await lyricsOf(id)).length).toBe(8)
  })

  test('search looks in titles, notes and current lyrics', async () => {
    const a = await writtenSong('River road')
    const b = await createSong('Other')
    await updateSong(b, { notes: 'About the RIVER' })
    expect((await searchSongs('river')).map((s) => s.id).sort()).toEqual([a, b].sort())
    expect((await searchSongs('words of bridge')).map((s) => s.id)).toEqual([a])
    await removeSection((await listSections(a))[5]!.id)
    expect(await searchSongs('words of bridge')).toHaveLength(0)
  })

  test('saving to something that is gone fails instead of claiming success', async () => {
    await expect(updateSong('nope', { title: 'x' })).rejects.toThrow()
    await expect(updateSection('nope', { lyrics: 'x' })).rejects.toThrow()
  })
})

describe('versions', () => {
  test('restoring an old version keeps the newer one', async () => {
    const id = await writtenSong('Old title')
    const old = await takeSnapshot(id, 'First')
    const before = await lyricsOf(id)

    const [intro, verse] = await listSections(id)
    await updateSection(verse!.id, { lyrics: 'newer words' })
    await updateSong(id, { title: 'New title', capo: 2 })
    await removeSection(intro!.id)
    const added = await addSection(id, 'Verse 3')
    await updateSection(added, { lyrics: 'added later' })
    const newer = await lyricsOf(id)

    await restoreSnapshot(old.id)
    expect(await lyricsOf(id)).toEqual(before)
    expect(await getSong(id)).toMatchObject({ title: 'Old title', capo: 0 })

    const [safety] = await listSnapshots(id)
    expect(safety!.kind).toBe('safety')
    await restoreSnapshot(safety!.id)
    expect(await lyricsOf(id)).toEqual(newer)
    expect(await getSong(id)).toMatchObject({ title: 'New title', capo: 2 })
    expect(await listSnapshots(id)).toHaveLength(3)
  })
})

describe('backup', () => {
  const dump = async () => Promise.all(tables().map((t) => t.toArray()))

  test('restores everything into an empty studio', async () => {
    const a = await writtenSong('One')
    await takeSnapshot(a, 'First')
    await removeSection((await listSections(a))[0]!.id)
    await trashSong(await writtenSong('Two'))
    await setBeginnerMode(false)
    const before = await dump()
    const { blob } = await createBackup()
    await wipe()
    expect(await restoreBackup(await readBackup(blob))).toEqual({ added: 2, copied: 0, unchanged: 0 })
    expect(await dump()).toEqual(before)
    expect(await getBeginnerMode()).toBe(false)
  })

  test('never overwrites work that changed since', async () => {
    const id = await writtenSong('Mine')
    const same = await writtenSong('Same')
    const snap = await takeSnapshot(id, 'First')
    const { blob } = await createBackup()
    const verse = (await listSections(id))[1]!
    await updateSection(verse.id, { lyrics: 'much better words' })
    const current = await lyricsOf(id)

    expect(await restoreBackup(await readBackup(blob))).toEqual({ added: 0, copied: 1, unchanged: 1 })
    expect(await lyricsOf(id)).toEqual(current)
    const copy = (await listSongs()).find((s) => s.title === 'Mine (from backup)')!
    expect((await lyricsOf(copy.id))[1]).toEqual(['Verse 1', 'words of Verse 1'])
    expect(await getSong(same)).not.toBeNull()

    // The copy's versions work on the copy and leave the original alone.
    const [copied] = await listSnapshots(copy.id)
    expect(copied!.id).not.toBe(snap.id)
    await restoreSnapshot(copied!.id)
    expect(await lyricsOf(id)).toEqual(current)
    expect(await listSections(copy.id)).toHaveLength(7)
  })

  test('rejects wrong, damaged and newer files without changing anything', async () => {
    const id = await writtenSong()
    const { blob } = await createBackup()
    const zip = (o: Record<string, unknown>) => zipSync(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, strToU8(JSON.stringify(v))])))
    const manifest = { app: 'the-studio', format: 1, createdAt: 1 }
    const empty = { 'songs.json': [], 'sections.json': [], 'snapshots.json': [], 'settings.json': [] }
    for (const bad of [
      strToU8('not a zip'), blob.slice(0, blob.size / 2), zip({ 'hello.json': 1 }),
      zip({ 'manifest.json': manifest }), zip({ ...empty, 'manifest.json': { ...manifest, format: 99 } }),
      zip({ ...empty, 'manifest.json': manifest, 'songs.json': [{ id: 'x' }] }),
      zip({ ...empty, 'manifest.json': manifest, 'sections.json': [{ ...(await listSections(id))[0] }] }),
    ]) await expect(readBackup(bad instanceof Blob ? bad : new Blob([bad as Uint8Array<ArrayBuffer>]))).rejects.toThrow(BackupError)
    expect(await listSongs()).toHaveLength(1)
  })

  test('reminds only when there is newer work and a week has passed', async () => {
    const day = 24 * 60 * 60 * 1000
    const now = Date.now()
    expect(await backupIsOverdue(now + 30 * day)).toBe(false)
    const id = await createSong('x')
    expect(await backupIsOverdue(now + 2 * day)).toBe(false)
    expect(await backupIsOverdue(now + 8 * day)).toBe(true)
    await recordBackup(Date.now() + 1)
    expect(await backupIsOverdue(now + 30 * day)).toBe(false)
    await db.songs.update(id, { updatedAt: now + 5 * day })
    expect(await backupIsOverdue(now + 6 * day)).toBe(false)
    expect(await backupIsOverdue(now + 9 * day)).toBe(true)
  })
})
