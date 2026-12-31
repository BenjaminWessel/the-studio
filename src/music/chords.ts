import { mod12, pitchClass, scaleNotes, spell, type ScaleKind } from './notes'

interface Quality {
  name: string
  /** Distance above the root in semitones, and which letter it's spelled with. */
  tones: readonly (readonly [semitones: number, step: number])[]
  /** Tones the chord isn't itself without. The fifth can usually be left out. */
  essential: readonly number[]
  about: string
}

const ROOT = [0, 0] as const
const THIRD = [4, 2] as const
const FLAT3 = [3, 2] as const
const FIFTH = [7, 4] as const
const FLAT7 = [10, 6] as const

export const QUALITIES = {
  '': { name: 'major', tones: [ROOT, THIRD, FIFTH], essential: [0, 4], about: 'Sounds settled and open. Major chords are the backbone of most country and folk songs.' },
  m: { name: 'minor', tones: [ROOT, FLAT3, FIFTH], essential: [0, 3], about: 'Sounds sadder or more serious than the major chord. Only one note is different, and it’s one fret lower.' },
  '7': { name: 'seventh', tones: [ROOT, THIRD, FIFTH, FLAT7], essential: [0, 4, 10], about: 'A major chord with an extra note that makes it lean toward the next chord. Very common in blues and country.' },
  m7: { name: 'minor seventh', tones: [ROOT, FLAT3, FIFTH, FLAT7], essential: [0, 3, 10], about: 'A softer, less sad minor chord. Good for a gentle verse.' },
  maj7: { name: 'major seventh', tones: [ROOT, THIRD, FIFTH, [11, 6]], essential: [0, 4, 11], about: 'Dreamy and a little wistful. It rests less firmly than the plain major chord.' },
  sus2: { name: 'suspended second', tones: [ROOT, [2, 1], FIFTH], essential: [0, 2], about: 'Neither major nor minor. It sounds open, and it often moves to the plain major chord.' },
  sus4: { name: 'suspended fourth', tones: [ROOT, [5, 3], FIFTH], essential: [0, 5], about: 'Sounds like it’s waiting. Let it fall back to the plain major chord.' },
  '7sus4': { name: 'seventh suspended fourth', tones: [ROOT, [5, 3], FIFTH, FLAT7], essential: [0, 5, 10], about: 'Open and unresolved. It wants to move on, but gently.' },
  add9: { name: 'added ninth', tones: [ROOT, THIRD, FIFTH, [2, 1]], essential: [0, 4, 2], about: 'A major chord with some extra shimmer. It can stand in for the plain major chord.' },
  '5': { name: 'power chord', tones: [ROOT, FIFTH], essential: [0, 7], about: 'Only two different notes, so it’s neither happy nor sad. It leaves room for the voice to decide.' },
  dim: { name: 'diminished', tones: [ROOT, FLAT3, [6, 4]], essential: [0, 3, 6], about: 'Tense and unsettled. It’s rare in folk songs, and usually passes quickly to the next chord.' },
} as const satisfies Record<string, Quality>
export type QualityId = keyof typeof QUALITIES
export const QUALITY_IDS = Object.keys(QUALITIES) as QualityId[]

export interface Chord {
  root: string
  quality: QualityId
  /** A different lowest note, as in G/B. */
  bass: string | null
}

export const chordName = (c: Chord) => `${c.root}${c.quality}${c.bass ? `/${c.bass}` : ''}`

const ALIASES: Record<string, QualityId> = {
  maj: '', M: '', major: '', min: 'm', minor: 'm', '-': 'm', dom7: '7', min7: 'm7', '-7': 'm7', M7: 'maj7', major7: 'maj7',
  sus: 'sus4', '7sus': '7sus4', '°': 'dim', o: 'dim', '(add9)': 'add9',
}

/** Understands what people usually type: "am7", "F♯m", "Gsus", "D/f#". Null if it isn't a chord we know. */
export function parseChord(text: string): Chord | null {
  const m = /^([A-Ga-g])([#♯b♭]?)([^/]*)(?:\/([A-Ga-g])([#♯b♭]?))?$/.exec(text.trim().replace(/\s+/g, ''))
  if (!m) return null
  const plain = (letter: string, sign: string) => letter.toUpperCase() + sign.replace('♯', '#').replace('♭', 'b')
  const kind = m[3]!
  const quality = kind in QUALITIES ? (kind as QualityId) : ALIASES[kind]
  if (quality === undefined) return null
  return { root: plain(m[1]!, m[2]!), quality, bass: m[4] ? plain(m[4], m[5]!) : null }
}

export function chord(name: string): Chord {
  const c = parseChord(name)
  if (!c) throw new Error(`Unknown chord: ${name}`)
  return c
}

export const chordNotes = (c: Chord) => QUALITIES[c.quality].tones.map(([s, step]) => spell(c.root, s, step))
export const chordPitches = (c: Chord) => QUALITIES[c.quality].tones.map(([s]) => mod12(pitchClass(c.root) + s))
export const essentialPitches = (c: Chord) => QUALITIES[c.quality].essential.map((s) => mod12(pitchClass(c.root) + s))
export const isMinorish = (q: QualityId) => q === 'm' || q === 'm7' || q === 'dim'

const MAJOR_ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const MINOR_ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']
export const rootsFor = (q: QualityId) => (isMinorish(q) ? MINOR_ROOTS : MAJOR_ROOTS)

/** The same chord moved up, with the usual spelling. */
export function transpose(c: Chord, semitones: number): Chord {
  if (mod12(semitones) === 0) return c
  const root = rootsFor(c.quality)[mod12(pitchClass(c.root) + semitones)]!
  const bassUp = c.bass && mod12(pitchClass(c.bass) - pitchClass(c.root))
  const tone = QUALITIES[c.quality].tones.find(([s]) => s === bassUp)
  const bass = c.bass === null ? null : tone ? spell(root, tone[0], tone[1]) : MAJOR_ROOTS[mod12(pitchClass(c.bass) + semitones)]!
  return { ...c, root, bass }
}

/** What a chord shape sounds like with a capo on. */
export function sounding(name: string, capo: number): string {
  const c = parseChord(name)
  return c ? chordName(transpose(c, capo)) : name
}

export interface KeyChord {
  /** Roman numeral. Capitals are major, small letters are minor. */
  numeral: string
  chord: string
}

const NUMERALS = {
  major: [['I', ''], ['ii', 'm'], ['iii', 'm'], ['IV', ''], ['V', ''], ['vi', 'm'], ['vii°', 'dim']],
  minor: [['i', 'm'], ['ii°', 'dim'], ['III', ''], ['iv', 'm'], ['v', 'm'], ['VI', ''], ['VII', '']],
} as const

/** The seven chords built from a key's own notes. `key` is "G" or "Em". */
export function keyChords(key: string): KeyChord[] {
  const kind: ScaleKind = key.endsWith('m') ? 'minor' : 'major'
  return scaleNotes(key.replace(/m$/, ''), kind).map((root, i) => {
    const [numeral, quality] = NUMERALS[kind][i]!
    return { numeral, chord: chordName({ root, quality, bass: null }) }
  })
}
