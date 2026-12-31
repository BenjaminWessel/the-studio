import { hzOf } from '../music/notes'

const cache = new Map<string, AudioBuffer>()

/**
 * A plucked string worked out with maths (the Karplus-Strong method). It's a preview,
 * not a recording of a guitar.
 */
export function pluckBuffer(midi: number, sampleRate: number, seconds = 3): AudioBuffer {
  const key = `${midi}|${sampleRate}`
  const known = cache.get(key)
  if (known) return known
  const buffer = new AudioBuffer({ length: Math.round(seconds * sampleRate), sampleRate, numberOfChannels: 1 })
  buffer.copyToChannel(pluck(hzOf(midi), sampleRate, buffer.length), 0)
  cache.set(key, buffer)
  return buffer
}

export function pluck(hz: number, sampleRate: number, length: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(length)
  // The smoothing below adds half a sample, and the leftover fraction is made up by a tuning filter.
  const period = sampleRate / hz - 0.5
  let size = Math.floor(period)
  let part = period - size
  if (part < 0.1) {
    size--
    part++
  }
  const tune = (1 - part) / (1 + part)
  const string = new Float32Array(size)
  // The same burst every time, softened so the attack isn't harsh, and shaped as if plucked near the sound hole.
  let seed = 7
  let soft = 0
  for (let i = 0; i < size; i++) {
    seed = (seed * 16807) % 2147483647
    soft += ((seed / 2147483647) * 2 - 1 - soft) * 0.55
    string[i] = soft
  }
  const from = Math.max(1, Math.round(size * 0.18))
  const burst = string.map((s, i) => s - string[(i + size - from) % size]!)
  const mean = burst.reduce((a, b) => a + b, 0) / size
  for (let i = 0; i < size; i++) string[i] = burst[i]! - mean

  const ring = 0.001 ** (1 / (hz * (hz < 160 ? 5 : 3.5)))
  let before = 0
  let lastIn = 0
  let lastOut = 0
  let peak = 0
  for (let i = 0, at = 0; i < length; i++, at = (at + 1) % size) {
    const now = string[at]!
    out[i] = now
    if (Math.abs(now) > peak) peak = Math.abs(now)
    const smooth = (now + before) * 0.5 * ring
    before = now
    const tuned = tune * smooth + lastIn - tune * lastOut
    lastIn = smooth
    lastOut = tuned
    string[at] = tuned
  }
  const fade = Math.min(length, Math.round(sampleRate * 0.1))
  for (let i = 0; i < length; i++) out[i]! *= (0.5 / peak) * Math.min(1, (length - i) / fade)
  return out
}

/** Plays notes from low to high, a hair apart, like a thumb across the strings. */
export function strum(context: BaseAudioContext, out: AudioNode, notes: readonly number[], at: number, { loudness = 1, spread = 0.018, until = Infinity } = {}) {
  const gain = context.createGain()
  gain.gain.value = (loudness * 0.9) / Math.sqrt(Math.max(1, notes.length))
  if (until !== Infinity) gain.gain.setTargetAtTime(0, until, 0.03)
  gain.connect(out)
  notes.forEach((midi, i) => {
    const source = context.createBufferSource()
    source.buffer = pluckBuffer(midi, context.sampleRate)
    source.connect(gain)
    source.start(at + i * spread)
    if (until !== Infinity) source.stop(until + 0.3)
  })
}
