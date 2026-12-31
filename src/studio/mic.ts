import { create } from 'zustand'
import { InputError, listMicrophones, MicInput, type InputProblem } from '../audio/input'
import { joinSamples } from '../data/takes'
import { getSetting, setSetting } from '../data/settings'

interface MicState {
  mic: MicInput | null
  opening: boolean
  problem: InputProblem | null
  /** It was working and then went away. */
  lost: boolean
  devices: { id: string; label: string }[]
}

export const useMic = create<MicState>(() => ({ mic: null, opening: false, problem: null, lost: false, devices: [] }))

const refreshDevices = async () => useMic.setState({ devices: await listMicrophones() })
let turn = 0

/** Opens a microphone. With no id, uses the one chosen last time if it's still plugged in. */
export async function openMic(deviceId?: string): Promise<MicInput | null> {
  const mine = ++turn
  useMic.getState().mic?.close()
  useMic.setState({ mic: null, opening: true, problem: null, lost: false })
  try {
    const wanted = deviceId ?? (await getSetting<string | undefined>('micId', undefined))
    const mic = await MicInput.open(wanted).catch((error: unknown) => {
      // The remembered microphone may be unplugged. Fall back to whatever there is.
      if (!deviceId && wanted && error instanceof InputError && error.problem === 'missing') return MicInput.open()
      throw error
    })
    if (mine !== turn) {
      mic.close()
      return null
    }
    watchMic(mic)
    if (deviceId) await setSetting('micId', deviceId)
    useMic.setState({ mic, opening: false })
    await refreshDevices()
    return mic
  } catch (error) {
    console.error(error)
    if (mine === turn) useMic.setState({ opening: false, problem: error instanceof InputError ? error.problem : 'failed' })
    return null
  }
}

/** Notices when the microphone goes away while nothing is being recorded. */
export function watchMic(mic: MicInput) {
  mic.onLost = () => {
    mic.close()
    if (useMic.getState().mic === mic) useMic.setState({ mic: null, lost: true })
  }
}

export function closeMic() {
  turn++
  useMic.getState().mic?.close()
  useMic.setState({ mic: null, opening: false, lost: false })
}

if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
  navigator.mediaDevices.addEventListener?.('devicechange', () => {
    if (useMic.getState().mic) void refreshDevices()
  })
}

/** Listens for a few seconds and returns what it heard, without saving anything. */
export function listenBriefly(mic: MicInput, seconds: number): Promise<Float32Array<ArrayBuffer>> {
  const wanted = seconds * mic.context.sampleRate
  const blocks: Float32Array[] = []
  let frames = 0
  return new Promise((resolve) => {
    mic.listeners = {
      onBlock: ({ samples }) => {
        blocks.push(samples)
        frames += samples.length
        if (frames < wanted) return
        mic.listeners = {}
        mic.stop()
        resolve(joinSamples(blocks))
      },
    }
    mic.start()
  })
}
