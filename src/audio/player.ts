import { getAudioContext } from './context'
import { Mix, mixLength, type MixTrack } from './mix'

export interface PlayerState {
  playing: boolean
  position: number
  length: number
}

/** Plays one or many tracks from a single start time, so they can't drift apart. */
export class Player {
  private tracks: MixTrack[] = []
  private mix: Mix | null = null
  private context: AudioContext | null = null
  private startedAt = 0
  private from = 0
  private end: ReturnType<typeof setTimeout> | undefined
  private listeners = new Set<() => void>()
  private turn = 0
  private openEnded = false
  playing = false

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  isPlaying = () => this.playing

  private changed() {
    this.listeners.forEach((l) => l())
  }

  setTracks(tracks: MixTrack[]) {
    const same = tracks.length === this.tracks.length &&
      tracks.every((t, i) => t.id === this.tracks[i]!.id && t.buffer === this.tracks[i]!.buffer && t.start === this.tracks[i]!.start)
    this.tracks = tracks
    // A different take or a nudge needs a fresh start from the same spot.
    if (this.mix && !same && !this.openEnded) this.seek(this.position)
    else this.mix?.update(tracks)
  }

  get length() {
    return mixLength(this.tracks)
  }

  get position() {
    if (!this.playing || !this.context) return this.from
    return Math.max(this.from, this.from + this.context.currentTime - this.startedAt)
  }

  /** Starts from the current position. Returns the clock time at which that position sounds. */
  async play(options: { at?: (context: AudioContext) => number; openEnded?: boolean } = {}): Promise<number> {
    const turn = ++this.turn
    const context = await getAudioContext()
    if (turn !== this.turn) return context.currentTime
    this.halt()
    if (!options.openEnded && this.from >= this.length - 0.01) this.from = 0
    this.context = context
    this.openEnded = !!options.openEnded
    // A whole number of samples, so recordings and playback share the same grid.
    this.startedAt = Math.ceil((options.at?.(context) ?? context.currentTime + 0.06) * context.sampleRate) / context.sampleRate
    this.mix = new Mix(context, this.tracks, this.from, this.startedAt)
    this.playing = true
    if (!options.openEnded) this.watchEnd()
    this.changed()
    return this.startedAt
  }

  private watchEnd() {
    const left = this.length - this.position
    if (left <= 0) {
      this.halt()
      this.from = 0
      this.changed()
    } else this.end = setTimeout(() => this.watchEnd(), Math.min(left * 1000 + 20, 1000))
  }

  private halt() {
    clearTimeout(this.end)
    this.mix?.stop()
    this.mix = null
    this.playing = false
  }

  pause() {
    this.turn++
    this.from = this.position
    this.halt()
    this.changed()
  }

  stop() {
    this.turn++
    this.halt()
    this.from = 0
    this.changed()
  }

  seek(position: number) {
    const was = this.playing
    this.from = this.position
    this.halt()
    this.from = Math.max(0, Math.min(position, this.length))
    if (was) void this.play()
    else this.changed()
  }
}
