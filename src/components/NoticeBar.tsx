import { dismissNotice, useNotice } from './notices'

export function NoticeBar() {
  const notice = useNotice((s) => s.notice)
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-4">
      {notice && (
        <div className="pointer-events-auto flex max-w-xl flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-edge bg-raised py-2 pr-2 pl-4 shadow-xl">
          <span>{notice.text}</span>
          {notice.action && (
            <button type="button" className="btn btn-quiet text-amber!" onClick={() => { notice.action!.run(); dismissNotice() }}>
              {notice.action.label}
            </button>
          )}
          <button type="button" className="btn btn-quiet" onClick={dismissNotice}>Close</button>
        </div>
      )}
    </div>
  )
}
