import { inflateSync, strToU8, Zip, ZipDeflate, ZipPassThrough } from 'fflate'

/** Writes a zip piece by piece. Finished pieces become Blobs, which the browser can keep on disk. */
export class ZipWriter {
  private parts: BlobPart[] = []
  private loose = 0
  private error: Error | null = null
  private zip = new Zip((error, data) => {
    if (error) this.error = error
    else {
      this.parts.push(new Uint8Array(data))
      this.loose += data.length
      if (this.loose > 32 * 1024 * 1024) {
        this.parts = [new Blob(this.parts)]
        this.loose = 0
      }
    }
  })

  text(name: string, value: string) {
    const file = new ZipDeflate(name)
    this.zip.add(file)
    file.push(strToU8(value), true)
  }

  /** Sound is stored as it is, so it can be read back without unpacking everything. */
  async raw(name: string, pieces: AsyncIterable<Uint8Array>) {
    const file = new ZipPassThrough(name)
    this.zip.add(file)
    for await (const piece of pieces) file.push(piece)
    file.push(new Uint8Array(), true)
  }

  finish(): Blob {
    this.zip.end()
    if (this.error) throw this.error
    return new Blob(this.parts, { type: 'application/zip' })
  }
}

interface Entry {
  method: number
  packed: number
  size: number
  at: number
}

/** Reads a zip's table of contents, then only the files that are asked for. */
export class ZipReader {
  private readonly blob: Blob
  private readonly entries: Map<string, Entry>
  private constructor(blob: Blob, entries: Map<string, Entry>) {
    this.blob = blob
    this.entries = entries
  }

  /** Null when the file isn't a complete zip. */
  static async open(blob: Blob): Promise<ZipReader | null> {
    const tailAt = Math.max(0, blob.size - 66_000)
    const tail = new DataView(await blob.slice(tailAt).arrayBuffer())
    let end = tail.byteLength - 22
    while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--
    if (end < 0) return null
    const count = tail.getUint16(end + 10, true)
    const size = tail.getUint32(end + 12, true)
    const at = tail.getUint32(end + 16, true)
    if (at + size > tailAt + end) return null
    const table = new DataView(await blob.slice(at, at + size).arrayBuffer())
    const entries = new Map<string, Entry>()
    const decoder = new TextDecoder()
    for (let i = 0, p = 0; i < count; i++) {
      if (p + 46 > table.byteLength || table.getUint32(p, true) !== 0x02014b50) return null
      const nameLength = table.getUint16(p + 28, true)
      entries.set(decoder.decode(new Uint8Array(table.buffer, p + 46, nameLength)), {
        method: table.getUint16(p + 10, true), packed: table.getUint32(p + 20, true),
        size: table.getUint32(p + 24, true), at: table.getUint32(p + 42, true),
      })
      p += 46 + nameLength + table.getUint16(p + 30, true) + table.getUint16(p + 32, true)
    }
    return new ZipReader(blob, entries)
  }

  has(name: string) {
    return this.entries.has(name)
  }

  private async packed(entry: Entry): Promise<Blob | null> {
    const head = new DataView(await this.blob.slice(entry.at, entry.at + 30).arrayBuffer())
    if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) return null
    const start = entry.at + 30 + head.getUint16(26, true) + head.getUint16(28, true)
    const data = this.blob.slice(start, start + entry.packed)
    return data.size === entry.packed ? data : null
  }

  async text(name: string): Promise<string | null> {
    const entry = this.entries.get(name)
    const data = entry && (await this.packed(entry))
    if (!data) return null
    const bytes = new Uint8Array(await data.arrayBuffer())
    return new TextDecoder().decode(entry.method === 8 ? inflateSync(bytes) : bytes)
  }

  /** A stored (uncompressed) file, without loading it. */
  async raw(name: string): Promise<Blob | null> {
    const entry = this.entries.get(name)
    return entry?.method === 0 ? this.packed(entry) : null
  }
}
