import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useSyncExternalStore } from 'react'
import { backupIsOverdue } from './backup'
import { getDraft } from './drafts'
import { getBeginnerMode, getLastBackupAt } from './settings'
import { listSnapshots } from './snapshots'
import { getSong, listRemovedSections, listSections, listSongs, listTrashedSongs, recentlyOpened, searchSongs } from './songs'

// Each returns undefined while loading. useSong returns null when there is no such song.
export const useSong = (id: string) => useLiveQuery(() => getSong(id), [id])
export const useSongs = () => useLiveQuery(listSongs)
export const useSongSearch = (text: string) => useLiveQuery(() => searchSongs(text), [text])
export const useRecentSongs = (limit: number) => useLiveQuery(() => recentlyOpened(limit), [limit])
export const useTrashedSongs = () => useLiveQuery(listTrashedSongs)
export const useSections = (songId: string) => useLiveQuery(() => listSections(songId), [songId])
export const useRemovedSections = (songId: string) => useLiveQuery(() => listRemovedSections(songId), [songId])
export const useSnapshots = (songId: string) => useLiveQuery(() => listSnapshots(songId), [songId])
export const useLastBackupAt = () => useLiveQuery(getLastBackupAt)
export const useBackupOverdue = () => useLiveQuery(() => backupIsOverdue()) ?? false
export const useBeginnerMode = () => useLiveQuery(getBeginnerMode) ?? true

/** Text that saves itself. `key` must be unique to one field of one record. */
export function useDraft(key: string, stored: string, save: (value: string) => Promise<unknown>) {
  const draft = getDraft(key, stored, save)
  const value = useSyncExternalStore(draft.subscribe, draft.getValue)
  useEffect(() => draft.receive(stored), [draft, stored])
  useEffect(() => () => void draft.flush(), [draft])
  return { value, onChange: (v: string) => draft.type(v), onBlur: () => void draft.flush() }
}
