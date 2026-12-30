export interface StorageStatus {
  usedBytes: number | null
  quotaBytes: number | null
  protected: boolean
}

/** Asks the browser not to clear our data when the disk runs low. It decides without a prompt. */
export async function requestProtection(): Promise<boolean> {
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist())
  } catch {
    return false
  }
}

export async function getStorageStatus(): Promise<StorageStatus> {
  try {
    const [estimate, persisted] = await Promise.all([navigator.storage.estimate(), navigator.storage.persisted()])
    return { usedBytes: estimate.usage ?? null, quotaBytes: estimate.quota ?? null, protected: persisted }
  } catch {
    return { usedBytes: null, quotaBytes: null, protected: false }
  }
}
