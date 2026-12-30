const MAJOR = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const
const MINOR = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] as const

/** Stored form: "G" for G major, "Em" for E minor. */
export const MAJOR_KEYS: readonly string[] = MAJOR
export const MINOR_KEYS: readonly string[] = MINOR.map((k) => `${k}m`)

export const isKey = (key: string) => MAJOR_KEYS.includes(key) || MINOR_KEYS.includes(key)

export const keyName = (key: string) =>
  key.endsWith('m') ? `${key.slice(0, -1)} minor` : `${key} major`

/**
 * A capo raises everything you play. To sound in `sounding` with a capo on,
 * you play the shapes of a key that many semitones lower.
 */
export function shapeKey(sounding: string, capo: number): string {
  const list = sounding.endsWith('m') ? MINOR_KEYS : MAJOR_KEYS
  const at = list.indexOf(sounding)
  if (at < 0) throw new Error(`Unknown key: ${sounding}`)
  return list[(((at - capo) % 12) + 12) % 12]!
}
