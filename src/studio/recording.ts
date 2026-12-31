import type { MicInput } from '../audio/input'
import { beginTake, lockName, settleTake, TakeWriter, type NewTake } from '../data/takes'

/** Why a take ended without the user pressing Stop. */
export type CutShort = 'mic-lost' | 'storage-full'

/** One take being recorded: microphone in, disk out, with nothing kept only in memory. */
export class Recording {
  readonly takeId: string
  readonly sampleRate: number
  paused = false
  private readonly mic: MicInput
  private readonly writer: TakeWriter
  private gaps = false
  /** Which frame of the audio clock should come next. Unknown at first and after a pause. */
  private nextFrame: number | null = null
  private release: () => void = () => {}
  private wakeLock: WakeLockSentinel | null = null
  private ending: Promise<string | null> | null = null
  /** Called if the take ends by itself. Whatever was recorded has been kept. */
  onCutShort: ((why: CutShort, takeId: string | null) => void) | null = null

  private constructor(mic: MicInput, takeId: string) {
    this.mic = mic
    this.takeId = takeId
    this.sampleRate = mic.context.sampleRate
    this.writer = new TakeWriter(takeId, this.sampleRate)
  }

  static async begin(mic: MicInput, info: Omit<NewTake, 'sampleRate' | 'device'>, cue?: () => Promise<number>): Promise<Recording> {
    const takeId = await beginTake({ ...info, sampleRate: mic.context.sampleRate, device: mic.label })
    const r = new Recording(mic, takeId)
    // Held until the take is finished, so other tabs know it isn't an abandoned one.
    void navigator.locks?.request(lockName(takeId), () => new Promise<void>((done) => { r.release = done }))
    mic.listeners = {
      onBlock: ({ samples, frame }) => {
        r.fillTo(frame)
        r.writer.add(samples)
        r.nextFrame = frame + samples.length
      },
      onGap: () => { if (!r.paused) r.gaps = true },
    }
    mic.onLost = () => void r.cut('mic-lost')
    r.writer.onError = () => void r.cut('storage-full')
    try {
      const atFrame = await cue?.()
      r.nextFrame = atFrame ?? null
      mic.start(atFrame)
    } catch (error) {
      await r.finish()
      throw error
    }
    void navigator.wakeLock?.request('screen').then((w) => {
      if (r.ending) void w.release()
      else r.wakeLock = w
    }, () => {})
    return r
  }

  /** If sound went missing, silence takes its place, so everything after it stays in time. */
  private fillTo(frame: number) {
    const missing = this.nextFrame === null ? 0 : frame - this.nextFrame
    if (missing <= 0) return
    if (missing > this.sampleRate / 1000) this.gaps = true
    this.writer.add(new Float32Array(Math.min(missing, this.sampleRate * 10)))
  }

  get seconds() {
    return this.writer.frames / this.sampleRate
  }
  recentPeaks(n: number) {
    return this.writer.peaks.recent(n)
  }

  pause() {
    this.paused = true
    this.mic.pause()
  }
  resume() {
    this.paused = false
    this.nextFrame = null
    this.mic.resume()
  }

  private async cut(why: CutShort) {
    if (this.ending) return
    const id = await this.finish()
    this.onCutShort?.(why, id)
  }

  /** Stops and saves. Resolves to the take's id, or null if no sound arrived. */
  finish(): Promise<string | null> {
    this.ending ??= (async () => {
      const drained = new Promise<void>((r) => { this.mic.listeners.onDone = r })
      this.mic.stop()
      // If the audio system has died, it can't answer. Don't wait on it forever.
      await Promise.race([drained, new Promise((r) => setTimeout(r, 700))])
      this.mic.listeners = {}
      this.mic.onLost = null
      try {
        await this.writer.finish(this.gaps)
        if (this.writer.frames > 0) return this.takeId
        await settleTake(this.takeId)
        return null
      } finally {
        this.release()
        void this.wakeLock?.release()
      }
    })()
    return this.ending
  }
}
