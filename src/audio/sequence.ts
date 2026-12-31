import { getAudioContext } from './context'

export interface Sound {
  /** Seconds from the start of the sequence. */
  at: number
  play: (context: BaseAudioContext, out: AudioNode, when: number) => void
}

const AHEAD = 0.5

/** Plays a short list of sounds, once or round and round, booked on the shared audio clock. */
export class Sequence {
  private context: AudioContext | null = null
  private out: GainNode | null = null
  private timer: ReturnType<typeof setInterval> | undefined
  private zeroAt = 0
  private length = 0
  private loop = false
  private turn = 0
  private listeners = new Set<() => void>()
  owner: string | null = null

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  private changed() {
    this.listeners.forEach((l) => l())
  }

  /** Seconds into the current time round. Null when nothing is playing. */
  get position(): number | null {
    if (!this.owner || !this.context) return null
    const at = Math.max(0, this.context.currentTime - this.zeroAt)
    return this.loop ? at % this.length : Math.min(at, this.length)
  }

  async play(owner: string, sounds: readonly Sound[], { length, loop }: { length: number; loop: boolean }) {
    const turn = ++this.turn
    const context = await getAudioContext()
    if (turn !== this.turn) return
    this.halt()
    const out = (this.out = context.createGain())
    out.connect(context.destination)
    Object.assign(this, { context, length, loop, owner, zeroAt: context.currentTime + 0.1 })
    let booked = 0
    const book = () => {
      const now = context.currentTime - this.zeroAt
      if (!loop && now >= length) return this.stop()
      const to = now + AHEAD
      for (let round = Math.floor(booked / length); round * length < to; round++) {
        if (round > 0 && !loop) break
        for (const s of sounds) {
          const at = round * length + s.at
          if (at >= booked && at < to) s.play(context, out, Math.max(this.zeroAt + at, context.currentTime))
        }
      }
      booked = Math.max(booked, to)
    }
    book()
    this.timer = setInterval(book, 50)
    this.changed()
  }

  private halt() {
    clearInterval(this.timer)
    this.out?.disconnect()
    this.out = null
    this.owner = null
  }
  stop() {
    this.turn++
    if (!this.owner) return
    this.halt()
    this.changed()
  }
  pause() {
    this.stop()
  }
}
