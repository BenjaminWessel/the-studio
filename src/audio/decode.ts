export type ImportProblem = 'midi' | 'too-long' | 'unreadable' | 'empty' | 'too-big'
export class ImportError extends Error {
  readonly problem: ImportProblem
  constructor(problem: ImportProblem) {
    super(problem)
    this.problem = problem
  }
}

/** Twenty minutes of stereo is close to half a gigabyte in memory once it's unpacked. */
export const LONGEST_IMPORT = 20 * 60
const BIGGEST_IMPORT = 700 * 1024 * 1024

/** A WAV file says how it was sampled. Reading it at that rate leaves every sample untouched. */
export function wavRate(head: Uint8Array): number | null {
  if (head.length < 28) return null
  const v = new DataView(head.buffer, head.byteOffset, head.byteLength)
  const text = (at: number) => String.fromCharCode(...head.subarray(at, at + 4))
  if (text(0) !== 'RIFF' || text(8) !== 'WAVE') return null
  for (let at = 12; at + 16 <= head.length; at += 8 + v.getUint32(at + 4, true) + (v.getUint32(at + 4, true) % 2)) {
    if (text(at) !== 'fmt ') continue
    const rate = v.getUint32(at + 12, true)
    return rate >= 8000 && rate <= 192000 ? rate : null
  }
  return null
}

/** How long the browser thinks a file is, before unpacking all of it. Null if it can't say. */
function lengthOf(file: Blob): Promise<number | null> {
  return new Promise((done) => {
    const url = URL.createObjectURL(file)
    const audio = new Audio()
    const finish = (seconds: number | null) => {
      clearTimeout(timer)
      URL.revokeObjectURL(url)
      done(seconds)
    }
    const timer = setTimeout(() => finish(null), 5000)
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : null)
    audio.onerror = () => finish(null)
    audio.src = url
  })
}

/** Turns a sound file into samples, or says plainly why it can't. */
export async function decodeFile(file: Blob): Promise<{ channels: Float32Array[]; sampleRate: number }> {
  if (file.size === 0) throw new ImportError('empty')
  if (file.size > BIGGEST_IMPORT) throw new ImportError('too-big')
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer())
  if (String.fromCharCode(...head.subarray(0, 4)) === 'MThd') throw new ImportError('midi')
  if (((await lengthOf(file)) ?? 0) > LONGEST_IMPORT) throw new ImportError('too-long')
  const sampleRate = wavRate(head) ?? 48000
  let sound: AudioBuffer
  try {
    sound = await new OfflineAudioContext(1, 1, sampleRate).decodeAudioData(await file.arrayBuffer())
  } catch {
    throw new ImportError('unreadable')
  }
  if (sound.length === 0) throw new ImportError('empty')
  if (sound.duration > LONGEST_IMPORT) throw new ImportError('too-long')
  const left = sound.getChannelData(0)
  if (sound.numberOfChannels === 1) return { channels: [left], sampleRate }
  const right = sound.getChannelData(1)
  // Many "stereo" files hold the same thing twice. One copy is enough.
  return { channels: left.every((x, i) => x === right[i]) ? [left] : [left, right], sampleRate }
}
