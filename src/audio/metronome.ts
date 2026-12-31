import { clicksBetween, type Click, type Meter } from '../music/rhythm'

const VOICES: Record<Click['strength'], { hz: number; level: number }> = {
  bar: { hz: 1600, level: 1 },
  beat: { hz: 1100, level: 0.75 },
  small: { hz: 800, level: 0.35 },
}

function clickBuffer(context: BaseAudioContext, hz: number, level: number) {
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.round(rate * 0.04), rate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.sin((2 * Math.PI * hz * i) / rate) * Math.exp(-i / rate / 0.008) * level
  return buffer
}

/** One click by itself, for the theory room. */
export function click(context: BaseAudioContext, out: AudioNode, strength: Click['strength'], at: number, loudness = 0.5) {
  const source = context.createBufferSource()
  source.buffer = clickBuffer(context, VOICES[strength].hz, VOICES[strength].level * loudness)
  source.connect(out)
  source.start(at)
}

/** How far ahead clicks are booked. Long enough to ride out a busy moment on the page. */
const AHEAD = 1.5

/**
 * Books clicks on the audio clock. It has its own way out to the speakers and never joins
 * the recorder or a mix, so a click can only reach a take through the air.
 */
export class Metronome {
  private out: GainNode | null = null
  private timer: ReturnType<typeof setInterval> | undefined
  private loudness = 0.6

  get running() {
    return this.out !== null
  }

  setVolume(volume: number) {
    this.loudness = volume
    this.out?.gain.setTargetAtTime(volume, this.out.context.currentTime, 0.01)
  }

  /** `zeroAt` is the clock time of the song's first beat. Clicks run from `from` to `until`, both clock times. */
  start(context: AudioContext, { bpm, meter, zeroAt, from, until = Infinity }: { bpm: number; meter: Meter; zeroAt: number; from: number; until?: number }) {
    this.stop()
    const out = (this.out = context.createGain())
    out.gain.value = this.loudness
    out.connect(context.destination)
    const buffers = Object.fromEntries(Object.entries(VOICES).map(([k, v]) => [k, clickBuffer(context, v.hz, v.level)]))
    let booked = from
    const book = () => {
      const to = Math.min(until, context.currentTime + AHEAD)
      if (to <= booked) return
      for (const click of clicksBetween(bpm, meter, booked - zeroAt, to - zeroAt)) {
        const source = context.createBufferSource()
        source.buffer = buffers[click.strength]!
        source.connect(out)
        source.start(zeroAt + click.time)
      }
      booked = to
    }
    book()
    this.timer = setInterval(book, 100)
  }

  stop() {
    clearInterval(this.timer)
    this.out?.disconnect()
    this.out = null
  }
}
