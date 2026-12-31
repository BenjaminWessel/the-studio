import { plain, wordsIn } from './text'

/** One way of saying a word, as a list of sounds such as ["R", "OW1", "D"]. Vowels carry a stress digit. */
type Sounds = string[]

export interface RhymeGroup {
  syllables: number
  words: string[]
}

export interface RhymeResult {
  word: string
  found: boolean
  perfect: RhymeGroup[]
  near: RhymeGroup[]
}

export interface SyllableCount {
  count: number
  /** True when any word had to be estimated from its spelling. */
  estimated: boolean
}

const isVowel = (sound: string) => /\d$/.test(sound)

/** Consonants that are easy to mistake for each other when sung. */
const FAMILY: Record<string, string> = Object.fromEntries(
  ['P B T D K G', 'M N NG', 'F V TH DH S Z SH ZH CH JH', 'L', 'R', 'W', 'Y', 'HH'].flatMap((family, i) =>
    family.split(' ').map((s) => [s, `#${i}`]),
  ),
)

/** Everything from the last stressed vowel on. That part has to match for a rhyme. */
function tail(sounds: Sounds): Sounds {
  let at = sounds.findLastIndex((s) => s.endsWith('1'))
  if (at < 0) at = sounds.findLastIndex((s) => s.endsWith('2'))
  if (at < 0) at = sounds.findLastIndex(isVowel)
  // Unstressed "uh" and "ih" sound alike, as in "wanted" and "haunted".
  return sounds.slice(at).map((s) => (s === 'IH0' ? 'AH0' : s).replace(/\d/, ''))
}

const perfectKey = (t: Sounds) => t.join(' ')
const familyKey = (t: Sounds) => t.map((s) => FAMILY[s] ?? s).join(' ')
/** "Road" and "roads" are near rhymes: the same but for a final S, Z, T or D. */
const looseKey = (t: Sounds) => (t.length > 2 && /^[SZTD]$/.test(t.at(-1)!) ? t.slice(0, -1) : t).join(' ')

/** A guess from spelling, for words the dictionary doesn't have. */
export function estimateSyllables(word: string): number {
  const w = plain(word).replace(/[^a-z]/g, '')
  if (!w) return 1
  // Silent endings: "lines", "walked" and "rope", but not "horses", "wanted", "saddle" or "saddled".
  const trimmed = w
    .replace(/([^aeiouy])es$/, (all, c: string) => (/[sxzcg]/.test(c) ? all : c))
    .replace(/([^aeiouytd])ed$/, (all, c: string, at: number) => (c === 'l' && /[^aeiouyl]/.test(w[at - 1] ?? 'a') ? all : c))
    .replace(/([^aeiouyl]|[aeiouy]l)e$/, '$1')
  return Math.max(1, trimmed.match(/[aeiouy]+/g)?.length ?? 1)
}

export class Pronunciations {
  private said = new Map<string, string>()
  private common: string[] = []
  private index: { perfect: Map<string, string[]>; family: Map<string, string[]>; loose: Map<string, string[]> } | null = null

  constructor(file: string) {
    let suggest = true
    for (const line of file.split('\n')) {
      if (line === '#') suggest = false
      const gap = line.indexOf(' ')
      if (gap < 0) continue
      const hidden = line[0] === '!'
      const word = line.slice(hidden ? 1 : 0, gap)
      this.said.set(word, line.slice(gap + 1))
      if (suggest && !hidden) this.common.push(word)
    }
  }

  private lookUp(word: string): Sounds[] | null {
    const w = plain(word)
    const bare = w.replace(/^'+|'+$/g, '')
    const entry = this.said.get(w) ?? this.said.get(bare)
    if (entry) return entry.split('|').map((s) => s.split(' '))
    // walkin' is walking with a different last sound.
    if (/in'$/.test(w)) {
      const full = this.said.get(`${bare}g`)
      if (full) return full.split('|').map((s) => s.replace(/NG$/, 'N').split(' '))
    }
    if (bare.endsWith("'s")) {
      const owner = this.lookUp(bare.slice(0, -2))
      return owner?.map((s) => [...s, ...(/^(S|Z|SH|ZH|CH|JH)$/.test(s.at(-1)!) ? ['AH0', 'Z'] : ['Z'])]) ?? null
    }
    return null
  }

