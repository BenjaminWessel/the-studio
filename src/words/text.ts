/** "Don’t", "walkin’" and "'cause" are single words. Hyphens split words. */
const WORD = /['’]?[\p{L}\p{N}]+(?:['’][\p{L}]+)*['’]?/gu

export interface WordAt {
  text: string
  start: number
  end: number
}

export const wordsIn = (text: string): WordAt[] =>
  [...text.matchAll(WORD)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }))

/** One spelling for matching: lower case, straight apostrophes. */
export const plain = (word: string) => word.toLowerCase().replaceAll('’', "'")

/** The word touching a cursor position, or the first word inside a selection. */
export function wordAt(text: string, from: number, to: number): string | null {
  const touching = wordsIn(text).find((w) => (from === to ? w.start <= from && w.end >= from : w.end > from && w.start < to))
  return touching?.text.replace(/^['’](?=.*['’]$)|(?<=^['’].*)['’]$/g, '') ?? null
}

const SMALL = new Set(
  `a an the and but or so if as of at by for from in into on onto off out to up with is am are was were be been being
  i i'm i'll i've i'd me my mine you you're you'll you've your yours he he's him his she she's her hers it it's its
  we we're us our they they're them their this that that's these those there here not no do does did don't
  have has had just all then than when what who how oh ooh yeah can could would will`.split(/\s+/),
)

/** Words used more than once, leaving out small ones like "the" and "my". */
export function repeatedWords(text: string): Map<string, number> {
  const counts = new Map<string, number>()
  for (const w of wordsIn(text)) {
    const key = plain(w.text).replace(/^'|'$/g, '')
    if (!SMALL.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return new Map([...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]))
}

export const isRepeated = (word: string, repeated: Map<string, number>) =>
  repeated.has(plain(word).replace(/^'|'$/g, ''))

/** For each side, which lines have no match on the other side. */
export function changedLines(left: string, right: string): [boolean[], boolean[]] {
  const a = left.split('\n')
  const b = right.split('\n')
  const common = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i]![j] = a[i] === b[j] ? common[i + 1]![j + 1]! + 1 : Math.max(common[i + 1]![j]!, common[i]![j + 1]!)
    }
  }
  const changedA = a.map(() => true)
  const changedB = b.map(() => true)
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) changedA[i++] = changedB[j++] = false
    else if (common[i + 1]![j]! >= common[i]![j + 1]!) i++
    else j++
  }
  return [changedA, changedB]
}
