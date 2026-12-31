import { useEffect, useRef, useState } from 'react'
import { ConfirmDialog } from '../../components/Dialog'
import { formatTime } from '../../components/format'
import { attempt, notify } from '../../components/notices'
import { Term } from '../../components/Term'
import { Waveform } from '../../components/Waveform'
import { trackWrite } from '../../data/drafts'
import { useDraft } from '../../data/hooks'
import { takeSeconds } from '../../data/takes'
import { placedAt, trashTrack, untrashTrack, updateTrack } from '../../data/tracks'
import type { Take, Track } from '../../data/types'
import { adjust, seek, type Row } from '../../studio/session'
import { usePlayhead } from './usePlayhead'

const change = (id: string, changes: Parameters<typeof updateTrack>[1]) =>
  void attempt('Saving that change', () => trackWrite(() => updateTrack(id, changes)))

export const panWords = (pan: number) => {
  const amount = Math.round(Math.abs(pan) * 100)
  return amount === 0 ? 'Middle' : `${amount}% ${pan < 0 ? 'left' : 'right'}`
}

export function TrackRow({ row, takes, seconds, busy }: { row: Row; takes: Take[]; seconds: number; busy: boolean }) {
  const { track, take } = row
  const name = useDraft(`track:${track.id}:name`, track.name, (v) => updateTrack(track.id, { name: v }))
  const [removing, setRemoving] = useState(false)
  const remove = () => attempt('Removing the track', async () => {
    await trashTrack(track.id)
    notify(`“${track.name}” is off the song. Its recordings are kept.`, { label: 'Undo', run: () => void attempt('Bringing it back', () => untrashTrack(track.id)) })
  })
  const toggle = (what: 'muted' | 'solo') => {
    adjust(track.id, { [what]: !track[what] })
    change(track.id, { [what]: !track[what] })
  }
  return (
    <li className="panel p-4" aria-label={`Track ${track.name}`}>
      <div className="flex flex-wrap items-center gap-3">
        <input
          aria-label="Track name" className="field field-bare w-44 flex-1 font-semibold" value={name.value}
          onChange={(e) => name.onChange(e.target.value)} onBlur={name.onBlur}
        />
        <button type="button" className={`btn ${track.muted ? 'btn-main' : ''}`} aria-pressed={track.muted} onClick={() => toggle('muted')}>{track.muted ? 'Muted' : 'Mute'}</button>
        <button type="button" className={`btn ${track.solo ? 'btn-main' : ''}`} aria-pressed={track.solo} onClick={() => toggle('solo')}>Solo</button>
        <Slider label="Volume" value={track.volume} min={0} max={1.5} step={0.01} words={(v) => `${Math.round(v * 100)}%`} onLive={(volume) => adjust(track.id, { volume })} onSave={(volume) => change(track.id, { volume })} />
      </div>
      <Lane row={row} seconds={seconds} busy={busy} />
      <details className="mt-2">
        <summary className="w-fit text-sm text-dust hover:text-cream">Takes, left and right, timing</summary>
        <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <label>
            <span className="mb-1 block text-sm text-dust">Which take plays?</span>
            <select aria-label="Which take plays?" className="field" disabled={busy} value={take?.id ?? ''} onChange={(e) => change(track.id, { takeId: e.target.value })}>
              {!take && <option value="">Choose a take</option>}
              {takes.map((t) => <option key={t.id} value={t.id}>{t.name} ({formatTime(takeSeconds(t))})</option>)}
            </select>
          </label>
          <div>
            <Slider label="Left and right" value={track.pan} min={-1} max={1} step={0.05} words={panWords} onLive={(pan) => adjust(track.id, { pan })} onSave={(pan) => change(track.id, { pan })} />
            <p className="mt-1 text-sm text-dust">Called <Term id="pan">pan</Term> on other gear.</p>
          </div>
          <Nudge key={track.nudgeMs} track={track} busy={busy} />
        </div>
        <button type="button" className="btn btn-quiet mt-3" disabled={busy} onClick={() => setRemoving(true)}>Remove track</button>
      </details>
      {removing && (
        <ConfirmDialog title={`Remove “${track.name}”?`} confirm="Remove track" onConfirm={() => void remove()} onClose={() => setRemoving(false)}>
          The recordings on it stay with the song. You can put them back on a track any time.
        </ConfirmDialog>
      )}
    </li>
  )
}

/** Moves right away and saves a moment after you let go. */
function Slider({ label, value, min, max, step, words, onLive, onSave }: {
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

function Nudge({ track, busy }: { track: Track; busy: boolean }) {
  const [text, setText] = useState(String(track.nudgeMs))
  const value = Number(text)
  const ok = text.trim() !== '' && Number.isFinite(value) && Math.abs(value) <= 2000
  const save = (ms: number) => ms !== track.nudgeMs && change(track.id, { nudgeMs: ms })
  return (
    <div>
      <div className="mb-1 text-sm text-dust" id={`nudge-${track.id}`}><Term id="nudge">Nudge</Term> in milliseconds</div>
      <div className="flex gap-2">
        <button type="button" className="btn px-3" disabled={busy} onClick={() => save(track.nudgeMs - 5)}>Earlier</button>
        <input
          aria-labelledby={`nudge-${track.id}`} inputMode="numeric" className="field min-w-16 text-center" disabled={busy} aria-invalid={!ok} value={text}
          onChange={(e) => setText(e.target.value)} onBlur={() => ok && save(value)} onKeyDown={(e) => e.key === 'Enter' && ok && save(value)}
        />
        <button type="button" className="btn px-3" disabled={busy} onClick={() => save(track.nudgeMs + 5)}>Later</button>
      </div>
      <p className="mt-1 text-sm text-dust">{ok ? 'If it sounds late against the others, press Earlier.' : 'Use a number from -2000 to 2000.'}</p>
    </div>
  )
}

/** The track's sound, drawn where it falls in the song. */
function Lane({ row: { track, take }, seconds, busy }: { row: Row; seconds: number; busy: boolean }) {
  const head = useRef<HTMLDivElement>(null)
  usePlayhead((at) => {
    if (head.current) head.current.style.left = `${Math.min(100, (at / seconds) * 100)}%`
  })
  const at = take ? placedAt(take, track) : 0
  return (
    <div
      className={`relative mt-2 h-20 overflow-hidden rounded bg-room ${busy ? '' : 'cursor-pointer'} ${track.muted ? 'opacity-40' : ''}`}
      onPointerDown={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        seek(((e.clientX - box.left) / box.width) * seconds)
      }}
    >
      {take ? (
        <div className="absolute inset-y-1" style={{ left: `${(at / seconds) * 100}%`, width: `${(takeSeconds(take) / seconds) * 100}%` }}>
          <Waveform className="h-full" peaks={take.peaks} seconds={takeSeconds(take)} label={`Waveform of ${take.name}`} />
        </div>
      ) : <p className="p-3 text-sm text-dust">This track’s take is in the trash or was moved. Choose another take, or record a new one.</p>}
      <div ref={head} className="absolute inset-y-0 w-0.5 bg-cream" />
    </div>
  )
}
