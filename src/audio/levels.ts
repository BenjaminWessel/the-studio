export type Level = 'silent' | 'quiet' | 'good' | 'loud'

export const toDb = (peak: number) => (peak > 0 ? 20 * Math.log10(peak) : -Infinity)

/** Plain words for how strong the signal is. Above -3 dB there is no room left for a harder strum. */
export function describeLevel(peak: number): Level {
  const db = toDb(peak)
  return db < -60 ? 'silent' : db < -30 ? 'quiet' : db <= -3 ? 'good' : 'loud'
}

export const PEAKS_PER_SECOND = 100

/** Collects the loudest sample in each hundredth of a second, for drawing waveforms. */
export class PeakCollector {
  private readonly size: number
  private readonly peaks: number[] = []
  private max = 0
  private count = 0

  constructor(sampleRate: number) {
    this.size = sampleRate / PEAKS_PER_SECOND
  }

  add(samples: Float32Array) {
    for (const s of samples) {
      const loud = s < 0 ? -s : s
      if (loud > this.max) this.max = loud
      if (++this.count >= this.size) {
        this.push()
        this.count -= this.size
      }
    }
  }

  private push() {
    this.peaks.push(Math.min(255, Math.round(this.max * 255)))
    this.max = 0
  }

  get length() {
    return this.peaks.length
  }

  finish(): Uint8Array<ArrayBuffer> {
    return Uint8Array.from(this.count > 0.5 ? [...this.peaks, Math.min(255, Math.round(this.max * 255))] : this.peaks)
  }

  recent(n: number) {
    return this.peaks.slice(-n)
  }
}
