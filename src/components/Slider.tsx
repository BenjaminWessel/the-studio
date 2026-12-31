import { useEffect, useRef, useState } from 'react'

/** Moves right away and saves a moment after you let go. */
export function Slider({ label, value, min, max, step, words, onLive, onSave }: {
  label: string
  value: number
  min: number
  max: number
  step: number
  words: (v: number) => string
  onLive: (v: number) => void
  onSave: (v: number) => void
}) {
  const [held, setHeld] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pending = useRef<(() => void) | null>(null)
  useEffect(() => () => pending.current?.(), [])
  const shown = held ?? value
  const move = (v: number) => {
    setHeld(v)
    onLive(v)
    clearTimeout(timer.current)
    pending.current = () => {
      clearTimeout(timer.current)
      pending.current = null
      onSave(v)
      setTimeout(() => setHeld(null), 300)
    }
    timer.current = setTimeout(pending.current, 250)
  }
  return (
    <label className="flex min-w-52 flex-col text-sm">
      <span className="flex justify-between text-dust"><span>{label}</span><span>{words(shown)}</span></span>
      <input type="range" aria-label={label} aria-valuetext={words(shown)} className="w-full accent-amber" min={min} max={max} step={step} value={shown} onChange={(e) => move(Number(e.target.value))} />
    </label>
  )
}