  syllables(word: string): SyllableCount {
    const sounds = this.lookUp(word)?.[0]
    return sounds
      ? { count: sounds.filter(isVowel).length, estimated: false }
      : { count: estimateSyllables(word), estimated: true }
  }

  lineSyllables(line: string): SyllableCount {
    return wordsIn(line).map((w) => this.syllables(w.text)).reduce(
      (sum, w) => ({ count: sum.count + w.count, estimated: sum.estimated || w.estimated }),
      { count: 0, estimated: false },
    )
  }

  private indexed() {
    if (this.index) return this.index
    const index = { perfect: new Map<string, string[]>(), family: new Map<string, string[]>(), loose: new Map<string, string[]>() }
    const add = (map: Map<string, string[]>, key: string, word: string) => {
      const list = map.get(key)
      if (!list) map.set(key, [word])
      else if (list.at(-1) !== word) list.push(word)
    }
    for (const word of this.common) {
      for (const sounds of this.lookUp(word)!) {
        const t = tail(sounds)
        add(index.perfect, perfectKey(t), word)
        add(index.family, familyKey(t), word)
        add(index.loose, looseKey(t), word)
      }
    }
    return (this.index = index)
  }

  /** Words that rhyme, most used first within each syllable count. */
  rhymes(input: string): RhymeResult {
    const word = plain(input).trim()
    const ways = this.lookUp(word)
    if (!ways) return { word, found: false, perfect: [], near: [] }
    const { perfect, family, loose } = this.indexed()
    const own = new Set(ways.map((w) => w.join(' ')))
    const seen = new Set([word])
    const take = (candidates: string[]) => candidates.filter((w) => !seen.has(w) && seen.add(w))

    const tails = ways.map(tail)
    // For walkin', offer talkin' as well as the few -in' words the dictionary lists.
    const dropped = /in'$/.test(word)
      ? this.rhymes(`${word.slice(0, -1)}g`).perfect.flatMap((g) => g.words).filter((w) => w.endsWith('ing')).map((w) => `${w.slice(0, -1)}'`)
      : []
    const exact = take([...dropped, ...tails.flatMap((t) => perfect.get(perfectKey(t)) ?? [])])
      // "Blue" and "blew" are the same sound, not a rhyme.
      .filter((w) => !this.lookUp(w)!.some((s) => own.has(s.join(' '))))
    const near = take(tails.flatMap((t) => [...(loose.get(looseKey(t)) ?? []), ...(family.get(familyKey(t)) ?? [])]))
    return { word, found: true, perfect: this.group(exact), near: this.group(near) }
  }

  private group(words: string[]): RhymeGroup[] {
    const groups = new Map<number, string[]>()
    for (const w of words) {
      const n = this.syllables(w).count
      groups.set(n, [...(groups.get(n) ?? []), w])
    }
    return [...groups].sort((a, b) => a[0] - b[0]).map(([syllables, list]) => ({ syllables, words: list }))
  }
}

let loading: Promise<Pronunciations> | null = null

/** Fetched the first time it is needed, then kept. A failed load can be tried again. */
export function loadPronunciations(): Promise<Pronunciations> {
  loading ??= fetch(`${import.meta.env.BASE_URL}pronunciations.txt`)
    .then((r) => {
      if (!r.ok) throw new Error(`Dictionary: ${r.status}`)
      return r.text()
    })
    .then((text) => new Pronunciations(text))
    .catch((error: unknown) => {
      loading = null
      throw error
    })
  return loading
}
