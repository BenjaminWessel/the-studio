import { useId, useRef, useState, type ReactNode } from 'react'
import { GLOSSARY, type TermId } from '../content/glossary'
import { useBeginnerMode } from '../data/hooks'

/** A music word. In Beginner Mode it can be hovered, focused or tapped for its meaning. */
export function Term({ id, children }: { id: TermId; children?: ReactNode }) {
  const beginner = useBeginnerMode()
  const tipId = useId()
  const button = useRef<HTMLButtonElement>(null)
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  const label = children ?? GLOSSARY[id].name
  if (!beginner) return <>{label}</>

  const show = () => {
    const box = button.current!.getBoundingClientRect()
    setAt({ left: Math.max(12, Math.min(box.left, window.innerWidth - 300)), top: box.bottom + 8 })
  }
  const hide = () => setAt(null)
  return (
    <>
      <button
        ref={button} type="button" aria-describedby={at ? tipId : undefined}
        className="cursor-help underline decoration-amber decoration-dotted decoration-2 underline-offset-4"
        onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onClick={show}
        onKeyDown={(e) => e.key === 'Escape' && hide()}
      >
        {label}
      </button>
      {at && (
        <span
          role="tooltip" id={tipId} style={at}
          className="fixed z-50 w-72 rounded-lg border border-edge bg-raised p-3 text-left font-sans text-sm font-normal text-cream shadow-xl"
        >
          {GLOSSARY[id].text}
        </span>
      )}
    </>
  )
}
