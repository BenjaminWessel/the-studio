/** Everything needed to place and balance one track. Times are seconds on the song's timeline. */
export interface MixTrack {
  id: string
  buffer: AudioBuffer
  /** Where the first sample belongs. It can be before zero once a delay is corrected. */
  start: number
  volume: number
  /** -1 is left, 1 is right. */
  pan: number
  muted: boolean
  solo: boolean
}

export const audible = (t: Pick<MixTrack, 'muted' | 'solo'>, anySolo: boolean) => !t.muted && (!anySolo || t.solo)

/** When to start a source, and how far into its audio, to play the timeline from `from` at clock time `at`. */
export function placement(start: number, from: number, at: number): { when: number; offset: number } {
  const wait = start - from
  return wait >= 0 ? { when: at + wait, offset: 0 } : { when: at, offset: -wait }
}

export const mixLength = (tracks: Pick<MixTrack, 'start' | 'buffer'>[]) =>
  Math.max(0, ...tracks.map((t) => t.start + t.buffer.duration))

interface Channel {
  source: AudioBufferSourceNode
  gain: GainNode
  pan: StereoPannerNode
}

/**
 * Wires up source > gain > pan > insert slot > master for every track. Live playback and
 * exported mixes both use this, so what you hear is what you get.
 */
export class Mix {
  private channels = new Map<string, Channel>()
  readonly master: GainNode
  private readonly context: BaseAudioContext

  constructor(context: BaseAudioContext, tracks: MixTrack[], from: number, at: number) {
    this.context = context
    this.master = context.createGain()
    this.master.connect(context.destination)
    const anySolo = tracks.some((t) => t.solo)
    for (const t of tracks) {
      const { when, offset } = placement(t.start, from, at)
      const source = context.createBufferSource()
      source.buffer = t.buffer
      const gain = context.createGain()
      gain.gain.value = audible(t, anySolo) ? t.volume : 0
      const pan = context.createStereoPanner()
      pan.pan.value = t.pan
      // The empty slot is where a track's effects will go one day.
      const insert = context.createGain()
      source.connect(gain).connect(pan).connect(insert).connect(this.master)
      if (offset < t.buffer.duration) source.start(when, offset)
      this.channels.set(t.id, { source, gain, pan })
    }
  }

  /** Applies volume, pan, mute and solo while playing. The short glide avoids clicks. */
  update(tracks: Omit<MixTrack, 'buffer' | 'start'>[]) {
    const anySolo = tracks.some((t) => t.solo)
    for (const t of tracks) {
      const channel = this.channels.get(t.id)
      channel?.gain.gain.setTargetAtTime(audible(t, anySolo) ? t.volume : 0, this.context.currentTime, 0.01)
      channel?.pan.pan.setTargetAtTime(t.pan, this.context.currentTime, 0.01)
    }
  }

  stop() {
    for (const { source } of this.channels.values()) source.disconnect()
    this.master.disconnect()
    this.channels.clear()
  }
}
