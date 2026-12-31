import { useEffect, useState, useSyncExternalStore } from 'react'
import { chordPlayer, isPlayingFor } from '../../studio/chordSound'

/** Which chord is sounding, or null when nothing is. */
export function useCurrentChord(owner: string) {
  const on = useSyncExternalStore(chordPlayer.subscribe, () => isPlayingFor(owner))
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    if (!on) return
    let frame = 0
    const step = () => {
      setNow(chordPlayer.current)
      frame = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(frame)
  }, [on])
  return on ? (now ?? 0) : null
}
