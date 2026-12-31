import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { DEMOS } from '../src/audio/demos'
import { GLOSSARY, type TermId } from '../src/content/glossary'
import { LESSONS } from '../src/content/lessons'
import { TOPICS } from '../src/content/theory'
import { keyChords } from '../src/music/chords'
import { midiOf, mod12, pitchClass, scaleNotes, scaleSteps } from '../src/music/notes'
import { shapesFor } from '../src/music/shapes'
import { CIRCLE, circleNeighbors, INTERVALS, PATTERNS, patternChords, relativeMinor, stepsBetween } from '../src/music/theory'
import { findTuning } from '../src/music/tunings'

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]))
const screens = ['src/features', 'src/components'].flatMap(files).filter((f) => !/features\/(learning|theory)/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n')
  + Object.values(GLOSSARY).map((g) => g.name).join('\n')
const routes = readFileSync('src/app/App.tsx', 'utf8')

const pages = [
  ...LESSONS.map((l) => ({ id: `lesson ${l.id}`, text: [l.missing ?? '', l.what, l.why, l.when, l.demo?.listen ?? '', ...l.how, l.example].join(' '), questions: l.questions, tools: l.tools })),
  ...TOPICS.map((t) => ({ id: `theory ${t.id}`, text: [...t.say, t.try, t.guitar].join(' '), questions: t.questions, tools: t.tools })),
]
const words = (text: string) => text.replace(/\{([^}|]+)(?:\|([^}]+))?\}/g, (_, id: TermId, shown?: string) => shown ?? GLOSSARY[id].name)

/** Technical words, and the glossary entry that must be there the first time each is used on a page. */
const JARGON: [RegExp, TermId][] = [
  [/\bcompress(ion|or)\b/i, 'compression'], [/\breverb\b/i, 'reverb'], [/\bEQ\b/, 'eq'], [/\bmastering\b/i, 'mastering'], [/\bWAV\b/, 'wav'],
  [/\bBPM\b/, 'bpm'], [/\bDAW\b/, 'daw'], [/\bMIDI\b/, 'midi'], [/\bXLR\b/, 'xlr'], [/\bphantom\b/i, 'phantom'], [/\bgain\b/i, 'gain'], [/\bstereo\b/i, 'stereo'],
  [/\bmono\b/i, 'mono'], [/\bdistributors?\b/i, 'distributor'], [/\bcapos?\b/i, 'capo'], [/\boctaves?\b/i, 'octave'], [/\bintervals?\b/i, 'interval'],
  [/\blatency\b/i, 'latency'], [/\bclipping\b/i, 'clipping'], [/\bdynamics\b/i, 'dynamics'], [/\bdecibels?\b/i, 'decibel'], [/\bhalf steps?\b/i, 'halfStep'],
  [/\bwhole steps?\b/i, 'wholeStep'], [/\brelative minor\b/i, 'relative'], [/\bnumerals?\b/i, 'numeral'], [/\bbars\b/i, 'bar'], [/\bmetronome\b/i, 'metronome'],
]

describe.each(pages)('$id', ({ text, questions, tools }) => {
  test('uses only words the glossary explains', () => {
    for (const [, id] of text.matchAll(/\{([^}|]+)/g)) expect(GLOSSARY, id).toHaveProperty(id!)
  })
  test('explains each technical word no later than its first use', () => {
    for (const [word, id] of JARGON) {
      const used = word.exec(words(text))
      if (!used) continue
      const marked = text.search(new RegExp(`\\{${id}[|}]`))
      expect(marked, `${id} is never explained`).toBeGreaterThanOrEqual(0)
      const plain = word.exec(text.replace(/\{[^}]+\}/g, (m) => ' '.repeat(m.length)))
      if (plain) expect(marked, `${id} is used before it's explained`).toBeLessThan(plain.index)
    }
  })
  test('keeps sentences short', () => {
    for (const s of words(text).split(/(?<=[.?!:])\s+/)) expect(s.split(/\s+/).length, s).toBeLessThanOrEqual(30)
  })
  test('has fair questions', () => {
    expect(questions.length).toBeGreaterThan(0)
    for (const q of questions) {
      expect(q.choices.length).toBeGreaterThan(1)
      expect(q.choices[q.answer]).toBeTruthy()
      expect(new Set(q.choices).size).toBe(q.choices.length)
    }
  })
  test('links to real pages', () => {
    for (const { to } of tools) {
      const [, room, id] = to.split('/')
      if (room === 'learning' && id) expect(LESSONS.some((l) => l.id === id)).toBe(true)
      else if (room === 'theory' && id) expect(TOPICS.some((t) => t.id === id)).toBe(true)
      else expect(routes.includes(`path="${room}${id ? `/${id}` : ''}"`) || routes.includes(`path="${room}"`) && routes.includes(`path="${id}"`), to).toBe(true)
    }
  })
})

