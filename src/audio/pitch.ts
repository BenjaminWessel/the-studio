/** Below this the string has faded too far to judge. */
const QUIET = 0.004

/**
 * Finds the pitch of a steady note, or null if there isn't one. It looks for the delay at which
 * the sound best matches itself (the YIN method), then sharpens the answer over several cycles.
 */
export function detectPitch(samples: Float32Array, sampleRate: number, { lowest = 50, highest = 1200 } = {}): number | null {
  let sum = 0
  for (const s of samples) sum += s * s
  if (Math.sqrt(sum / samples.length) < QUIET) return null

  const longest = Math.min(Math.ceil(sampleRate / lowest), samples.length >> 1)
  const shortest = Math.max(2, Math.floor(sampleRate / highest))
  const size = samples.length - longest
  /** How different the sound is from itself, `lag` samples later. */
  const difference = (lag: number, n: number) => {
    let d = 0
    for (let i = 0; i < n; i++) {
      const x = samples[i]! - samples[i + lag]!
      d += x * x
    }
    return d
  }
  const score = new Float64Array(longest + 1).fill(1)
  let running = 0
  for (let lag = 1; lag <= longest; lag++) {
    const d = difference(lag, size)
    running += d
    score[lag] = running === 0 ? 1 : (d * lag) / running
  }
  let best = -1
  for (let lag = shortest; lag < longest; lag++) {
    if (score[lag]! < 0.12) {
      while (lag + 1 < longest && score[lag + 1]! < score[lag]!) lag++
      best = lag
      break
    }
  }
  if (best < 0) return null
  let period = best + dip(score[best - 1]!, score[best]!, score[best + 1] ?? score[best]!)

  // Measuring over many cycles divides the error by the number of cycles.
  for (const cycles of [2, 4, 8, 16]) {
    const about = Math.round(period * cycles)
    const n = samples.length - about - 2
    if (n < period * 2 || n < 512) break
    let at = about
    let low = difference(at, n)
    for (let step = -2; step <= 2; step++) {
      const d = difference(about + step, n)
      if (d < low) {
        low = d
        at = about + step
      }
    }
    period = (at + dip(difference(at - 1, n), low, difference(at + 1, n))) / cycles
  }
  return sampleRate / period
}

/** Where between samples the lowest point of a dip really is. */
function dip(before: number, at: number, after: number) {
  const bend = before - 2 * at + after
  return bend > 0 ? Math.max(-0.5, Math.min(0.5, (before - after) / (2 * bend))) : 0
}

export const centsBetween = (hz: number, target: number) => 1200 * Math.log2(hz / target)
