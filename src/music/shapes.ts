import { chord, chordName, chordPitches, essentialPitches, isMinorish, parseChord, type Chord } from './chords'
import { midiOf, mod12, noteName, pitchClass } from './notes'
import type { Tuning } from './tunings'

export interface Shape {
  chord: string
  /** Low string first. null means the string isn't played. */
  frets: readonly (number | null)[]
  /** 1 is the index finger, 4 the little finger, null none. Empty if the studio worked the shape out itself. */
  fingers: readonly (number | null)[]
  /** Correct notes, but the fingering deserves a check on a real guitar. */
  unsure?: boolean
  /** Found by calculation, not from the hand-made library. */
  worked?: boolean
}

type Entry = [name: string, frets: string, fingers: string, unsure?: 'check']

const STANDARD: Entry[] = [
  ['C', 'x32010', '-32-1-'], ['D', 'xx0232', '---132'], ['E', '022100', '-231--'], ['F', 'xx3211', '--3211'],
  ['G', '320003', '21---3'], ['G', '320033', '21--34'], ['A', 'x02220', '--123-'], ['Am', 'x02210', '--231-'],
  ['Dm', 'xx0231', '---231'], ['Em', '022000', '-23---'], ['Bm/F#', 'xx4432', '--3421'],
  ['A7', 'x02020', '--2-3-'], ['B7', 'x21202', '-213-4'], ['C7', 'x32310', '-3241-'], ['D7', 'xx0212', '---213'],
  ['E7', '020100', '-2-1--'], ['G7', '320001', '32---1'],
  ['Am7', 'x02010', '--2-1-'], ['Bm7', 'x20202', '-1-2-3'], ['Dm7', 'xx0211', '---211'], ['Em7', '022030', '-12-3-'],
  ['Cmaj7', 'x32000', '-32---'], ['Fmaj7', 'xx3210', '--321-'], ['Gmaj7', '320002', '32---1'], ['Dmaj7', 'xx0222', '---111'],
  ['Amaj7', 'x02120', '--213-'],
  ['Asus2', 'x02200', '--12--'], ['Dsus2', 'xx0230', '---13-'], ['Asus4', 'x02230', '--124-'], ['Dsus4', 'xx0233', '---134'],
  ['Esus4', '022200', '-234--'], ['Cadd9', 'x32033', '-21-34'],
  ['A5', 'x022xx', '--12--'], ['E5', '022xxx', '-12---'], ['D5', 'xx023x', '---13-'],
  ['Bdim', 'x2343x', '-1243-'],
  ['C/G', '332010', '342-1-'], ['G/B', 'x20003', '-1---3', 'check'], ['D/F#', '2x0232', '1--243', 'check'], ['Am/G', '302210', '4-231-', 'check'],
]

const DOUBLE_DROP_D: Entry[] = [
  ['D', '000234', '---123', 'check'], ['D5', '000230', '---12-'], ['Dm', '000233', '---123', 'check'], ['D7', '000214', '---214', 'check'],
  ['G', '5x0005', '3----4', 'check'], ['G/B', 'x20000', '-1----'], ['Em', '222002', '123--4', 'check'], ['Em7', '222000', '123---'],
  ['A', 'x02222', '--1111'], ['A7', 'x02022', '--1-23'], ['Am', 'x02212', '--2314', 'check'],
  ['C', 'x32012', '-32-14', 'check'], ['Cadd9', 'x32010', '-32-1-'], ['F', 'xx3213', '--3214', 'check'], ['Bm7', 'x20200', '-1-2--'],
]

const DADGAD: Entry[] = [
  ['Dsus4', '000000', '------'], ['D5', '000200', '---1--'], ['D', '004200', '--31--'], ['Dm', '003200', '--21--'],
  ['D7', '004230', '--312-', 'check'], ['G', '5x0020', '4---1-', 'check'], ['G/D', 'xx0020', '----1-'],
  ['A5', 'x02202', '--12-3'], ['A', 'x02242', '--1141', 'check'], ['A7sus4', 'x02000', '--1---'],
  ['Em', '2x2022', '1-2-34', 'check'], ['Em7', '222020', '123-4-'], ['C', 'x32032', '-31-42', 'check'], ['Cadd9', 'x32030', '-21-3-'],
  ['Bm7', 'x20200', '-1-2--'], ['F', '3x3203', '2-31-4', 'check'],
]

