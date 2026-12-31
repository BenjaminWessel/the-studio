import { useEffect, useState, useSyncExternalStore } from 'react'
import { player } from '../../studio/session'

export const useSessionPlaying = () => useSyncExternalStore(player.subscribe, player.isPlaying)

/** Calls back on every frame while playing, and whenever the position jumps. */
export function usePlayhead(draw: (seconds: number) => void) {
  const playing = useSessionPlaying()
  const [, moved] = useState(0)
  useEffect(() => player.subscribe(() => moved((n) => n + 1)), [])
  useEffect(() => {
    let frame = 0
    const step = () => {
      draw(player.position)
      if (playing) frame = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(frame)
  })
}
