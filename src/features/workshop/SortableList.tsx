import { useEffect, useRef, useState, type ReactNode } from 'react'

export interface SortableItem {
  id: string
  label: string
  detail: ReactNode
  actions?: ReactNode
}

/** A list to reorder by dragging, or with the Up and Down buttons. */
export function SortableList({ label, items, onReorder }: {
  label: string
  items: SortableItem[]
  onReorder: (ids: string[]) => void
}) {
  const [dragging, setDragging] = useState<string | null>(null)
  /** The gap the dragged item would land in: 0 is before the first item. */
  const [gap, setGap] = useState<number | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const refocus = useRef<string | null>(null)
  const ids = items.map((i) => i.id)

  // Moving a row can drop keyboard focus, so give it back to the button that was pressed.
  useEffect(() => {
    if (!refocus.current) return
    const [id, way] = refocus.current.split('|')
    refocus.current = null
    const row = list.current?.querySelector(`[data-id="${id}"]`)
    const button = row?.querySelector<HTMLButtonElement>(`[data-way="${way}"]:enabled`) ?? row?.querySelector<HTMLButtonElement>('[data-way]:enabled')
    button?.focus()
  }, [items])

  const moveTo = (id: string, to: number) => {
    const from = ids.indexOf(id)
    const next = ids.filter((x) => x !== id)
    next.splice(to > from ? to - 1 : to, 0, id)
    if (next.join() !== ids.join()) onReorder(next)
  }
  const press = (id: string, way: 'up' | 'down') => {
    refocus.current = `${id}|${way}`
    const at = ids.indexOf(id)
    moveTo(id, way === 'up' ? at - 1 : at + 2)
  }
  const stop = () => {
    setDragging(null)
    setGap(null)
  }
  return (
    <ol ref={list} aria-label={label} onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setGap(null)}>
      {items.map((item, i) => (
        <li
          key={item.id} data-id={item.id} draggable
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', item.label)
            setDragging(item.id)
          }}
          onDragEnd={stop}
          onDragOver={(e) => {
            if (!dragging) return
            e.preventDefault()
            const box = e.currentTarget.getBoundingClientRect()
            setGap(e.clientY < box.top + box.height / 2 ? i : i + 1)
          }}
          onDrop={(e) => {
            e.preventDefault()
            if (dragging && gap !== null) moveTo(dragging, gap)
            stop()
          }}
          className={`border-y-2 py-1 ${gap === i && dragging ? 'border-t-amber' : 'border-t-transparent'} ${
            gap === items.length && i === items.length - 1 && dragging ? 'border-b-amber' : 'border-b-transparent'
          } ${dragging === item.id ? 'opacity-40' : ''}`}
        >
          <div className="panel flex cursor-grab flex-wrap items-center gap-x-2 px-4 py-2">
            <div className="min-w-32 flex-1">
              <p className="font-display text-xl font-semibold text-amber">{item.label}</p>
              <p className="truncate text-sm text-dust">{item.detail}</p>
            </div>
            <button type="button" data-way="up" className="btn btn-quiet" disabled={i === 0} aria-label={`Move ${item.label} up`} onClick={() => press(item.id, 'up')}>Up</button>
            <button type="button" data-way="down" className="btn btn-quiet" disabled={i === items.length - 1} aria-label={`Move ${item.label} down`} onClick={() => press(item.id, 'down')}>Down</button>
            {item.actions}
          </div>
        </li>
      ))}
    </ol>
  )
}
