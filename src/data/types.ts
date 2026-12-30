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
}

export interface Setting {
  key: string
  value: unknown
}
