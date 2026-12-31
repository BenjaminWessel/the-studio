import Dexie, { type Table } from 'dexie'
import type { Chunk, CustomTuning, Idea, Progress, Progression, Section, Setting, Snapshot, Song, Structure, Take, Track } from './types'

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
  takes!: Table<Take, string>
  chunks!: Table<Chunk, [string, number]>
  tracks!: Table<Track, string>
  progressions!: Table<Progression, string>
  tunings!: Table<CustomTuning, string>
  progress!: Table<Progress, string>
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
    // Phase 3 and 4: recordings and tracks. Again only new tables.
    this.version(3).stores({
      takes: 'id, songId, trackId, state, updatedAt',
      chunks: '[takeId+index]',
      tracks: 'id, songId',
    })
    // Phase 5: chord progressions. Sections gain optional chord fields, which need no rewrite.
    this.version(4).stores({ progressions: 'id, songId, updatedAt' })
    // Phase 6 and 7: custom tunings and lesson progress.
    this.version(5).stores({ tunings: 'id', progress: 'id' })
  }
}

export const db = new StudioDB()
export const openDatabase = () => db.open()
