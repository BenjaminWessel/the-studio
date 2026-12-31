import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useSyncExternalStore } from 'react'
import { TUNINGS } from '../music/tunings'
import { getActivity } from './activity'
import { backupIsOverdue } from './backup'
import { getDraft } from './drafts'
import { getBeginnerMode, getLastBackupAt, getSetting } from './settings'
import { getIdea, listIdeas, listTrashedIdeas } from './ideas'
import { listLibrary } from './library'
import { listProgress } from './progress'
import { getProgression, listProgressions, listSongProgressions, listTrashedProgressions } from './progressions'
import { listSnapshots } from './snapshots'
import { getSong, listRemovedSections, listSections, listSongs, listTrashedSongs, recentlyOpened, searchSongs } from './songs'
import { listAllTunings, type AnyTuning } from './tunings'
import { listTracks } from './tracks'
import { listStructures } from './structures'
import { getTake, listInterruptedTakes, listSongTakes, listTakes, listTrashedTakes } from './takes'

// Each returns undefined while loading. useSong returns null when there is no such song.
export const useSong = (id: string) => useLiveQuery(() => getSong(id), [id])
export const useSongs = () => useLiveQuery(listSongs)
export const useSongSearch = (text: string) => useLiveQuery(() => searchSongs(text), [text])
export const useRecentSongs = (limit: number) => useLiveQuery(() => recentlyOpened(limit), [limit])
export const useTrashedSongs = () => useLiveQuery(listTrashedSongs)
export const useSections = (songId: string) => useLiveQuery(() => listSections(songId), [songId])
export const useRemovedSections = (songId: string) => useLiveQuery(() => listRemovedSections(songId), [songId])
export const useSnapshots = (songId: string) => useLiveQuery(() => listSnapshots(songId), [songId])
export const useIdea = (id: string) => useLiveQuery(() => getIdea(id), [id])
export const useIdeas = () => useLiveQuery(listIdeas)
export const useTrashedIdeas = () => useLiveQuery(listTrashedIdeas)
export const useStructures = (songId: string) => useLiveQuery(() => listStructures(songId), [songId])
export const useTracks = (songId: string) => useLiveQuery(() => listTracks(songId), [songId])
export const useProgression = (id: string | null) => useLiveQuery(() => (id ? getProgression(id) : null), [id])
export const useProgressions = () => useLiveQuery(listProgressions)
export const useSongProgressions = (songId: string) => useLiveQuery(() => listSongProgressions(songId), [songId])
export const useTrashedProgressions = () => useLiveQuery(listTrashedProgressions)
export const useSetting = <T,>(key: string, fallback: T): T => useLiveQuery(() => getSetting(key, fallback), [key]) ?? fallback
export const useTake = (id: string | null) => useLiveQuery(() => (id ? getTake(id) : null), [id])
export const useTakes = () => useLiveQuery(listTakes)
export const useSongTakes = (songId: string) => useLiveQuery(() => listSongTakes(songId), [songId])
export const useTrashedTakes = () => useLiveQuery(listTrashedTakes)
export const useInterruptedTakes = () => useLiveQuery(listInterruptedTakes)
export const useActivity = () => useLiveQuery(getActivity)
export const useLibrary = () => useLiveQuery(listLibrary)
/** Lessons and exercises by id, such as `theory:notes`. */
export const useProgress = () => useLiveQuery(listProgress)
export const useLastBackupAt = () => useLiveQuery(getLastBackupAt)
export const useBackupOverdue = () => useLiveQuery(() => backupIsOverdue()) ?? false
export const useBeginnerMode = () => useLiveQuery(getBeginnerMode) ?? true

/** Text that saves itself. `key` must be unique to one field of one record. */
export function useDraft(key: string, stored: string, save: (value: string) => Promise<unknown>) {
  const draft = getDraft(key, stored, save)
  const value = useSyncExternalStore(draft.subscribe, draft.getValue)
  useEffect(() => draft.receive(stored), [draft, stored])
  useEffect(() => () => void draft.flush(), [draft])
  return { value, draft, onChange: (v: string) => draft.type(v), onBlur: () => void draft.flush() }
}

/** Every tuning, built in and custom. Deleted ones are marked, because songs may still use them. */
export const useTunings = (): readonly AnyTuning[] => useLiveQuery(listAllTunings) ?? TUNINGS
