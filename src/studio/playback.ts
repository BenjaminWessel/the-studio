import type { MixTrack } from '../audio/mix'
import { readSamples } from '../data/takes'
import type { Take } from '../data/types'

interface Playable {
  pause(): void
  stop(): void
}
let current: Playable | null = null

/** Only one thing plays at a time. Starting another stops the first. */
export function claimPlayback(player: Playable) {
  if (current !== player) current?.pause()
  current = player
}
export const stopPlayback = () => current?.stop()

export async function loadBuffer(take: Pick<Take, 'id' | 'sampleRate' | 'frames' | 'channels'>): Promise<AudioBuffer> {
  const samples = await readSamples(take.id)
  const n = take.channels ?? 1
  const buffer = new AudioBuffer({ length: Math.max(1, samples.length / n), sampleRate: take.sampleRate, numberOfChannels: n })
  if (n === 1) buffer.copyToChannel(samples, 0)
  else for (let c = 0; c < n; c++) buffer.copyToChannel(samples.filter((_, i) => i % n === c), c)
  return buffer
}

export const plainTrack = (id: string, buffer: AudioBuffer): MixTrack =>
  ({ id, buffer, start: 0, volume: 1, pan: 0, muted: false, solo: false })
