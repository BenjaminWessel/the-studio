import { create } from 'zustand'

/**
 * Text being typed lives here until it is safely in the database. Drafts sit outside
 * the components so that leaving a page, or a failed save, can never drop words.
 */
export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export const useSaveState = create<{ state: SaveState }>(() => ({ state: 'idle' }))

const SAVE_DELAY = 400
const UNDO_PAUSE = 800
const UNDO_STEPS = 300
const drafts = new Map<string, Draft>()
let activeWrites = 0
let failedWrite = false
let everSaved = false

function publish() {
  const all = [...drafts.values()]
  const state: SaveState =
    failedWrite || all.some((d) => d.failed) ? 'error'
    : activeWrites > 0 || all.some((d) => d.unsaved) ? 'saving'
    : everSaved ? 'saved' : 'idle'
  if (useSaveState.getState().state !== state) useSaveState.setState({ state })
}

export class Draft {
  failed = false
  private value: string
  private dirty = false
  private running: Promise<boolean> | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  /** Values we wrote ourselves and expect to hear back from the database. */
  private echoes: string[] = []
  private past: string[] = []
  private future: string[] = []
  private lastTyped = 0
  private listeners = new Set<() => void>()
  private save: (value: string) => Promise<unknown>

  constructor(initial: string, save: (value: string) => Promise<unknown>) {
    this.value = initial
    this.save = save
  }

  get unsaved() {
    return this.dirty || this.running !== null
  }

  getValue = () => this.value

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private set(value: string) {
    this.value = value
    this.listeners.forEach((l) => l())
  }

  get canUndo() {
    return this.past.length > 0
  }

  get canRedo() {
    return this.future.length > 0
  }

  type(value: string) {
    // One undo step per burst of typing, or per line, paste or large cut.
    const now = Date.now()
    const big = Math.abs(value.length - this.value.length) > 1 || value.length > this.value.length && value.split('\n').length > this.value.split('\n').length
    if (big || now - this.lastTyped > UNDO_PAUSE || this.past.length === 0) this.past.push(this.value)
    if (this.past.length > UNDO_STEPS) this.past.shift()
    this.lastTyped = big ? 0 : now
    this.future = []
    this.change(value)
  }

  undo() {
    const value = this.past.pop()
    if (value === undefined) return
    this.future.push(this.value)
    this.lastTyped = 0
    this.change(value)
  }

  redo() {
    const value = this.future.pop()
    if (value === undefined) return
    this.past.push(this.value)
    this.lastTyped = 0
    this.change(value)
  }

  private change(value: string) {
    this.dirty = true
    this.set(value)
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush(), SAVE_DELAY)
    publish()
  }

  /** The database has a value. Take it unless it is our own echo or there are newer words here. */
  receive(stored: string) {
    const echo = this.echoes.indexOf(stored)
    if (echo >= 0) {
      this.echoes.splice(0, echo + 1)
      return
    }
    if (this.unsaved || stored === this.value) return
    this.echoes = []
    // Undoing across a change made elsewhere would silently wipe it out.
    this.past = []
    this.future = []
    this.set(stored)
  }

  flush(): Promise<boolean> {
    clearTimeout(this.timer)
    this.running ??= this.run().finally(() => {
      this.running = null
      if (this.listeners.size === 0) this.echoes = []
      publish()
    })
    return this.running
  }

  private async run(): Promise<boolean> {
    while (this.dirty) {
      const value = this.value
      this.dirty = false
      this.echoes.push(value)
      try {
        await this.save(value)
        this.failed = false
        everSaved = true
      } catch (error) {
        console.error('Could not save', error)
        this.echoes = this.echoes.filter((e) => e !== value)
        this.dirty = true
        this.failed = true
        return false
      }
    }
    return true
  }
}

export function getDraft(key: string, initial: string, save: (value: string) => Promise<unknown>): Draft {
  let draft = drafts.get(key)
  if (!draft) {
    draft = new Draft(initial, save)
    drafts.set(key, draft)
  }
  return draft
}

/** Saves everything typed so far. False means something could not be saved. */
export async function flushDrafts(): Promise<boolean> {
  const results = await Promise.all([...drafts.values()].map((d) => d.flush()))
  return results.every(Boolean)
}

export const hasUnsavedText = () => [...drafts.values()].some((d) => d.unsaved)

/** For changes made with a click rather than typing, so they show in the same save status. */
export async function trackWrite<T>(write: () => Promise<T>): Promise<T> {
  activeWrites++
  publish()
  try {
    const result = await write()
    failedWrite = false
    everSaved = true
    return result
  } catch (error) {
    failedWrite = true
    throw error
  } finally {
    activeWrites--
    publish()
  }
}
