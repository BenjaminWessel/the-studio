import { useLiveQuery } from 'dexie-react-hooks'
import { create } from 'zustand'
import { outputName, type MicInput } from '../audio/input'
import { clickTimes, measureDelay, measureSeconds, testClick, type DelayResult } from '../audio/latency'
import { getSetting, setSetting } from '../data/settings'
import { joinSamples } from '../data/takes'

export interface SavedDelay {
  ms: number
  measuredAt: number
}

const keyFor = async (mic: MicInput) => `latency:${mic.label}|${await outputName()}`

/** The browser's own numbers. Better than nothing, but often tens of milliseconds out. */
const guess = (mic: MicInput) =>
  Math.round(((mic.context.outputLatency || mic.context.baseLatency || 0) + mic.reportedLatency) * 1000)

export interface Delay {
  ms: number
  measured: boolean
  /** What sound comes out of, for telling the user which pair this belongs to. */
  output: string
}

export async function delayFor(mic: MicInput): Promise<Delay> {
  const saved = await getSetting<SavedDelay | null>(await keyFor(mic), null)
  return { ms: saved?.ms ?? guess(mic), measured: saved !== null, output: await outputName() }
}

export const useMeasuring = create<{ measuring: boolean }>(() => ({ measuring: false }))

/** Plays test clicks, listens for them, and saves the delay if the answer is clear and steady. */
export async function measureLatency(mic: MicInput): Promise<DelayResult> {
  if (useMeasuring.getState().measuring) throw new Error('Already measuring')
  useMeasuring.setState({ measuring: true })
  const { context } = mic
  const rate = context.sampleRate
  const startFrame = Math.ceil((context.currentTime + 0.4) * rate)
  const click = testClick(rate)
  const buffer = context.createBuffer(1, click.length, rate)
  buffer.copyToChannel(click, 0)
  const wanted = Math.ceil(measureSeconds * rate)
  try {
    const recording = await new Promise<Float32Array>((resolve, reject) => {
      const heard: Float32Array[] = []
      let frames = 0
      const timeout = setTimeout(() => reject(new Error('The microphone stopped answering')), (measureSeconds + 5) * 1000)
      mic.listeners = {
        onBlock: ({ samples, frame }) => {
          const missing = frame - startFrame - frames
          if (missing > 0) heard.push(new Float32Array(missing))
          heard.push(samples)
          frames = frame - startFrame + samples.length
          if (frames < wanted) return
          clearTimeout(timeout)
          resolve(joinSamples(heard))
        },
      }
      mic.start(startFrame)
      for (const t of clickTimes) {
        const source = context.createBufferSource()
        source.buffer = buffer
        source.connect(context.destination)
        source.start(startFrame / rate + Math.round(t * rate) / rate)
      }
    })
    const result = measureDelay(recording, rate)
    if (result.ok) await setSetting(await keyFor(mic), { ms: result.ms, measuredAt: Date.now() } satisfies SavedDelay)
    return result
  } finally {
    mic.listeners = {}
    mic.stop()
    useMeasuring.setState({ measuring: false })
  }
}

/** The delay in use for this microphone. `devices` changes when something is plugged in or out. */
export const useDelay = (mic: MicInput | null, devices: unknown) =>
  useLiveQuery(() => (mic ? delayFor(mic) : null), [mic, devices]) ?? null
