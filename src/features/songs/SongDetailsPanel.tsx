import { LessonLink } from '../../components/LessonLink'
import { useState, type ReactNode } from 'react'
import { STATUS_NAMES } from '../../components/format'
import { attempt } from '../../components/notices'
import { TuningSelect } from '../../components/TuningSelect'
import { Term } from '../../components/Term'
import { trackWrite } from '../../data/drafts'
import { useDraft, useTunings } from '../../data/hooks'
import { updateSong, type SongDetails } from '../../data/songs'
import { BPM_RANGE, MAX_CAPO, SONG_STATUSES, TIME_SIGNATURES, type Song, type SongStatus } from '../../data/types'
import { isKey, keyName, MAJOR_KEYS, MINOR_KEYS, shapeKey } from '../../music/keys'
import { stringNames } from '../../music/tunings'

function Row({ id, label, children, note }: { id: string; label: ReactNode; children: ReactNode; note?: ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-sm text-dust" id={`${id}-label`}>{label}</div>
      {children}
      {note && <p className="mt-1 text-sm text-dust">{note}</p>}
    </div>
  )
}

export function SongDetailsPanel({ song }: { song: Song }) {
  const save = (changes: SongDetails) =>
    void attempt('Saving that change', () => trackWrite(() => updateSong(song.id, changes)))
  const notes = useDraft(`song:${song.id}:notes`, song.notes, (v) => updateSong(song.id, { notes: v }))
  const tuning = useTunings().find((t) => t.id === song.tuningId)

  return (
    <section aria-labelledby="details-heading">
      <h2 id="details-heading" className="text-3xl">Details</h2>
      <div className="mt-4 space-y-4">
        <Row id="status" label="Status">
          <select aria-labelledby="status-label" className="field" value={song.status} onChange={(e) => save({ status: e.target.value as SongStatus })}>
            {SONG_STATUSES.map((s) => <option key={s} value={s}>{STATUS_NAMES[s]}</option>)}
          </select>
        </Row>
        <Row
          id="key" label={<><Term id="key" /> (how it sounds)</>}
          note={song.capo > 0 && song.key && isKey(song.key) &&
            <>With the capo on fret {song.capo}, play {shapeKey(song.key, song.capo)} shapes to sound in {song.key}.</>}
        >
          <select aria-labelledby="key-label" className="field" value={song.key ?? ''} onChange={(e) => save({ key: e.target.value || null })}>
            <option value="">Not decided yet</option>
            <optgroup label="Major (often brighter)">{MAJOR_KEYS.map((k) => <option key={k} value={k}>{keyName(k)}</option>)}</optgroup>
            <optgroup label="Minor (often sadder)">{MINOR_KEYS.map((k) => <option key={k} value={k}>{keyName(k)}</option>)}</optgroup>
          </select>
        </Row>
        <LessonLink topic="keys" />
        <div className="grid grid-cols-2 gap-3">
          <Row id="capo" label={<Term id="capo" />}>
            <select aria-labelledby="capo-label" className="field" value={song.capo} onChange={(e) => save({ capo: Number(e.target.value) })}>
              <option value={0}>No capo</option>
              {Array.from({ length: MAX_CAPO }, (_, i) => <option key={i + 1} value={i + 1}>Fret {i + 1}</option>)}
            </select>
          </Row>
          <Row id="time" label={<Term id="timeSignature" />}>
            <select aria-labelledby="time-label" className="field" value={song.timeSignature ?? ''} onChange={(e) => save({ timeSignature: e.target.value || null })}>
              <option value="">Not set</option>
              {TIME_SIGNATURES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Row>
        </div>
        <TempoField key={song.bpm} bpm={song.bpm} onSave={(bpm) => save({ bpm })} />
        <Row id="tuning" label={<Term id="tuning" />} note={tuning && <>Thickest string first: {stringNames(tuning)}</>}>
          <TuningSelect labelledBy="tuning-label" value={song.tuningId} onChange={(tuningId) => save({ tuningId })} />
        </Row>
        <Row id="notes" label="Notes">
          <textarea
            aria-labelledby="notes-label" rows={4} className="field write min-h-28" placeholder="Where it came from, what it’s about, what to fix"
            value={notes.value} onChange={(e) => notes.onChange(e.target.value)} onBlur={notes.onBlur}
          />
        </Row>
      </div>
    </section>
  )
}

function TempoField({ bpm, onSave }: { bpm: number | null; onSave: (bpm: number | null) => void }) {
  const [text, setText] = useState(bpm === null ? '' : String(bpm))
  const value = text.trim() === '' ? null : Number(text)
  const ok = value === null || (Number.isInteger(value) && value >= BPM_RANGE.min && value <= BPM_RANGE.max)
  const commit = () => {
    if (ok && value !== bpm) onSave(value)
  }
  return (
    <div>
      <div id="bpm-label" className="mb-1 text-sm text-dust">Speed in <Term id="bpm" /></div>
      <input
        aria-labelledby="bpm-label" aria-invalid={!ok} aria-describedby={ok ? undefined : 'bpm-problem'}
        inputMode="numeric" className="field" placeholder="Not decided yet" value={text}
        onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
      {!ok && <p id="bpm-problem" className="mt-1 text-sm text-alarm">Not saved yet. Use a whole number from {BPM_RANGE.min} to {BPM_RANGE.max}.</p>}
    </div>
  )
}
