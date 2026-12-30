import Dexie, { type Table } from 'dexie'
import type { Section, Setting, Snapshot, Song } from './types'

export const DB_NAME = 'the-studio'

/**
 * Real songs live in this database. Never edit an existing version() block once
 * it has shipped. Add a new one with an upgrade() and a test in tests/migrations.test.ts.
 */
export class StudioDB extends Dexie {
  songs!: Table<Song, string>
  sections!: Table<Section, string>
  snapshots!: Table<Snapshot, string>
  settings!: Table<Setting, string>

  constructor(name = DB_NAME) {
    super(name)
    this.version(1).stores({
      songs: 'id, updatedAt, openedAt',
      sections: 'id, songId',
      snapshots: 'id, songId',
      settings: 'key',
    })
  }
}

export const db = new StudioDB()
export const openDatabase = () => db.open()
