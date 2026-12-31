import { useEffect, useState, useSyncExternalStore } from 'react'
import { Player } from '../../audio/player'
import { attempt } from '../../components/notices'
import type { Take } from '../../data/types'
import { claimPlayback, loadBuffer, plainTrack } from '../../studio/playback'

class TakePlayer {
  readonly player = new Player()
  private ready: Promise<void> | null = null
  private readonly take: Take
  constructor(take: Take) {
    this.take = take
  }
  /** Loads the sound the first time it's needed. */
  load() {
    this.ready ??= loadBuffer(this.take).then(
      (buffer) => this.player.setTracks([plainTrack(this.take.id, buffer)]),
      (error: unknown) => {
        this.ready = null
        throw error
      },
    )
    return this.ready
  }
}

export function useTakePlayer(take: Take) {
  const [held] = useState(() => new TakePlayer(take))
  const { player } = held
  const playing = useSyncExternalStore(player.subscribe, player.isPlaying)
  // Also redraw when the position jumps while stopped.
  const [, moved] = useState(0)
  useEffect(() => {
    const off = player.subscribe(() => moved((n) => n + 1))
    return () => {
      off()
      player.stop()
    }
  }, [player])
  return {
    playing,
    position: () => player.position,
    play: () => void attempt('Playing that recording', async () => {
      await held.load()
      claimPlayback(player)
      await player.play()
    }),
    pause: () => player.pause(),
    stop: () => player.stop(),
    seek: (s: number) => void attempt('Playing that recording', async () => {
      await held.load()
      player.seek(s)
    }),
  }
}
