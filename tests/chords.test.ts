import { describe, expect, test } from 'vitest'
import { chord, chordName, chordNotes, keyChords, parseChord, QUALITY_IDS, sounding } from '../src/music/chords'
import { hzOf, midiOf, noteName, scaleNotes } from '../src/music/notes'
import { barreOf, findShapes, LIBRARY, shapeFits, shapeNoteNames, shapesFor } from '../src/music/shapes'
import { findTuning, TUNINGS } from '../src/music/tunings'

const standard = findTuning('standard')!

test('notes, octaves and frequencies', () => {
  expect([midiOf('C4'), midiOf('E2'), midiOf('F#3'), midiOf('Bb3')]).toEqual([60, 40, 54, 58])
  expect(noteName(61)).toBe('C#4')
  expect(noteName(61, true)).toBe('Db4')
  expect(hzOf(midiOf('A4'))).toBe(440)
  expect(hzOf(midiOf('E2'))).toBeCloseTo(82.41, 2)
})

test('scales use each letter once', () => {
  expect(scaleNotes('C', 'major')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B'])
  expect(scaleNotes('G', 'major')).toEqual(['G', 'A', 'B', 'C', 'D', 'E', 'F#'])
  expect(scaleNotes('F', 'major')).toEqual(['F', 'G', 'A', 'Bb', 'C', 'D', 'E'])
  expect(scaleNotes('E', 'minor')).toEqual(['E', 'F#', 'G', 'A', 'B', 'C', 'D'])
  expect(scaleNotes('F#', 'major')).toEqual(['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#'])
})

describe('chords', () => {
  test('are spelled the way musicians write them', () => {
    expect(chordNotes(chord('D'))).toEqual(['D', 'F#', 'A'])
    expect(chordNotes(chord('Bbm'))).toEqual(['Bb', 'Db', 'F'])
    expect(chordNotes(chord('G7'))).toEqual(['G', 'B', 'D', 'F'])
    expect(chordNotes(chord('Cmaj7'))).toEqual(['C', 'E', 'G', 'B'])
    expect(chordNotes(chord('Bdim'))).toEqual(['B', 'D', 'F'])
  })
  test('typing is forgiving, and nonsense is refused', () => {
    const read = (s: string) => { const c = parseChord(s); return c && chordName(c) }
    expect(['am7', 'F♯m', 'Gsus', ' D/f# ', 'Cmaj', 'EMIN', 'H', 'G13', ''].map(read)).toEqual(['Am7', 'F#m', 'Gsus4', 'D/F#', 'C', null, null, null, null])
  })
  test('a capo raises what you hear', () => {
    expect(sounding('G', 2)).toBe('A')
    expect(sounding('Am7', 3)).toBe('Cm7')
    expect(sounding('D/F#', 2)).toBe('E/G#')
    expect(sounding('C', 0)).toBe('C')
  })
  test('the chords of a key', () => {
    expect(keyChords('G').map((k) => k.chord)).toEqual(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim'])
    expect(keyChords('Am').map((k) => k.chord)).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G'])
  })
})

describe('chord shapes', () => {
  const all = TUNINGS.flatMap((t) => LIBRARY[t.id]!.map((s) => ({ t, s, title: `${t.name} ${s.chord} ${s.frets.map((f) => f ?? 'x').join(' ')}` })))

  test.each(all)('$title has only its own notes, the ones that matter, and the right bass', ({ t, s }) => {
    expect(shapeFits(s, chord(s.chord), t), shapeNoteNames(s, t).join(' ')).toBe(true)
  })

  test.each(all)('$title can be held', ({ s }) => {
    expect(s.frets).toHaveLength(6)
    expect(s.fingers).toHaveLength(6)
    const pressed = s.frets.flatMap((f, i) => (f ? [{ fret: f, finger: s.fingers[i], string: i }] : []))
    s.frets.forEach((f, i) => expect(!!f, `string ${i}`).toBe(s.fingers[i] !== null))
    if (pressed.length) expect(Math.max(...pressed.map((p) => p.fret)) - Math.min(...pressed.map((p) => p.fret))).toBeLessThanOrEqual(3)
    for (const a of pressed) {
      for (const b of pressed) {
        // One finger can't be at two frets, and a higher finger never sits behind a lower one.
        if (a.finger === b.finger) expect(a.fret).toBe(b.fret)
        if (a.finger! < b.finger! && !s.unsure) expect(a.fret).toBeLessThanOrEqual(b.fret)
      }
    }
    const barre = barreOf(s)
    // Nothing under a barre can ring open.
    if (barre) for (let i = barre.from; i <= barre.to; i++) expect(s.frets[i] === null || s.frets[i]! >= barre.fret).toBe(true)
  })

  test('a shape for one tuning is wrong in another', () => {
    const g = LIBRARY.standard!.find((s) => s.chord === 'G')!
    expect(shapeFits(g, chord('G'), findTuning('dadgad')!)).toBe(false)
  })

  test('every root has a major, minor and seventh shape in standard tuning', () => {
    for (const root of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
      for (const q of ['', 'm', '7', 'm7']) expect(LIBRARY.standard!.some((s) => shapeFits(s, chord(root + q), standard))).toBe(true)
    }
  })

  test('worked-out shapes are always right, in every tuning including an odd custom one', () => {
    const odd = { id: 'x', name: 'Odd', notes: ['C2', 'G2', 'D3', 'G3', 'B3', 'E4'] }
    for (const t of [...TUNINGS, odd]) {
      for (const root of ['C', 'Eb', 'F#', 'A']) {
        for (const q of QUALITY_IDS) for (const s of findShapes(root + q, t)) expect(shapeFits(s, chord(root + q), t)).toBe(true)
        expect(shapesFor(root, t).length, `${root} in ${t.name}`).toBeGreaterThan(0)
        expect(shapesFor(`${root}m`, t).length, `${root}m in ${t.name}`).toBeGreaterThan(0)
      }
    }
  })
})
