import { midiOf } from '../music/notes'
import { TUNINGS, type Tuning } from '../music/tunings'
import { db } from './db'
import type { CustomTuning } from './types'

export interface AnyTuning extends Tuning {
  custom?: boolean
  /** Deleted, but songs that use it still know its notes. */
  gone?: boolean
}

export async function listAllTunings(): Promise<AnyTuning[]> {
  const own = (await db.tunings.toArray()).sort((a, b) => a.createdAt - b.createdAt)
  return [...TUNINGS, ...own.map((t) => ({ id: t.id, name: t.name || 'My tuning', notes: t.notes, custom: true, gone: t.deletedAt !== null }))]
}

/** The notes never change once saved, so chords made for a tuning stay right. Make another to try something else. */
export async function createTuning(name: string, notes: string[]): Promise<string> {
  if (notes.length !== 6 || notes.some((n) => !Number.isFinite(midiOf(n)))) throw new Error('A tuning needs six notes.')
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.tunings.add({ id, name: name.trim() || 'My tuning', notes, createdAt: now, updatedAt: now, deletedAt: null })
  return id
}
const change = async (id: string, changes: Partial<CustomTuning>) => {
  if ((await db.tunings.update(id, { ...changes, updatedAt: Date.now() })) === 0) throw new Error('That tuning no longer exists.')
}
export const trashTuning = (id: string) => change(id, { deletedAt: Date.now() })
export const untrashTuning = (id: string) => change(id, { deletedAt: null })
