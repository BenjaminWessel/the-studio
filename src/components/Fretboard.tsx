import { useRef, useState, type KeyboardEvent } from 'react'
import { midiOf, noteName } from '../music/notes'
import type { Tuning } from '../music/tunings'

export interface FretMark {
  label: string
  strong: boolean
}

const DOTS = new Set([3, 5, 7, 9])

/**
 * A neck you can play. It's drawn as in guitar tab: thickest string at the bottom, as if the
 * guitar lay flat in front of you. Frets are counted from the nut, and a capo blocks the ones behind it.
 */
export function Fretboard({ tuning, capo = 0, frets = 12, mark, onPress, flats = false, label = 'Guitar fretboard' }: {
  tuning: Tuning
  capo?: number
  frets?: number
  mark?: (string: number, fret: number, midi: number) => FretMark | null
  onPress?: (midi: number, string: number, fret: number) => void
  flats?: boolean
  label?: string
}) {
  const [at, setAt] = useState<[number, number]>([5, capo])
  const box = useRef<HTMLDivElement>(null)
  const strings = [5, 4, 3, 2, 1, 0]
  const count = Array.from({ length: frets + 1 }, (_, i) => i)
  // One stop for the Tab key, then arrow keys inside, so the neck doesn't swallow 78 presses of Tab.
  const focus: [number, number] = [at[0], Math.max(capo, Math.min(at[1], frets))]
  const keys = (e: KeyboardEvent) => {
    const move = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]
    if (!move) return
    e.preventDefault()
    const next: [number, number] = [Math.max(0, Math.min(5, focus[0] + move[0]!)), Math.max(capo, Math.min(frets, focus[1] + move[1]!))]
    setAt(next)
    box.current?.querySelector<HTMLElement>(`[data-at="${next.join()}"]`)?.focus()
  }
  return (
    <div className="overflow-x-auto pb-2">
      <div ref={box} role="group" aria-label={label} onKeyDown={keys} className="wood min-w-[46rem] rounded-lg py-2 pr-2">
        {strings.map((s) => (
          <div key={s} className="flex">
            <span className="flex w-9 shrink-0 items-center justify-center text-sm font-semibold">{tuning.notes[s]!.replace(/\d/, '')}</span>
            {count.map((fret) => {
              const midi = midiOf(tuning.notes[s]!) + fret
              const blocked = fret < capo
              const m = blocked ? null : mark?.(s, fret, midi)
              const name = noteName(midi, flats)
              return (
                <button
                  key={fret} type="button" data-at={`${s},${fret}`} disabled={blocked || !onPress} tabIndex={focus[0] === s && focus[1] === fret ? 0 : -1}
                  aria-label={`${6 - s}${['th', 'th', 'th', 'rd', 'nd', 'st'][s]} string, ${fret === 0 ? 'open' : `fret ${fret}`}, ${name}${m ? ', marked' : ''}`}
                  className={`group relative h-9 grow basis-0 ${fret === 0 ? 'max-w-12 border-r-4 border-cream/80' : 'border-r-2 border-[#c9b48e]/60'} ${blocked ? 'opacity-30!' : ''}`}
                  onClick={() => { setAt([s, fret]); onPress?.(midi, s, fret) }}
                >
                  <span aria-hidden className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-[#e6c08a]" style={{ height: `${1 + (5 - s) * 0.5}px` }} />
                  {fret === capo && capo > 0 && <span aria-hidden className="absolute inset-y-0 right-1 w-2.5 bg-edge" />}
                  <span aria-hidden className={`absolute top-1/2 left-1/2 flex size-7 -translate-1/2 items-center justify-center rounded-full text-xs font-bold ${m ? (m.strong ? 'bg-amber text-room' : 'bg-cream text-room') : 'bg-raised text-cream opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}>
                    {m ? m.label : name.replace(/-?\d+$/, '')}
                  </span>
                </button>
              )
            })}
          </div>
        ))}
        <div aria-hidden className="flex text-xs text-dust">
          <span className="w-9 shrink-0" />
          {count.map((f) => <span key={f} className={`grow basis-0 text-center ${f === 0 ? 'max-w-12' : ''}`}>{f === 12 ? '12 ••' : DOTS.has(f) ? `${f} •` : f || 'open'}</span>)}
        </div>
      </div>
    </div>
  )
}
