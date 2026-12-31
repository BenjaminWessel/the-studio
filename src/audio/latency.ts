import { median } from '../music/rhythm'

/** A quick rising chirp. It stands out from room noise, so its exact arrival is easy to find. */
export function testClick(sampleRate: number): Float32Array<ArrayBuffer> {
  const n = Math.round(sampleRate * 0.012)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))
    out[i] = Math.sin(2 * Math.PI * (1000 * t + (5000 / 0.012 / 2) * t * t)) * window * 0.9
  }
  return out
}

export const ROUNDS = 2
export const CLICKS_PER_ROUND = 6
const GAP = 0.7
const MAX_DELAY = 0.6

/** When each test click plays, in seconds. The last one leaves time for a slow device to answer. */
export const clickTimes = Array.from({ length: ROUNDS * CLICKS_PER_ROUND }, (_, i) => 0.1 + i * GAP + (i >= CLICKS_PER_ROUND ? 0.5 : 0))
export const measureSeconds = clickTimes.at(-1)! + MAX_DELAY + 0.1

export type DelayResult =
  | { ok: true; ms: number; spreadMs: number }
  | { ok: false; problem: 'silent' | 'unclear' | 'inconsistent' }

/** Finds how late each click arrived. `recording` starts at the same moment as the clicks' time zero. */
export function measureDelay(recording: Float32Array, sampleRate: number, times = clickTimes): DelayResult {
  if (!recording.some((s) => Math.abs(s) > 0.003)) return { ok: false, problem: 'silent' }
  const click = testClick(sampleRate)
  const delays = times.map((t) => arrival(recording, click, Math.round(t * sampleRate), Math.round(MAX_DELAY * sampleRate)))
  const found = delays.filter((d) => d !== null)
  if (found.length < times.length * 0.75) return { ok: false, problem: 'unclear' }

  const toMs = 1000 / sampleRate
  const middle = median(found)
  const near = found.filter((d) => Math.abs(d - middle) * toMs <= 3)
  const half = times.length / 2
  const rounds = [delays.slice(0, half), delays.slice(half)].map((r) => r.filter((d) => d !== null))
  if (rounds.some((r) => r.length < half / 2)) return { ok: false, problem: 'unclear' }
  const drift = Math.abs(median(rounds[0]!) - median(rounds[1]!)) * toMs
  if (near.length < times.length * 0.75 || drift > 3) return { ok: false, problem: 'inconsistent' }
  return { ok: true, ms: Math.round(median(near) * toMs * 10) / 10, spreadMs: (Math.max(...near) - Math.min(...near)) * toMs }
}

/** The delay in samples at which the click matches best, or null if nothing stands out. */
function arrival(recording: Float32Array, click: Float32Array, at: number, reach: number): number | null {
  let best = 0
  let where = 0
  let total = 0
  let count = 0
  for (let lag = 0; lag < reach && at + lag + click.length <= recording.length; lag++) {
    let sum = 0
    for (let i = 0; i < click.length; i++) sum += recording[at + lag + i]! * click[i]!
    const size = Math.abs(sum)
    total += size
    count++
    if (size > best) {
      best = size
      where = lag
    }
  }
  return best > 0 && best > (total / count) * 8 ? where : null
}
