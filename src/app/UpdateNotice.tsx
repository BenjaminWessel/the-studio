import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { flushDrafts } from '../data/drafts'

/** New versions wait for the user, so an update can never interrupt writing. */
export function UpdateNotice() {
  const [update, setUpdate] = useState<(() => void) | null>(null)
  useEffect(() => {
    const apply = registerSW({
      onNeedRefresh: () =>
        setUpdate(() => async () => {
          if (await flushDrafts()) await apply(true)
        }),
    })
  }, [])
  if (!update) return null
  return (
    <div role="status" className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-raised px-4 py-3">
      <span>A new version of The Studio is ready. Your songs stay as they are.</span>
      <button type="button" className="btn" onClick={update}>Update now</button>
    </div>
  )
}
