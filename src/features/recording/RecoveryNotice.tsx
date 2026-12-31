import { attempt, notify } from '../../components/notices'
import { formatDate } from '../../components/format'
import { useInterruptedTakes } from '../../data/hooks'
import { settleTake, trashTake } from '../../data/takes'

/** Offers back a take that was cut off when the studio closed. */
export function RecoveryNotice() {
  const cut = useInterruptedTakes()
  if (!cut?.length) return null
  return (
    <div role="alert" className="mb-6 rounded-lg bg-raised px-4 py-3">
      {cut.map((t) => (
        <div key={t.id} className="flex flex-wrap items-center justify-between gap-3">
          <span>The studio closed while you were recording “{t.name}” ({formatDate(t.createdAt)}). What you’d recorded is still here.</span>
          <span className="flex gap-2">
            <button
              type="button" className="btn btn-main"
              onClick={() => void attempt('Recovering the recording', async () => {
                await settleTake(t.id)
                notify(`“${t.name}” is saved with your recordings.`)
              })}
            >
              Keep it
            </button>
            <button
              type="button" className="btn"
              onClick={() => void attempt('Moving it to the trash', async () => {
                if (await settleTake(t.id)) await trashTake(t.id)
              })}
            >
              Move to trash
            </button>
          </span>
        </div>
      ))}
    </div>
  )
}