const OPEN_D: Entry[] = [
  ['D', '000000', '------'], ['Dsus4', '000100', '---1--'], ['D7', '000030', '----1-'], ['Dmaj7', '000040', '----1-'], ['Dm', '003300', '--12--'],
  ['E', '222222', '111111'], ['G/D', 'xx0120', '---12-'], ['G', '555555', '111111'], ['A', '777777', '111111'], ['Asus4', 'x02300', '--12--'],
  ['Em7', '2x2120', '2-314-', 'check'], ['Bm7', 'x20000', '-1----'], ['C', 'x3213x', '-3214-', 'check'], ['Cadd9', 'x32130', '-3214-', 'check'],
  ['D/F#', '4x0000', '1-----', 'check'], ['F', '333333', '111111'], ['B', '999999', '111111'],
]

const OPEN_C: Entry[] = [
  ['C', '000000', '------'], ['Cadd9', '000020', '----1-'], ['Csus4', '000001', '-----1'], ['C7', '000300', '---1--'], ['Cmaj7', '000400', '---1--'],
  ['D', '222222', '111111'], ['E', '444444', '111111'], ['F', '555555', '111111'], ['G', '777777', '111111'], ['A', '999999', '111111'],
  ['Am', 'x20200', '-1-2--'], ['Am7', 'x20000', '-1----'], ['F/C', '0x0201', '---2-1', 'check'],
  ['G', 'x02423', '--1423', 'check'], ['G5', 'x02023', '--1-23'], ['Em', '444040', '123-4-', 'check'],
  ['Dm', 'xx2221', '--2341', 'check'], ['Dm7', '2x0201', '2--3-1', 'check'],
]

const digits = (s: string) => [...s].map((c) => (/\d/.test(c) ? Number(c) : null))
const build = (entries: Entry[]): Shape[] =>
  entries.map(([name, frets, fingers, unsure]) => ({ chord: name, frets: digits(frets), fingers: digits(fingers), ...(unsure ? { unsure: true } : {}) }))

/** The two movable shapes, with the index finger laid across the neck. They cover every root in standard tuning. */
const E_FORMS = { '': [[0, 2, 2, 1, 0, 0], '134211'], m: [[0, 2, 2, 0, 0, 0], '134111'], '7': [[0, 2, 0, 1, 0, 0], '131211'], m7: [[0, 2, 0, 0, 0, 0], '131111'] } as const
const A_FORMS = { '': [[null, 0, 2, 2, 2, 0], '-12341'], m: [[null, 0, 2, 2, 1, 0], '-13421'], '7': [[null, 0, 2, 0, 2, 0], '-13141'], m7: [[null, 0, 2, 0, 1, 0], '-13121'] } as const

function barreShapes(): Shape[] {
  const out: Shape[] = []
  for (const quality of ['', 'm', '7', 'm7'] as const) {
    const roots = isMinorish(quality) ? ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] : ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
    for (const root of roots) {
      const onE = mod12(pitchClass(root) - pitchClass('E'))
      const onA = mod12(pitchClass(root) - pitchClass('A'))
      const [fret, [form, fingers]] = onE > 0 && (onA === 0 || onE <= onA) ? [onE, E_FORMS[quality]] as const : [onA, A_FORMS[quality]] as const
      if (fret > 0) out.push({ chord: root + quality, frets: form.map((f) => (f === null ? null : f + fret)), fingers: digits(fingers) })
    }
  }
  return out
}

export const LIBRARY: Record<string, readonly Shape[]> = {
  standard: [...build(STANDARD), ...barreShapes()],
  'double-drop-d': build(DOUBLE_DROP_D),
  dadgad: build(DADGAD),
  'open-d': build(OPEN_D),
  'open-c': build(OPEN_C),
}

/** The sounding notes of a shape, low string first, as MIDI numbers. */
export const shapeNotes = (frets: Shape['frets'], tuning: Tuning, capo = 0): (number | null)[] =>
  frets.map((f, i) => (f === null ? null : midiOf(tuning.notes[i]!) + f + capo))
