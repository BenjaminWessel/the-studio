import { db } from './db'

export const getSetting = async <T>(key: string, fallback: T): Promise<T> => {
  const row = await db.settings.get(key)
  return row ? (row.value as T) : fallback
}

export const setSetting = async (key: string, value: unknown) => {
  await db.settings.put({ key, value })
}

export const getBeginnerMode = () => getSetting('beginnerMode', true)
export const setBeginnerMode = (on: boolean) => setSetting('beginnerMode', on)
export const getLastBackupAt = () => getSetting<number | null>('lastBackupAt', null)
