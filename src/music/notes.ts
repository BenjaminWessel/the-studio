const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const
const LETTER_PITCH: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

export const mod12 = (n: number) => ((n % 12) + 12) % 12

/** 0 for C up to 11 for B. "F#" is 6 and "Gb" is 6 too. */
export function pitchClass(name: string): number {
  const base = LETTER_PITCH[name[0]!]
  if (base === undefined || !/^[A-G](#{0,2}|b{0,2})$/.test(name)) throw new Error(`Not a note: ${name}`)
  return mod12(base + (name.match(/#/g)?.length ?? 0) - (name.slice(1).match(/b/g)?.length ?? 0))
}

/** MIDI number of a note with its octave, such as "E2" (40). Middle C is C4 (60). */
export function midiOf(note: string): number {
  const m = /^([A-G](?:#|b)?)(-?\d)$/.exec(note)
  if (!m) throw new Error(`Not a note with an octave: ${note}`)
  const letter = LETTER_PITCH[m[1]![0]!]! + (m[1]![1] === '#' ? 1 : m[1]![1] === 'b' ? -1 : 0)
  return letter + (Number(m[2]) + 1) * 12
}

export const pitchName = (pitch: number, flats = false) => (flats ? FLATS : SHARPS)[mod12(pitch)]!
export const noteName = (midi: number, flats = false) => `${pitchName(midi, flats)}${Math.floor(midi / 12) - 1}`
export const hzOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/** Spells the note `steps` letters above the root, so the third of D is F#, not Gb. */
export function spell(root: string, semitones: number, steps: number): string {
  const letter = LETTERS[(LETTERS.indexOf(root[0] as (typeof LETTERS)[number]) + steps) % 7]!
  let off = mod12(pitchClass(root) + semitones - LETTER_PITCH[letter]!)
  if (off > 6) off -= 12
  return letter + (off > 0 ? '#' : 'b').repeat(Math.abs(off))
}

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
} as const
export type ScaleKind = keyof typeof SCALES
export const scaleSteps = (kind: ScaleKind): readonly number[] => SCALES[kind]
export const scaleNotes = (root: string, kind: ScaleKind) => SCALES[kind].map((s, i) => spell(root, s, i))
