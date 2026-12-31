import { decodeFile } from '../audio/decode'
import { storeSound } from '../data/takes'
import type { TakeKind } from '../data/types'

/** Adds a sound file from the computer to the library, and to a song if one is given. */
export async function importSound(file: File, info: { kind: TakeKind; songId: string | null }): Promise<string> {
  const { channels, sampleRate } = await decodeFile(file)
  return storeSound({ ...info, sampleRate, device: 'Imported file', origin: 'imported', name: file.name.replace(/\.[^.]+$/, '') || 'Imported sound' }, channels)
}
