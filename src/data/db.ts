import Dexie, { type Table } from 'dexie'
import type { Idea, Section, Setting, Snapshot, Song, Structure } from './types'

export const DB_NAME = 'the-studio'

/**
 * Real songs live in this database. Never edit an existing version() block once
 * it has shipped. Add a new one with an upgrade() and a test in tests/migrations.test.ts.
 */
export class StudioDB extends Dexie {
  songs!: Table<Song, string>
  sections!: Table<Section, string>
  snapshots!: Table<Snapshot, string>
  ideas!: Table<Idea, string>
  structures!: Table<Structure, string>
  settings!: Table<Setting, string>

  constructor(name = DB_NAME) {
    super(name)
    this.version(1).stores({
      songs: 'id, updatedAt, openedAt',
      sections: 'id, songId',
      snapshots: 'id, songId',
      settings: 'key',
    })
    // Phase 2 only adds tables, so nothing already saved is rewritten.
    this.version(2).stores({
      ideas: 'id, updatedAt',
      structures: 'id, songId',
    })
  }
}

export const db = new StudioDB()
export const openDatabase = () => db.open()
