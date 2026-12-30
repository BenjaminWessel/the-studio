import Dexie from 'dexie'
import { expect, test } from 'vitest'
import { StudioDB } from '../src/data/db'

// A frozen copy of what version 1 wrote to real browsers. Never update it to match new code.
// When the schema changes, this test proves songs from version 1 still open.
const V1 = { songs: 'id, updatedAt, openedAt', sections: 'id, songId', snapshots: 'id, songId', settings: 'key' }
const song = {
  id: 's1', title: 'Old song', status: 'writing', key: 'G', bpm: 82, timeSignature: '4/4', tuningId: 'standard',
  capo: 2, notes: 'a note', createdAt: 1, updatedAt: 2, openedAt: 3, deletedAt: null,
}
const section = { id: 'p1', songId: 's1', name: 'Verse 1', order: 0, lyrics: 'line one\nline two', createdAt: 1, updatedAt: 2, deletedAt: null }
const snapshot = { id: 'v1', songId: 's1', name: 'First', kind: 'named', createdAt: 2, song, sections: [section] }

test('data written by version 1 survives in the current app', async () => {
  const old = new Dexie('migration-v1')
  old.version(1).stores(V1)
  await old.table('songs').add(song)
  await old.table('sections').add(section)
  await old.table('snapshots').add(snapshot)
  await old.table('settings').add({ key: 'beginnerMode', value: false })
  old.close()

  const now = new StudioDB('migration-v1')
  expect(await now.songs.get('s1')).toMatchObject(song)
  expect(await now.sections.where({ songId: 's1' }).toArray()).toMatchObject([section])
  expect(await now.snapshots.get('v1')).toMatchObject(snapshot)
  expect((await now.settings.get('beginnerMode'))?.value).toBe(false)
  now.close()
})
