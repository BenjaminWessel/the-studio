import { create } from 'zustand'
import { getAudioContext } from '../audio/context'
import { asBuffer, renderDemo, type DemoId } from '../audio/demos'
import { claimPlayback } from './playback'
import { isBusy } from './recorder'

export const useDemo = create<{ demo: DemoId | null; version: number; loading: boolean }>(() => ({ demo: null, version: 0, loading: false }))

const made = new Map<DemoId, Promise<AudioBuffer[]>>()
const load = (id: DemoId) => {
  if (!made.has(id)) {
    const making = renderDemo(id).then((all) => all.map(asBuffer))
    made.set(id, making)
    making.catch(() => made.delete(id))
  }
  return made.get(id)!
}

let source: AudioBufferSourceNode | null = null
let out: GainNode | null = null
let startedAt = 0
let turn = 0

function silence() {
  source?.disconnect()
  out?.disconnect()
  source = out = null
}
export const demoPlayer = {
  stop() {
    turn++
    silence()
    useDemo.setState({ demo: null, loading: false })
  },
  pause() {
    demoPlayer.stop()
  },
}

/** Plays one version round and round. Switching versions keeps the place, so the difference is easy to hear. */
export async function playDemo(id: DemoId, version: number) {
  if (isBusy()) return
  claimPlayback(demoPlayer)
  const mine = ++turn
  const same = useDemo.getState().demo === id && source !== null
  if (!same) {
    silence()
    useDemo.setState({ demo: null, loading: true })
  }
  try {
    const [context, buffers] = await Promise.all([getAudioContext(), load(id)])
    if (mine !== turn) return
    const buffer = buffers[version]!
    const now = context.currentTime
    const place = same ? (now - startedAt) % buffer.duration : 0
    silence()
    out = context.createGain()
    out.gain.setValueAtTime(0, now)
    out.gain.linearRampToValueAtTime(1, now + 0.015)
    out.connect(context.destination)
    source = context.createBufferSource()
    Object.assign(source, { buffer, loop: true })
    source.connect(out)
    source.start(now, place)
    startedAt = now - place
    useDemo.setState({ demo: id, version, loading: false })
  } catch (error) {
    if (mine === turn) demoPlayer.stop()
    throw error
  }
}