export const shapeNoteNames = (shape: Shape, tuning: Tuning, capo = 0) =>
  shapeNotes(shape.frets, tuning, capo).map((n) => (n === null ? null : noteName(n, shape.chord.includes('b'))))

/** A finger pressing two or more strings at one fret. */
export function barreOf({ frets, fingers }: Shape): { fret: number; from: number; to: number } | null {
  const strings = fingers.flatMap((f, i) => (f === 1 ? [i] : []))
  const fret = frets[strings[0] ?? 0]
  if (strings.length < 2 || typeof fret !== 'number') return null
  return { fret, from: strings[0]!, to: strings.at(-1)! }
}

/** Does this shape make this chord? It needs the right notes, the ones that matter, and the right lowest note. */
export function shapeFits(shape: Pick<Shape, 'frets'>, c: Chord, tuning: Tuning): boolean {
  const played = shapeNotes(shape.frets, tuning).filter((n) => n !== null)
  if (played.length < 2) return false
  const pitches = new Set(played.map(mod12))
  const bass = pitchClass(c.bass ?? c.root)
  const allowed = new Set([...chordPitches(c), bass])
  return [...pitches].every((p) => allowed.has(p)) && essentialPitches(c).every((p) => pitches.has(p)) && mod12(Math.min(...played)) === bass
}

const same = (a: Chord, b: Chord) =>
  a.quality === b.quality && pitchClass(a.root) === pitchClass(b.root) && (a.bass === b.bass || (!!a.bass && !!b.bass && pitchClass(a.bass) === pitchClass(b.bass)))

/** Library shapes for a chord. Never one from another tuning. */
export function libraryShapes(name: string, tuning: Tuning): Shape[] {
  const wanted = parseChord(name)
  return wanted ? (LIBRARY[tuning.id] ?? []).filter((s) => same(chord(s.chord), wanted)) : []
}

/** Library shapes, or if there are none, ones worked out for this tuning. */
export function shapesFor(name: string, tuning: Tuning): Shape[] {
  const known = libraryShapes(name, tuning)
  return known.length ? known : findShapes(name, tuning)
}

const cache = new Map<string, Shape[]>()

/** Works out playable shapes for any tuning by trying the frets near each other. */
export function findShapes(name: string, tuning: Tuning, limit = 3): Shape[] {
  const c = parseChord(name)
  if (!c) return []
  const key = `${chordName(c)}|${tuning.notes.join()}`
  const known = cache.get(key)
  if (known) return known.slice(0, limit)
  const allowed = new Set([...chordPitches(c), pitchClass(c.bass ?? c.root)])
  const open = tuning.notes.map(midiOf)
  const found = new Map<string, { frets: (number | null)[]; cost: number }>()
  for (let base = 1; base <= 9; base++) {
    const options = open.map((o, i) => [
      ...(i < 3 ? [null] : []),
      ...[0, base, base + 1, base + 2, base + 3].filter((f) => allowed.has(mod12(o + f))),
    ])
    if (options.some((o) => o.length === 0)) continue
    const walk = (frets: (number | null)[]) => {
      if (frets.length < open.length) {
        for (const f of options[frets.length]!) {
          // Once a string is played, the ones after it are too, so there's nothing to skip mid-strum.
          if (f === null && frets.some((x) => x !== null)) continue
          walk([...frets, f])
        }
        return
      }
      const pressed = frets.filter((f): f is number => !!f)
      const low = Math.min(...pressed)
      const barred = pressed.filter((f) => f === low).length > 1 && !frets.slice(frets.indexOf(low)).includes(0)
      const fingers = barred ? 1 + pressed.filter((f) => f !== low).length : pressed.length
      if (fingers > 4 || !shapeFits({ frets }, c, tuning)) return
      const cost = fingers + (barred ? 2.5 : 0) + (pressed.length ? low * 0.6 + (Math.max(...pressed) - low) * 0.7 : 0) + frets.filter((f) => f === null).length * 0.8
      found.set(frets.join(), { frets, cost })
    }
    walk([])
  }
  const shapes = [...found.values()].sort((a, b) => a.cost - b.cost).slice(0, 8)
    .map(({ frets }): Shape => ({ chord: chordName(c), frets, fingers: [], worked: true }))
  cache.set(key, shapes)
  return shapes.slice(0, limit)
}
