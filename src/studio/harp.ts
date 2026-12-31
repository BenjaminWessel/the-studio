import { create } from 'zustand'
import { getAudioContext } from '../audio/context'
import { reedTone } from '../audio/reed'
import { reedMidi, type Reed, type Step } from '../music/harmonica'
import { beatSeconds } from '../music/rhythm'
import { claimPlayback } from './playback'
import { isBusy } from './recorder'

/** Which tune is playing, and which step of it is sounding. */
export const useHarp = create<{ playing: string | null; step: number }>(() => ({ playing: null, step: -1 }))

let out: GainNode | null = null
let frame = 0

export const harpPlayer = {
  stop() {
    cancelAnimationFrame(frame)
    out?.disconnect()
    out = null
    useHarp.setState({ playing: null, step: -1 })
  },
  pause() {
    harpPlayer.stop()
  },
}

export async function hearReed(reed: Reed) {
  if (isBusy()) return
  const context = await getAudioContext()
  reedTone(context, context.destination, reedMidi(reed), context.currentTime + 0.01, 0.7)
}

export async function playSteps(id: string, steps: readonly Step[], bpm: number) {
  if (isBusy()) return
  claimPlayback(harpPlayer)
  harpPlayer.stop()
  const context = await getAudioContext()
  out = context.createGain()
  out.connect(context.destination)
  const beat = beatSeconds(bpm)
  let at = context.currentTime + 0.12
  const ends = steps.map((s) => {
    const seconds = s.beats * beat
    // A sliver of space between notes, so repeated ones don't run together.
    if (s.reed) reedTone(context, out!, reedMidi(s.reed), at, Math.max(0.08, seconds - 0.05))
    return (at += seconds)
  })
  const mine = out
  useHarp.setState({ playing: id, step: 0 })
  const follow = () => {
    if (out !== mine) return
    const step = ends.findIndex((e) => context.currentTime < e)
    if (step < 0) return harpPlayer.stop()
    if (useHarp.getState().step !== step) useHarp.setState({ step })
    frame = requestAnimationFrame(follow)
  }
  follow()
}
