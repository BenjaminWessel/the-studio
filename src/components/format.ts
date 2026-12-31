import type { Song } from '../data/types'

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
export const formatDate = (t: number) => DATE.format(t)

export const songTitle = (s: Pick<Song, 'title'>) => s.title.trim() || 'Untitled song'

export const STATUS_NAMES: Record<Song['status'], string> = {
  idea: 'Idea', writing: 'Writing', developing: 'Developing', recording: 'Recording', finished: 'Finished',
}

/** 1:05 */
export function formatTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds + 0.001))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function formatBytes(n: number) {
  if (n < 1024 ** 2) return `${Math.max(1, Math.round(n / 1024))} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(1)} GB`
}
