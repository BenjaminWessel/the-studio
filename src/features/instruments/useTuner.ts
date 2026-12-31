import { useEffect, useState } from 'react'
import type { MicInput } from '../../audio/input'
import { detectPitch } from '../../audio/pitch'
import { median } from '../../music/rhythm'

const WINDOW = 8192

/** Listens to the open microphone and reports the pitch it hears a few times a second. */
export function useTuner(mic: MicInput | null): number | null {
  const [hz, setHz] = useState<number | null>(null)
  useEffect(() => {
    if (!mic) return
    const heard = new Float32Array(WINDOW)
    let filled = 0
    let recent: number[] = []
    let silent = 0
    const off = mic.listen({
      onBlock: ({ samples }) => {
        heard.copyWithin(0, samples.length)
        heard.set(samples, WINDOW - samples.length)
        filled += samples.length
        if (filled < WINDOW) return
        const now = detectPitch(heard, mic.context.sampleRate)
        if (now === null) {
          // Hold the last reading for a moment, so it doesn't flicker as the string fades.
          if (++silent > 12) {
            recent = []
            setHz(null)
          }
          return
        }
        silent = 0
        // A jump means a new string, so start again instead of averaging the two.
        if (recent.length && Math.abs(1200 * Math.log2(now / median(recent))) > 60) recent = []
        recent = [...recent.slice(-4), now]
        setHz(median(recent))
      },
    })
    return () => {
      off()
      setHz(null)
    }
  }, [mic])
  return hz
}
