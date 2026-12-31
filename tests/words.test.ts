import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { estimateSyllables, Pronunciations } from '../src/words/dictionary'
import { fileName, lyricsAsText } from '../src/words/export'
import { changedLines, repeatedWords, wordAt, wordsIn } from '../src/words/text'

const dictionary = new Pronunciations(readFileSync('public/pronunciations.txt', 'utf8'))
const flat = (word: string, kind: 'perfect' | 'near') => dictionary.rhymes(word)[kind].flatMap((g) => g.words)

describe('syllables', () => {
  test.each([
    ['road', 1], ['guitar', 2], ['harmonica', 4], ['Tennessee', 3], ["don’t", 1], ["walkin’", 2], ["'cause", 1], ['heartache', 2],
    ["whiskey's", 2], ["church's", 2], ['through', 1], ['memory', 3], ['I', 1],
  ])('%s has %i', (word, count) => expect(dictionary.syllables(word)).toEqual({ count, estimated: false }))

  test.each([['zorblewood', 3], ['smeltering', 3], ['brindled', 2], ['flurmed', 1], ['glorped', 1], ['snizzle', 2], ['quarbed', 1]])(
    'guesses about %s and says it is a guess', (word, count) => {
      expect(estimateSyllables(word)).toBe(count)
      expect(dictionary.syllables(word).estimated).toBe(true)
    })

  test('a line adds up its words, hyphens and all', () => {
    expect(dictionary.lineSyllables("I'm walkin’ down that old dirt road")).toEqual({ count: 8, estimated: false })
    expect(dictionary.lineSyllables('six-string, whiskey — and rain!')).toEqual({ count: 6, estimated: false })
    expect(dictionary.lineSyllables('a zorblewood road')).toEqual({ count: 5, estimated: true })
    expect(dictionary.lineSyllables('')).toEqual({ count: 0, estimated: false })
  })
})

describe('rhymes', () => {
  test.each([['road', 'showed'], ['guitar', 'far'], ['home', 'roam'], ['whiskey', 'risky'], ['rain', 'train'], ['walkin’', "talkin'"], ['wanted', 'haunted']])(
    '%s rhymes with %s', (a, b) => expect(flat(a, 'perfect')).toContain(b))
  test.each([['home', 'alone'], ['road', 'roads'], ['rain', 'name'], ['town', 'sound']])(
    '%s nearly rhymes with %s', (a, b) => {
      expect(flat(a, 'near')).toContain(b)
      expect(flat(a, 'perfect')).not.toContain(b)
    })
  test('leaves out the word itself and words that sound the same', () => {
    expect(flat('blue', 'perfect')).toContain('true')
    expect([...flat('blue', 'perfect'), ...flat('blue', 'near')]).not.toEqual(expect.arrayContaining(['blue']))
    expect(flat('blue', 'perfect')).not.toContain('blew')
    expect(flat('home', 'perfect')).not.toContain('road')
  })
  test('groups by syllable count, in order', () => {
    const groups = dictionary.rhymes('road').perfect
    expect(groups.map((g) => g.syllables)).toEqual([...groups.map((g) => g.syllables)].sort())
    for (const g of groups) for (const w of g.words) expect(dictionary.syllables(w).count).toBe(g.syllables)
  })
  test('says when a word is not in the dictionary', () => {
    expect(dictionary.rhymes('zorblewood')).toEqual({ word: 'zorblewood', found: false, perfect: [], near: [] })
    expect(dictionary.rhymes('orange')).toMatchObject({ found: true, perfect: [] })
    expect(dictionary.rhymes('')).toMatchObject({ found: false })
  })
})

describe('text', () => {
  test('finds words and the one at the cursor', () => {
    expect(wordsIn("Don’t stop, walkin' on").map((w) => w.text)).toEqual(['Don’t', 'stop', "walkin'", 'on'])
    expect(wordAt('down the road', 10, 10)).toBe('road')
    expect(wordAt('down the road', 0, 4)).toBe('down')
    expect(wordAt('a  b', 2, 2)).toBeNull()
    expect(wordAt("walkin' on", 3, 3)).toBe("walkin'")
  })
  test('counts repeated words, ignoring case and small words', () => {
    expect([...repeatedWords('The road is the Road\nthe river, the road')]).toEqual([['road', 3]])
  })
  test('marks only the lines that differ', () => {
    expect(changedLines('a\nb\nc', 'a\nx\nc\nd')).toEqual([[false, true, false], [false, true, false, true]])
    expect(changedLines('', '')).toEqual([[false], [false]])
  })
  test('exports readable text and safe file names', () => {
    const s = [{ name: 'Verse 1', lyrics: 'one\ntwo\n' }, { name: 'Intro', lyrics: ' ' }, { name: 'Chorus', lyrics: 'three' }]
    expect(lyricsAsText('Song', s, true)).toBe('Song\n\n[Verse 1]\none\ntwo\n\n[Chorus]\nthree\n')
    expect(lyricsAsText('Song', s, false)).toBe('Song\n\none\ntwo\n\nthree\n')
    expect(fileName('What? Who: me/you.')).toBe('What Who meyou')
    expect(fileName('???')).toBe('Untitled song')
  })
})
