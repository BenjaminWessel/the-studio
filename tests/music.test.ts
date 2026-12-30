import { expect, test } from 'vitest'
import { shapeKey } from '../src/music/keys'
import { findTuning, stringNames } from '../src/music/tunings'

test.each([['A', 2, 'G'], ['C', 0, 'C'], ['Bb', 3, 'G'], ['C', 5, 'G'], ['F#m', 2, 'Em'], ['E', 12, 'E'], ['Eb', 1, 'D']])(
  'sounding in %s with capo %i uses %s shapes', (sounding, capo, shape) => {
    expect(shapeKey(sounding, capo)).toBe(shape)
  })

test.each([
  ['standard', 'E A D G B E'], ['double-drop-d', 'D A D G B D'], ['dadgad', 'D A D G A D'],
  ['open-d', 'D A D F# A D'], ['open-c', 'C G C G C E'],
])('%s tuning', (id, names) => expect(stringNames(findTuning(id)!)).toBe(names))
