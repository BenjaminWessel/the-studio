import { db } from './db'
import { addSection, createSong } from './songs'
import type { Idea } from './types'

export async function createIdea(text = ''): Promise<string> {
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.ideas.add({ id, text, createdAt: now, updatedAt: now, deletedAt: null, usedInSongId: null })
  return id
}

const change = async (id: string, changes: Partial<Idea>) => {
  if ((await db.ideas.update(id, { ...changes, updatedAt: Date.now() })) === 0) throw new Error('That idea no longer exists.')
}

export const getIdea = async (id: string) => (await db.ideas.get(id)) ?? null

export async function listIdeas(): Promise<Idea[]> {
  const all = await db.ideas.orderBy('updatedAt').reverse().toArray()
  return all.filter((i) => i.deletedAt === null)
}

export async function listTrashedIdeas(): Promise<Idea[]> {
  const all = await db.ideas.filter((i) => i.deletedAt !== null).toArray()
  return all.sort((a, b) => b.deletedAt! - a.deletedAt!)
}

export const updateIdea = (id: string, text: string) => change(id, { text })
export const trashIdea = (id: string) => change(id, { deletedAt: Date.now() })
export const untrashIdea = (id: string) => change(id, { deletedAt: null, usedInSongId: null })

/** Splits lines into blocks wherever there is a blank line. */
export const blocksOf = (text: string) =>
  text.split(/\n[^\S\n]*(?:\n[^\S\n]*)+/).map((b) => b.replace(/^\n+|\s+$/g, '')).filter((b) => b.trim())

/**
 * Moves an idea's words into a song, as new sections at the end. Without a songId it
 * starts a new song. The idea itself is kept in the trash, exactly as it was written.
 */
export async function moveIdeaToSong(id: string, options: { songId?: string; split: boolean }): Promise<string> {
  return db.transaction('rw', db.ideas, db.songs, db.sections, async () => {
    const idea = await db.ideas.get(id)
    if (!idea) throw new Error('That idea no longer exists.')
    const songId = options.songId ?? (await createSong('', []))
    const blocks = options.split ? blocksOf(idea.text) : [idea.text]
    for (const [i, block] of blocks.entries()) {
      await addSection(songId, blocks.length > 1 ? `Idea ${i + 1}` : 'Idea', block)
    }
    await change(id, { deletedAt: Date.now(), usedInSongId: songId })
    return songId
  })
}
