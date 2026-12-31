import { Mix, mixLength, type MixTrack } from './mix'

/** About -1 dB. Leaves a sliver of room, because some players overshoot when they convert a file. */
export const CEILING = 0.891

export interface Mixdown {
  channels: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]
  sampleRate: number
  /** How many decibels the whole mix was turned down to stop it clipping. Usually 0. */
  turnedDownDb: number
  silent: boolean
}

/** Renders the tracks with the same wiring as playback, straight to memory and faster than real time. */
export async function renderMix(tracks: MixTrack[], sampleRate: number): Promise<Mixdown> {
  const context = new OfflineAudioContext(2, Math.max(1, Math.ceil(mixLength(tracks) * sampleRate)), sampleRate)
  new Mix(context, tracks, 0, 0)
  const rendered = await context.startRendering()
  const channels: Mixdown['channels'] = [rendered.getChannelData(0), rendered.getChannelData(1)]
  return { sampleRate, ...protect(channels) }
}

/** Turns the whole mix down, evenly, if any moment is too loud for a file to hold. */
export function protect(channels: Mixdown['channels']): Pick<Mixdown, 'channels' | 'turnedDownDb' | 'silent'> {
  let peak = 0
  for (const c of channels) for (const s of c) if (Math.abs(s) > peak) peak = Math.abs(s)
  if (peak <= CEILING) return { channels, turnedDownDb: 0, silent: peak < 1e-5 }
  const scale = CEILING / peak
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i]! *= scale
  return { channels, turnedDownDb: -20 * Math.log10(scale), silent: false }
}
