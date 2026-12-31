import { keyChords } from './chords'
import { mod12 } from './notes'

/** Clockwise from the top. F# and Gb are the same sounds, and this app writes F#. */
export const CIRCLE = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'] as const
export const circleNeighbors = (key: string) => {
  const at = CIRCLE.indexOf(key as (typeof CIRCLE)[number])
  return { left: CIRCLE[(at + 11) % 12]!, right: CIRCLE[(at + 1) % 12]! }
}
export const relativeMinor = (key: string) => keyChords(key)[5]!.chord

/** Common shapes, as chord numbers. Nobody owns these. */
export const PATTERNS = [
  { id: 'two', name: 'Two-chord sway', steps: [1, 4, 1, 4], about: 'Home and away, home and away. Good for a story song, because it stays out of the way.' },
  { id: 'three', name: 'Three-chord country', steps: [1, 4, 5, 1], about: 'Leaves, builds, comes home. The backbone of country, folk and blues.' },
  { id: 'lift', name: 'Home, away, home, pull', steps: [1, 4, 1, 5], about: 'Ends on the chord that pulls back, so it’s always ready to go round again.' },
  { id: 'four', name: 'Four-chord song', steps: [1, 5, 6, 4], about: 'Adds one minor chord for a touch of sadness. You’ll hear it everywhere.' },
  { id: 'minor', name: 'Starts sad', steps: [6, 4, 1, 5], about: 'The same four chords, but beginning on the minor one. It feels more restless.' },
] as const
export const patternChords = (key: string, steps: readonly number[]) => steps.map((n) => keyChords(key)[n - 1]!.chord)

export const INTERVALS = [
  { name: 'Same note', feel: 'Two strings at the same height. Useful for tuning.' },
  { name: 'Minor second', feel: 'Tense, like something behind the door.' },
  { name: 'Major second', feel: 'One step along a tune. The most common move in singing.' },
  { name: 'Minor third', feel: 'Soft and a little sad. It makes a chord minor.' },
  { name: 'Major third', feel: 'Warm and sunny. It makes a chord major.' },
  { name: 'Perfect fourth', feel: 'Firm and open. Most neighboring guitar strings are this far apart.' },
  { name: 'Tritone', feel: 'Restless. It badly wants to move somewhere.' },
  { name: 'Perfect fifth', feel: 'Strong and hollow. Two notes of every power chord.' },
  { name: 'Minor sixth', feel: 'Longing. A big reach with some ache in it.' },
  { name: 'Major sixth', feel: 'Sweet and old-fashioned.' },
  { name: 'Minor seventh', feel: 'Bluesy and unfinished.' },
  { name: 'Major seventh', feel: 'Very close to home, but not there yet.' },
  { name: 'Octave', feel: 'The same letter again, higher.' },
] as const

/** Which kinds of step a scale climbs in, worked out from its notes. */
export const stepsBetween = (semitones: readonly number[]) =>
  semitones.map((s, i) => mod12((semitones[i + 1] ?? 12) - s))
