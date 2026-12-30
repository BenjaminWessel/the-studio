import { flushDrafts, useSaveState } from '../data/drafts'

export function SaveStatus() {
  const state = useSaveState((s) => s.state)
  if (state === 'error') {
    return (
      <span role="alert" className="flex flex-wrap items-center gap-2 text-alarm">
        Not saved. Keep this page open.
        <button type="button" className="btn" onClick={() => void flushDrafts()}>Try saving again</button>
      </span>
    )
  }
  return (
    <span aria-live="polite" className="text-sm text-dust">
      {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : 'Changes save by themselves'}
    </span>
  )
}
