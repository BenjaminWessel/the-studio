export interface Meter {
  /** The beats you tap your foot to in one bar. BPM counts these. */
  beats: number
  /** How many clicks each beat is split into. In 6/8, each big beat has three. */
  split: number
}

const METERS: Record<string, Meter> = {
  '4/4': { beats: 4, split: 1 },
  '3/4': { beats: 3, split: 1 },
  '2/4': { beats: 2, split: 1 },
  '6/8': { beats: 2, split: 3 },
  '12/8': { beats: 4, split: 3 },
}
export const DEFAULT_BPM = 90
export const meterOf = (timeSignature: string | null): Meter => METERS[timeSignature ?? '4/4'] ?? METERS['4/4']!

export const beatSeconds = (bpm: number) => 60 / bpm
export const barSeconds = (bpm: number, meter: Meter) => meter.beats * beatSeconds(bpm)

export interface Click {
  time: number
  strength: 'bar' | 'beat' | 'small'
}

/** Clicks from one time up to another, counted from zero so that errors can't add up over a long song. */
export function clicksBetween(bpm: number, meter: Meter, from: number, to: number): Click[] {
  const step = beatSeconds(bpm) / meter.split
  const perBar = meter.beats * meter.split
  const clicks: Click[] = []
  for (let i = Math.ceil(from / step - 1e-6); i * step < to - 1e-6; i++) {
    const inBar = ((i % perBar) + perBar) % perBar
    clicks.push({ time: i * step + 0, strength: inBar === 0 ? 'bar' : inBar % meter.split === 0 ? 'beat' : 'small' })
  }
  return clicks
}

/** Speed from a run of taps, in milliseconds. Uses the middle gap, so one late tap doesn't spoil it. */
export function tapTempo(taps: number[]): number | null {
  const run: number[] = []
  for (let i = taps.length - 1; i > 0 && run.length < 8; i--) {
    const gap = taps[i]! - taps[i - 1]!
    if (gap > 2500) break
    run.push(gap)
  }
  if (run.length < 2) return null
  return Math.round(60000 / median(run))
}

export function median(numbers: number[]): number {
  const s = [...numbers].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2
}
