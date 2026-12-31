import type { ChordMark } from '../words/chordMarks'

export const SONG_STATUSES = ['idea', 'writing', 'developing', 'recording', 'finished'] as const
export type SongStatus = (typeof SONG_STATUSES)[number]

export const TIME_SIGNATURES = ['4/4', '3/4', '6/8', '2/4', '12/8'] as const
export const MAX_CAPO = 12
export const BPM_RANGE = { min: 20, max: 300 } as const

export interface Song {
  id: string
  title: string
  status: SongStatus
  /** The key the song SOUNDS in, not the shapes played with a capo. */
  key: string | null
  bpm: number | null
  timeSignature: string | null
  tuningId: string
  capo: number
  notes: string
  createdAt: number
  updatedAt: number
  openedAt: number
  /** Set when the song is in the trash. */
  deletedAt: number | null
}

export interface Section {
  id: string
  songId: string
  name: string
  order: number
  lyrics: string
  /** Chords above the words. They're the shapes you play, before any capo. Missing on older sections. */
  chords?: ChordMark[]
  /** The progression this section uses, if one is picked. */
  progressionId?: string | null
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface Snapshot {
  id: string
  songId: string
  name: string
  /** "safety" copies are made automatically before an older version is restored. */
  kind: 'named' | 'safety'
  createdAt: number
  song: Song
  sections: Section[]
  /** Missing on versions saved before the studio had progressions. */
  progressions?: Progression[]
}

/** A run of chords. It belongs to a song, or to none yet. */
export interface Progression {
  id: string
  songId: string | null
  name: string
  /** Chord names are the shapes you play, before any capo. */
  chords: { id: string; chord: string; beats: number }[]
  /** Used while it has no song. In a song, the song's own speed, tuning and capo count. */
  bpm: number
  tuningId: string
  capo: number
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

/** Loose lines that don't belong to a song yet. */
export interface Idea {
  id: string
  text: string
  createdAt: number
  updatedAt: number
  /** Set when the idea is in the trash, or once its words have moved into a song. */
  deletedAt: number | null
  /** The song its words went into, if any. */
  usedInSongId: string | null
}

/**
 * An alternate running order. It points at the song's sections instead of copying them,
 * so it can repeat or leave out a section without ever touching the lyrics.
 */
export interface Structure {
  id: string
  songId: string
  name: string
  items: { id: string; sectionId: string }[]
  createdAt: number
  updatedAt: number
}

export const TAKE_KINDS = ['guitar', 'vocal', 'harmonica', 'memo', 'idea', 'other'] as const
export type TakeKind = (typeof TAKE_KINDS)[number]

/** One recording. The sound itself is in `chunks` and is never changed after it is recorded. */
export interface Take {
  id: string
  songId: string | null
  sectionId: string | null
  trackId: string | null
  name: string
  kind: TakeKind
  favorite: boolean
  notes: string
  sampleRate: number
  frames: number
  /** Missing means one. With two, the chunks hold left and right samples in turn. */
  channels?: 2
  /** Missing means it was recorded here. */
  origin?: 'imported' | 'mix'
  /** The loudest moment in each hundredth of a second, 0 to 255, for drawing. */
  peaks: Uint8Array<ArrayBuffer>
  /** Still "recording" on the next launch means the studio closed in the middle of it. */
  state: 'recording' | 'ready'
  device: string
  /** Where on the song's timeline this take was started, in seconds. */
  start: number
  /** The measured delay to take off when placing it. The audio is left as recorded. */
  latencyMs: number
  /** The computer couldn't keep up at some point, so there may be a click or a skip. */
  hasGaps: boolean
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

/** About a second of sound: 32-bit float samples. */
export interface Chunk {
  takeId: string
  index: number
  samples: ArrayBuffer
}

/** One layer of a song, such as the guitar. It can hold several takes and plays one of them. */
export interface Track {
  id: string
  songId: string
  name: string
  kind: TakeKind
  order: number
  takeId: string | null
  volume: number
  pan: number
  muted: boolean
  solo: boolean
  nudgeMs: number
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

/** A tuning the user made. The notes are fixed once saved. */
export interface CustomTuning {
  id: string
  name: string
  /** Six notes with octaves, low string first. */
  notes: string[]
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

/** What has been learned: "lesson:<id>" or "drill:<id>". */
export interface Progress {
  id: string
  /** When a lesson was marked done. */
  doneAt: number | null
  /** For practice questions. */
  tries: number
  right: number
  updatedAt: number
}

export interface Setting {
  key: string
  value: unknown
}
