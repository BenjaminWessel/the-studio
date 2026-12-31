import { useEffect, useState, useSyncExternalStore } from 'react'
import { click } from '../audio/metronome'
import { strum } from '../audio/pluck'
import { Sequence, type Sound } from '../audio/sequence'
import { beatSeconds, type Click } from '../music/rhythm'
import { claimPlayback } from './playback'
import { isBusy } from './recorder'

/** The player behind everything you can press in Music Theory. */
export const lab = new Sequence()

export interface LabNote {
  /** In beats. */
  at: number
  notes?: readonly number[]
  /** Beats until the strings are stopped. Leave out to let them ring. */
  lasts?: number
  loudness?: number
  /** An up-strum goes from the thinnest string to the thickest. */
  up?: boolean
  click?: Click['strength']
}

export async function playLab(owner: string, notes: readonly LabNote[], { bpm, beats, loop = false }: { bpm: number; beats: number; loop?: boolean }) {
  if (isBusy()) return
  claimPlayback(lab)
  const beat = beatSeconds(bpm)
  const sounds: Sound[] = notes.map((n) => ({
    at: n.at * beat,
    play: (context, out, when) => {
      if (n.click) click(context, out, n.click, when)
      if (n.notes?.length) {
        strum(context, out, n.up ? n.notes.toReversed() : n.notes, when, { loudness: n.loudness ?? 1, ...(n.lasts ? { until: when + n.lasts * beat } : {}) })
      }
    },
  }))
  await lab.play(owner, sounds, { length: beats * beat, loop })
}

/** Follows the sound: `find` turns seconds into whatever should light up. Null when this owner isn't playing. */
export function useLab(owner: string, find: (seconds: number) => number): number | null {
  const on = useSyncExternalStore(lab.subscribe, () => lab.owner === owner)
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    if (!on) return
    let frame = 0
    const step = () => {
      const at = lab.position
      if (at !== null) setNow(find(at))
      frame = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(frame)
  }, [on, find])
  return on ? (now ?? 0) : null
}
export const useLabStops = () => useEffect(() => () => lab.stop(), [])
