import { ChordPlayer } from '../audio/chordPlayer'
import { getAudioContext } from '../audio/context'
import { strum } from '../audio/pluck'
import type { Progression, Song } from '../data/types'
import { chordPitches, parseChord } from '../music/chords'
import { mod12, pitchClass } from '../music/notes'
import { shapeNotes, shapesFor } from '../music/shapes'
import { findTuning, type Tuning } from '../music/tunings'
import { DEFAULT_BPM } from '../music/rhythm'
import { claimPlayback } from './playback'
import { isBusy } from './recorder'

export const chordPlayer = new ChordPlayer()
let playingFor: string | null = null
export const isPlayingFor = (owner: string) => chordPlayer.playing && playingFor === owner

/** How chords are being played: a song's own settings, or a loose progression's. */
export interface Setup {
  bpm: number
  tuning: Tuning
  capo: number
}
export function setupOf(p: Pick<Progression, 'bpm' | 'tuningId' | 'capo'>, song: Song | null, tunings: readonly Tuning[]): Setup {
  const id = song?.tuningId ?? p.tuningId
  return { bpm: song ? (song.bpm ?? DEFAULT_BPM) : p.bpm, tuning: tunings.find((t) => t.id === id) ?? findTuning('standard')!, capo: song?.capo ?? p.capo }
}

/** The strings a chord plays, low to high, as MIDI numbers. */
export function notesOf(name: string, { tuning, capo }: Pick<Setup, 'tuning' | 'capo'>): number[] {
  const shape = shapesFor(name, tuning)[0]
  if (shape) return shapeNotes(shape.frets, tuning, capo).filter((n) => n !== null)
  const c = parseChord(name)
  if (!c) return []
  // No shape fits this tuning, so play the plain notes of the chord around the middle of the neck.
  const root = pitchClass(c.root)
  return chordPitches(c).map((p) => 48 + root + mod12(p - root) + capo)
}

/** Plays a few notes as one strum, or one after another when `spread` is large. Never during a take. */
export async function hearNotes(notes: readonly number[], spread?: number) {
  if (isBusy() || notes.length === 0) return
  const context = await getAudioContext()
  strum(context, context.destination, notes, context.currentTime + 0.02, spread === undefined ? {} : { spread })
}
export const hearChord = (name: string, setup: Pick<Setup, 'tuning' | 'capo'>) => hearNotes(notesOf(name, setup))

/** `owner` says which list of chords this is, so only that one shows as playing. */
export async function playChords(owner: string, chords: readonly { chord: string; beats: number }[], setup: Setup, loop: boolean) {
  if (isBusy()) return
  claimPlayback(chordPlayer)
  playingFor = owner
  await chordPlayer.play(chords.map((c) => ({ beats: c.beats, notes: notesOf(c.chord, setup) })), { bpm: setup.bpm, loop })
}
