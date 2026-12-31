import { getAudioContext } from '../audio/context'
import type { MixTrack } from '../audio/mix'
import { Player } from '../audio/player'
import { readSamples } from '../data/takes'
import type { Take } from '../data/types'

let current: Player | null = null

/** Only one thing plays at a time. Starting another stops the first. */
export function claimPlayback(player: Player) {
  if (current !== player) current?.pause()
  current = player
}
export const stopPlayback = () => current?.stop()

export async function loadBuffer(take: Pick<Take, 'id' | 'sampleRate' | 'frames'>): Promise<AudioBuffer> {
  const samples = await readSamples(take.id)
  const context = await getAudioContext()
  const buffer = context.createBuffer(1, Math.max(1, samples.length), take.sampleRate)
  buffer.copyToChannel(samples, 0)
  return buffer
}

export const plainTrack = (id: string, buffer: AudioBuffer): MixTrack =>
  ({ id, buffer, start: 0, volume: 1, pan: 0, muted: false, solo: false })
