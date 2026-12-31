import { db } from './db'
import { listSections, setSectionOrder, updateSong } from './songs'
import type { Structure } from './types'

export async function listStructures(songId: string): Promise<Structure[]> {
  const all = await db.structures.where({ songId }).toArray()
  return all.sort((a, b) => a.createdAt - b.createdAt)
}

const item = (sectionId: string) => ({ id: crypto.randomUUID(), sectionId })

/** Saves the song's current order under a name, ready to be changed. */
export async function saveStructure(songId: string, name: string): Promise<string> {
  return db.transaction('rw', db.structures, db.songs, db.sections, async () => {
    const now = Date.now()
    const id = crypto.randomUUID()
    const items = (await listSections(songId)).map((s) => item(s.id))
    await db.structures.add({ id, songId, name: name.trim() || 'Untitled order', items, createdAt: now, updatedAt: now })
    await updateSong(songId, {})
    return id
  })
}

/** Changes a saved order from its latest stored form, so quick clicks can't undo each other. */
async function change(id: string, edit: (s: Structure) => Partial<Structure>) {
  await db.transaction('rw', db.structures, db.songs, async () => {
    const structure = await db.structures.get(id)
    if (!structure) throw new Error('That order no longer exists.')
    await db.structures.update(id, { ...edit(structure), updatedAt: Date.now() })
    await updateSong(structure.songId, {})
  })
}

export const renameStructure = (id: string, name: string) => change(id, () => ({ name }))

export const addToStructure = (id: string, sectionId: string) =>
  change(id, (s) => ({ items: [...s.items, item(sectionId)] }))

export const leaveOutOfStructure = (id: string, itemId: string) =>
  change(id, (s) => ({ items: s.items.filter((i) => i.id !== itemId) }))

/** `itemIds` is the new order. Anything it doesn't mention keeps its place at the end. */
export const reorderStructure = (id: string, itemIds: string[]) =>
  change(id, (s) => {
    const moved = itemIds.flatMap((i) => s.items.find((x) => x.id === i) ?? [])
    return { items: [...moved, ...s.items.filter((x) => !itemIds.includes(x.id))] }
  })

/** A saved order holds no lyrics, so deleting one loses nothing that was written. */
export async function deleteStructure(id: string): Promise<Structure> {
  return db.transaction('rw', db.structures, db.songs, async () => {
    const structure = await db.structures.get(id)
    if (!structure) throw new Error('That order no longer exists.')
    await db.structures.delete(id)
    await updateSong(structure.songId, {})
    return structure
  })
}

export async function undeleteStructure(structure: Structure) {
  await db.transaction('rw', db.structures, db.songs, async () => {
    await db.structures.add(structure)
    await updateSong(structure.songId, {})
  })
}

/** Uses a saved order for the song itself. Repeats count once, and sections it leaves out go last. */
export async function applyStructure(id: string) {
  const structure = await db.structures.get(id)
  if (!structure) throw new Error('That order no longer exists.')
  await setSectionOrder(structure.songId, structure.items.map((i) => i.sectionId))
}
