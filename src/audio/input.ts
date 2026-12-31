import { getAudioContext } from './context'
import workletUrl from './recorder.worklet.js?url&no-inline'

export type InputProblem = 'denied' | 'missing' | 'busy' | 'unsupported' | 'failed'

export class InputError extends Error {
  readonly problem: InputProblem
  constructor(problem: InputProblem, cause?: unknown) {
    super(problem, { cause })
    this.problem = problem
  }
}

export interface AudioBlock {
  samples: Float32Array
  /** Position of the first sample on the shared audio clock. */
  frame: number
  /** The first block after a pause, so the jump in time before it is meant. */
  resumed?: boolean
}

export interface MicListeners {
  onBlock?: (block: AudioBlock) => void
  /** The sound stopped arriving smoothly, so the take has a hole in it. */
  onGap?: () => void
  onDone?: () => void
}

const loaded = new WeakMap<BaseAudioContext, Promise<void>>()

/** An open microphone. It is measured and recorded, and never played through the speakers. */
export class MicInput {
  level = 0
  /** Voice-call processing the browser refused to turn off. It makes music sound worse. */
  readonly stillProcessing: string[]
  readonly label: string
  readonly deviceId: string
  /** The browser's own guess at how long sound takes to get in, in seconds. */
  readonly reportedLatency: number
  readonly context: AudioContext
  listeners: MicListeners = {}
  onLost: (() => void) | null = null
  private readonly stream: MediaStream
  private readonly source: MediaStreamAudioSourceNode
  private readonly node: AudioWorkletNode
  private levelListeners = new Set<(peak: number) => void>()

  private constructor(context: AudioContext, stream: MediaStream) {
    this.context = context
    this.stream = stream
    const track = stream.getAudioTracks()[0]!
    const settings = track.getSettings()
    this.label = track.label || 'Microphone'
    this.deviceId = settings.deviceId ?? 'default'
    this.reportedLatency = (settings as { latency?: number }).latency ?? 0.01
    this.stillProcessing = [
      settings.echoCancellation && 'echo cancellation',
      settings.noiseSuppression && 'noise suppression',
      settings.autoGainControl && 'automatic volume',
    ].filter((s): s is string => typeof s === 'string')
    track.addEventListener('ended', () => this.onLost?.())
    context.addEventListener('statechange', this.checkState)

    this.source = context.createMediaStreamSource(stream)
    this.node = new AudioWorkletNode(context, 'studio-recorder', { numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' })
    this.node.port.onmessage = ({ data }) => {
      if (data.type === 'level') {
        this.level = data.peak
        this.levelListeners.forEach((l) => l(data.peak))
      } else if (data.type === 'audio') this.listeners.onBlock?.(data)
      else if (data.type === 'gap') this.listeners.onGap?.()
      else if (data.type === 'done') this.listeners.onDone?.()
    }
    // The node outputs silence. Connecting it keeps the browser from putting it to sleep.
    this.source.connect(this.node).connect(context.destination)
  }

  static async open(deviceId?: string): Promise<MicInput> {
    if (!navigator.mediaDevices?.getUserMedia || !('AudioWorkletNode' in globalThis)) throw new InputError('unsupported')
    const context = await getAudioContext()
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          channelCount: { ideal: 1 },
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
    } catch (error) {
      const name = error instanceof DOMException ? error.name : ''
      const problem: InputProblem =
        name === 'NotAllowedError' || name === 'SecurityError' ? 'denied'
        : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing'
        : name === 'NotReadableError' || name === 'AbortError' ? 'busy' : 'failed'
      throw new InputError(problem, error)
    }
    return MicInput.fromStream(context, stream)
  }

  static async fromStream(context: AudioContext, stream: MediaStream): Promise<MicInput> {
    let ready = loaded.get(context)
    if (!ready) loaded.set(context, (ready = context.audioWorklet.addModule(workletUrl)))
    try {
      await ready
    } catch (error) {
      loaded.delete(context)
      stream.getTracks().forEach((t) => t.stop())
      throw new InputError('failed', error)
    }
    return new MicInput(context, stream)
  }

  private checkState = () => {
    if (this.context.state !== 'running') this.onLost?.()
  }

  onLevel(listener: (peak: number) => void) {
    this.levelListeners.add(listener)
    return () => void this.levelListeners.delete(listener)
  }

  /** Hands every block to a listener until the returned function is called. */
  listen(listeners: MicListeners): () => void {
    this.listeners = listeners
    this.start()
    return () => {
      if (this.listeners !== listeners) return
      this.listeners = {}
      this.stop()
    }
  }

  /** Starts copying samples, from an exact frame of the audio clock if one is given. */
  start(atFrame?: number) {
    this.node.port.postMessage({ type: 'start', atFrame })
  }
  pause() {
    this.node.port.postMessage({ type: 'pause' })
  }
  resume() {
    this.node.port.postMessage({ type: 'resume' })
  }
  stop() {
    this.node.port.postMessage({ type: 'stop' })
  }

  close() {
    this.onLost = null
    this.context.removeEventListener('statechange', this.checkState)
    this.source.disconnect()
    this.node.disconnect()
    this.node.port.onmessage = null
    this.stream.getTracks().forEach((t) => t.stop())
  }
}

/** The name of whatever the sound comes out of, as far as the browser will say. */
export async function outputName(): Promise<string> {
  const outs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput')
  return (outs.find((d) => d.deviceId === 'default') ?? outs[0])?.label || 'Speakers or headphones'
}

export async function listMicrophones(): Promise<{ id: string; label: string }[]> {
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices
    .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'communications')
    .map((d, i) => ({ id: d.deviceId, label: d.label || `Microphone ${i + 1}` }))
}