test('every control a lesson names exists on a screen', () => {
  for (const l of LESSONS) {
    for (const step of l.how) {
      for (const [, name] of step.matchAll(/“([^”]+)”/g)) {
        const plain = screens.replace(/\{[^}]*\}/g, '')
        expect(screens.includes(name!) || plain.includes(name!), `${l.id}: “${name}”`).toBe(true)
      }
    }
  }
})

test('covers every topic in the spec, with later lessons after the first ones', () => {
  expect([...new Set(LESSONS.map((l) => l.group))].sort()).toEqual([
    'Compression', 'EQ', 'Exporting finished music', 'Getting started with recording', 'Mastering', 'Mixing basics', 'Multitrack recording', 'Panning',
    'Recording acoustic guitar', 'Recording harmonica', 'Recording vocals', 'Reverb', 'Understanding audio interfaces', 'Understanding microphones',
  ])
  expect(TOPICS).toHaveLength(12)
  for (const list of [LESSONS, TOPICS]) {
    expect(new Set(list.map((l) => l.id)).size).toBe(list.length)
    const first = list.findIndex((l) => l.later)
    expect(list.slice(first).every((l) => l.later)).toBe(true)
  }
  for (const id of ['eq', 'compression', 'reverb', 'mastering']) {
    const lesson = LESSONS.find((l) => l.id === id)!
    expect(lesson.missing).toMatch(/has no/)
    expect(lesson.demo).toBeTruthy()
  }
  for (const l of LESSONS) if (l.demo) expect(l.demo.names).toHaveLength(DEMOS[l.demo.id].length)
})

describe('the facts the theory pages state', () => {
  const standard = findTuning('standard')!
  test('steps, neighbors and relatives', () => {
    expect(stepsBetween(scaleSteps('major'))).toEqual([2, 2, 1, 2, 2, 2, 1])
    expect(stepsBetween(scaleSteps('minor'))).toEqual([2, 1, 2, 2, 1, 2, 2])
    for (const [i, key] of CIRCLE.entries()) {
      const next = CIRCLE[(i + 1) % 12]!
      expect(mod12(pitchClass(next) - pitchClass(key))).toBe(7)
      const mine = new Set(scaleNotes(key, 'major').map(pitchClass))
      expect(scaleNotes(next, 'major').filter((n) => mine.has(pitchClass(n)))).toHaveLength(6)
      const { left, right } = circleNeighbors(key)
      expect([left, right].map(pitchClass)).toEqual([keyChords(key)[3]!, keyChords(key)[4]!].map((c) => pitchClass(c.chord)))
      const minor = scaleNotes(relativeMinor(key).slice(0, -1), 'minor').map(pitchClass)
      expect([...mine].sort()).toEqual(minor.sort())
    }
    expect(relativeMinor('C')).toBe('Am')
    expect(relativeMinor('G')).toBe('Em')
    expect(circleNeighbors('D')).toEqual({ left: 'G', right: 'A' })
  })
  test('the scale on the A string, the gaps between strings, and the two low and high E strings', () => {
    expect([0, 2, 4, 5, 7, 9, 11].map((f) => mod12(midiOf('A2') + f))).toEqual(scaleNotes('A', 'major').map(pitchClass))
    const open = standard.notes.map(midiOf)
    expect(open.slice(1).map((n, i) => n - open[i]!)).toEqual([5, 5, 5, 4, 5])
    expect(open[5]! - open[0]!).toBe(24)
    expect(INTERVALS).toHaveLength(13)
  })
  test('every pattern and guitar example has a shape to show', () => {
    expect(patternChords('G', PATTERNS.find((p) => p.id === 'four')!.steps)).toEqual(['G', 'D', 'Em', 'C'])
    for (const home of ['G', 'C', 'D', 'A', 'E']) for (const p of PATTERNS) for (const c of patternChords(home, p.steps)) expect(shapesFor(c, standard).length, c).toBeGreaterThan(0)
    for (const key of CIRCLE) expect(shapesFor(key, standard).length, key).toBeGreaterThan(0)
    for (const t of TOPICS) for (const c of t.chords ?? []) expect(shapesFor(c, standard).length).toBeGreaterThan(0)
  })
})
