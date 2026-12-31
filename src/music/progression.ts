export interface Beats {
  beats: number
}

/** A strum: which chord, on which beat counted from the start, and how long that chord still lasts. */
export interface Strum {
  index: number
  beat: number
  /** Beats until the next chord takes over. */
  left: number
  first: boolean
}

export const totalBeats = (items: readonly Beats[]) => items.reduce((n, i) => n + i.beats, 0)

/** The chord sounding at a beat. With `loop`, beats past the end wrap around. */
export function chordAt(items: readonly Beats[], beat: number, loop: boolean): { index: number; into: number } | null {
  const total = totalBeats(items)
  if (total === 0 || beat < 0 || (!loop && beat >= total)) return null
  let into = beat % total
  for (let index = 0; index < items.length; index++) {
    if (into < items[index]!.beats) return { index, into }
    into -= items[index]!.beats
  }
  return null
}

/** One strum per beat from one beat up to another. Counting from the start keeps long loops exact. */
export function strumsBetween(items: readonly Beats[], from: number, to: number, loop: boolean): Strum[] {
  const strums: Strum[] = []
  for (let beat = Math.ceil(from - 1e-6) + 0; beat < to - 1e-6; beat++) {
    const at = chordAt(items, beat, loop)
    if (!at) break
    strums.push({ index: at.index, beat, left: items[at.index]!.beats - at.into, first: at.into === 0 })
  }
  return strums
}
