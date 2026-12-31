import { db } from './db'
import type { Progress } from './types'

const change = (id: string, edit: (p: Progress) => Partial<Progress>) =>
  db.transaction('rw', db.progress, async () => {
    const now: Progress = (await db.progress.get(id)) ?? { id, doneAt: null, tries: 0, right: 0, updatedAt: 0 }
    await db.progress.put({ ...now, ...edit(now), updatedAt: Date.now() })
  })

/** Keeps the first date something was finished, so marking it again changes nothing. */
export const markDone = (id: string, done = true) => change(id, (p) => ({ doneAt: done ? (p.doneAt ?? Date.now()) : null }))
export const recordAnswer = (id: string, right: boolean) => change(id, (p) => ({ tries: p.tries + 1, right: p.right + (right ? 1 : 0) }))
export const listProgress = async () => new Map((await db.progress.toArray()).map((p) => [p.id, p]))
