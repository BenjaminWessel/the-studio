import { useEffect, useId, useRef, type ReactNode } from 'react'

export function Dialog({ title, onClose, children, wide }: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      className={`m-auto max-h-[85vh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-line bg-panel p-6 text-cream ${wide ? 'max-w-2xl' : 'max-w-md'}`}
    >
      <h2 id={titleId} className="mb-3 text-2xl">{title}</h2>
      {children}
    </dialog>
  )
}

export function ConfirmDialog({ title, children, confirm, onConfirm, onClose }: {
  title: string
  children: ReactNode
  confirm: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="text-dust">{children}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-main" onClick={() => { onConfirm(); onClose() }}>{confirm}</button>
      </div>
    </Dialog>
  )
}
