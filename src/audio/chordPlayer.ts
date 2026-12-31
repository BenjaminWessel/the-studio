import { beatSeconds } from '../music/rhythm'
import { chordAt, strumsBetween, totalBeats } from '../music/progression'
import { getAudioContext } from './context'
import { strum } from './pluck'

export interface PlayableChord {
  beats: number
  /** MIDI numbers, low to high. Empty means a rest. */
  notes: readonly number[]
}

const AHEAD = 0.6

/** Plays a chord progression with the plucked-string preview, booked on the shared audio clock. */
export class ChordPlayer {
  private items: readonly PlayableChord[] = []
  private context: AudioContext | null = null
  private out: GainNode | null = null
  private timer: ReturnType<typeof setInterval> | undefined
  /** The clock time that beat zero had, or would have had at the current speed. */
  private zeroAt = 0
  private booked = 0
  private bpm = 90
  private loop = true
  private turn = 0
  private listeners = new Set<() => void>()
  /** Lets a test see exactly what was booked. */
  onBooked: ((index: number, time: number) => void) | null = null
  playing = false

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  isPlaying = () => this.playing
  private changed() {
    this.listeners.forEach((l) => l())
  }

  private get beat() {
    return this.context ? (this.context.currentTime - this.zeroAt) / beatSeconds(this.bpm) : 0
  }
  /** Which chord is sounding now. */
  get current(): number | null {
    return this.playing ? (chordAt(this.items, Math.max(0, this.beat), this.loop)?.index ?? null) : null
  }

  async play(items: readonly PlayableChord[], { bpm, loop }: { bpm: number; loop: boolean }) {
    const turn = ++this.turn
    const context = await getAudioContext()
    if (turn !== this.turn || totalBeats(items) === 0) return
    this.halt()
    Object.assign(this, { items, bpm, loop, context, zeroAt: context.currentTime + 0.1, booked: 0, playing: true })
    this.out = context.createGain()
    this.out.connect(context.destination)
    this.book()
    this.timer = setInterval(this.book, 50)
    this.changed()
  }

  /** Changes the speed or the looping without losing the place. */
  adjust({ bpm, loop }: { bpm: number; loop: boolean }) {
    this.loop = loop
    if (bpm === this.bpm || !this.context) return
    // Beats already booked keep their time. The new speed takes over from the next one.
    const handover = this.zeroAt + this.booked * beatSeconds(this.bpm)
    this.bpm = bpm
    this.zeroAt = handover - this.booked * beatSeconds(bpm)
  }

  private book = () => {
    const { context, out } = this
    if (!context || !out) return
    const beat = beatSeconds(this.bpm)
    if (!this.loop && this.beat >= totalBeats(this.items)) return this.stop()
    const to = Math.ceil((context.currentTime + AHEAD - this.zeroAt) / beat)
    for (const s of strumsBetween(this.items, this.booked, to, this.loop)) {
      const at = this.zeroAt + s.beat * beat
      const item = this.items[s.index]!
      this.onBooked?.(s.index, at)
      // Each strum stops when the next chord comes in. Within a chord the strings ring on under a lighter strum.
      if (item.notes.length) strum(context, out, item.notes, Math.max(at, context.currentTime), { loudness: s.first ? 1 : 0.55, until: at + s.left * beat })
    }
    this.booked = Math.max(this.booked, to)
  }

  private halt() {
    clearInterval(this.timer)
    this.out?.disconnect()
    this.out = null
    this.playing = false
  }
  stop() {
    this.turn++
    if (!this.playing) return
    this.halt()
    this.changed()
  }
  pause() {
    this.stop()
  }
}
