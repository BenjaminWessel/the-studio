import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Draft, flushDrafts, getDraft, useSaveState } from '../src/data/drafts'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('waits for a pause, then saves the latest words once', async () => {
  const save = vi.fn(async () => {})
  const d = new Draft('', save)
  d.type('a')
  d.type('ab')
  expect(save).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(500)
  expect(save.mock.calls).toEqual([['ab']])
  expect(d.unsaved).toBe(false)
})

test('words typed during a slow save are saved too', async () => {
  const written: string[] = []
  const d = new Draft('', async (v) => {
    await new Promise((r) => setTimeout(r, 1000))
    written.push(v)
  })
  d.type('one')
  const done = d.flush()
  d.type('one two')
  await vi.advanceTimersByTimeAsync(3000)
  expect(await done).toBe(true)
  expect(written).toEqual(['one', 'one two'])
})

test('late echoes from the database never undo typing, but real outside changes arrive', async () => {
  const d = new Draft('', async () => {})
  d.subscribe(() => {})
  d.type('a')
  await d.flush()
  d.type('ab')
  await d.flush()
  d.receive('a')
  expect(d.getValue()).toBe('ab')
  d.receive('ab')
  d.receive('restored')
  expect(d.getValue()).toBe('restored')
  d.receive('a')
  expect(d.getValue()).toBe('a')
})

test('a failed save says so, keeps the words, and can be retried', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  let broken = true
  const saved: string[] = []
  const d = getDraft('t', '', async (v) => {
    if (broken) throw new Error('disk full')
    saved.push(v)
  })
  d.type('precious')
  expect(useSaveState.getState().state).toBe('saving')
  expect(await flushDrafts()).toBe(false)
  expect(useSaveState.getState().state).toBe('error')
  d.receive('')
  expect(d.getValue()).toBe('precious')
  broken = false
  expect(await flushDrafts()).toBe(true)
  expect(saved).toEqual(['precious'])
  expect(useSaveState.getState().state).toBe('saved')
})

test('undo steps back through bursts of typing, and redo returns', async () => {
  const saved: string[] = []
  const d = new Draft('start', async (v) => { saved.push(v) })
  for (const v of ['start ', 'start a']) d.type(v)
  await vi.advanceTimersByTimeAsync(2000)
  d.type('start a!')
  d.undo()
  expect(d.getValue()).toBe('start a')
  d.undo()
  expect(d.getValue()).toBe('start')
  expect(d.canUndo).toBe(false)
  await d.flush()
  expect(saved.at(-1)).toBe('start')
  d.redo()
  d.redo()
  expect(d.getValue()).toBe('start a!')
  d.undo()
  d.type('other')
  expect(d.canRedo).toBe(false)
})

test('undo never reaches back across a restored version', () => {
  const d = new Draft('old', async () => {})
  d.receive('restored')
  expect(d.canUndo).toBe(false)
})
