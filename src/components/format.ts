import type { Song } from '../data/types'

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
export const formatDate = (t: number) => DATE.format(t)

export const songTitle = (s: Pick<Song, 'title'>) => s.title.trim() || 'Untitled song'

export const STATUS_NAMES: Record<Song['status'], string> = {
  idea: 'Idea', writing: 'Writing', developing: 'Developing', recording: 'Recording', finished: 'Finished',
}

export function formatBytes(n: number) {
  if (n < 1024 ** 2) return `${Math.max(1, Math.round(n / 1024))} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(1)} GB`
}
