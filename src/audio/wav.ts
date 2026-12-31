/** WAV writing and reading. Exports are 24-bit. Backups use 32-bit float, which changes nothing. */
export type WavFormat = 'pcm24' | 'float32'

const HEADER = 44

export function wavHeader(format: WavFormat, channels: number, sampleRate: number, frames: number): ArrayBuffer {
  const bytes = format === 'pcm24' ? 3 : 4
  const size = frames * channels * bytes
  const v = new DataView(new ArrayBuffer(HEADER))
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  v.setUint32(4, HEADER - 8 + size + (size % 2), true)
  text(8, 'WAVEfmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, format === 'pcm24' ? 1 : 3, true)
  v.setUint16(22, channels, true)
  v.setUint32(24, sampleRate, true)
  v.setUint32(28, sampleRate * channels * bytes, true)
  v.setUint16(32, channels * bytes, true)
  v.setUint16(34, bytes * 8, true)
  text(36, 'data')
  v.setUint32(40, size, true)
  return v.buffer
}

/** Interleaves channels into 24-bit samples. */
export function toPcm24(channels: Float32Array[]): Uint8Array<ArrayBuffer> {
  const frames = channels[0]?.length ?? 0
  const out = new Uint8Array(frames * channels.length * 3)
  let at = 0
  for (let i = 0; i < frames; i++) {
    for (const c of channels) {
      const n = Math.max(-8388608, Math.min(8388607, Math.round(c[i]! * 8388608)))
      out[at++] = n & 255
      out[at++] = (n >> 8) & 255
      out[at++] = (n >> 16) & 255
    }
  }
  return out
}

/** Builds a file from pieces, so a long recording never has to be in memory twice. */
export function wavBlob(channels: Float32Array[], sampleRate: number): Blob {
  const frames = channels[0]?.length ?? 0
  const parts: BlobPart[] = [wavHeader('pcm24', channels.length, sampleRate, frames)]
  const step = 1 << 18
  for (let i = 0; i < frames; i += step) parts.push(toPcm24(channels.map((c) => c.subarray(i, i + step))))
  if ((frames * channels.length * 3) % 2) parts.push(new Uint8Array(1))
  return new Blob(parts, { type: 'audio/wav' })
}

/** Reads the header of a 32-bit float WAV that this app wrote into a backup. */
export function readFloatWavHeader(bytes: Uint8Array): { sampleRate: number; channels: number; frames: number; dataAt: number } | null {
  if (bytes.length < HEADER) return null
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const text = (at: number, n: number) => String.fromCharCode(...bytes.subarray(at, at + n))
  if (text(0, 4) !== 'RIFF' || text(8, 8) !== 'WAVEfmt ' || text(36, 4) !== 'data') return null
  if (v.getUint16(20, true) !== 3 || v.getUint16(34, true) !== 32) return null
  const channels = v.getUint16(22, true)
  if (channels !== 1 && channels !== 2) return null
  return { sampleRate: v.getUint32(24, true), channels, frames: v.getUint32(40, true) / 4 / channels, dataAt: HEADER }
}
