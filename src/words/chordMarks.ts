/** A chord name sitting above the lyrics. `at` counts characters from the start of the section. */
export interface ChordMark {
  id: string
  chord: string
  at: number
}

export const byPlace = (a: ChordMark, b: ChordMark) => a.at - b.at

/**
 * Keeps chords with their words when the lyrics change. It finds the stretch that changed,
 * moves everything after it, and never drops a chord: if its word was deleted, the chord
 * waits where the word used to be.
 */
export function moveMarks(marks: readonly ChordMark[], before: string, after: string): ChordMark[] {
  if (before === after || marks.length === 0) return [...marks]
  let start = 0
  const shorter = Math.min(before.length, after.length)
  while (start < shorter && before[start] === after[start]) start++
  let end = 0
  while (end < shorter - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++
  const removedTo = before.length - end
  const addedTo = after.length - end
  return marks.map((m) => {
    const lineEnd = m.at >= before.length || before[m.at] === '\n'
    let at = m.at
    if (at > start || (at === start && !lineEnd)) {
      if (at >= removedTo) at += addedTo - removedTo
      else at = Math.min(at, addedTo)
    }
    return { ...m, at: Math.max(0, Math.min(at, after.length)) }
  })
}

export interface MarkedLine {
  text: string
  /** Pieces of the line, each starting where a chord sits. The first may have none. */
  parts: { marks: ChordMark[]; text: string }[]
}

/** Splits lyrics into lines, and lines into pieces that each begin under their chord. */
export function markedLines(lyrics: string, marks: readonly ChordMark[]): MarkedLine[] {
  const sorted = [...marks].sort(byPlace)
  let from = 0
  return lyrics.split('\n').map((text, i, all) => {
    const to = from + text.length
    const last = i === all.length - 1
    const here = sorted.filter((m) => m.at >= from && (m.at <= to || last))
    const parts: MarkedLine['parts'] = []
    const places = [...new Set(here.map((m) => Math.min(m.at, to) - from))]
    if (places[0] !== 0) parts.push({ marks: [], text: text.slice(0, places[0] ?? text.length) })
    places.forEach((p, k) => parts.push({ marks: here.filter((m) => Math.min(m.at, to) - from === p), text: text.slice(p, places[k + 1] ?? text.length) }))
    from = to + 1
    return { text, parts }
  })
}

/** Chords above words in plain text, lined up for a fixed-width font. */
export function chordsAsText(lyrics: string, marks: readonly ChordMark[]): string {
  return markedLines(lyrics, marks).map(({ parts }) => {
    if (parts.every((p) => p.marks.length === 0)) return parts.map((p) => p.text).join('')
    let above = ''
    let words = ''
    for (const p of parts) {
      const names = p.marks.map((m) => m.chord).join(' ')
      if (names) {
        // If the last chord's name is long, push the words along so the names don't touch.
        if (above && above.length >= words.length) words = words.padEnd(above.length + 1)
        above = above.padEnd(words.length) + names
      }
      words += p.text
    }
    return `${above}\n${words}`.trimEnd()
  }).join('\n')
}

/** Where a chord should go for a cursor position: the start of the word it touches, or right there. */
export function wordStart(text: string, at: number): number {
  let i = at
  while (i > 0 && /[^\s-]/.test(text[i - 1]!)) i--
  return i
}
