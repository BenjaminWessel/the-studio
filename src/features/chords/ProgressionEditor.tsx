import { useEffect, useState } from 'react'
import { ConfirmDialog } from '../../components/Dialog'
import { attempt, notify } from '../../components/notices'
import { Slider } from '../../components/Slider'
import { trackWrite } from '../../data/drafts'
import { useDraft, useTunings } from '../../data/hooks'
import {
  addChords, editChord, moveChord, moveProgression, removeChordFrom, trashProgression, untrashProgression, updateProgression,
} from '../../data/progressions'
import { updateSong } from '../../data/songs'
import { MAX_CAPO, type Progression, type Song } from '../../data/types'
import { songTitle } from '../../components/format'
import { chordName, parseChord, sounding } from '../../music/chords'
import { totalBeats } from '../../music/progression'
import { chordPlayer, hearChord, playChords, setupOf } from '../../studio/chordSound'
import { ChordPicker } from './ChordPicker'
import { useCurrentChord } from './usePlaying'

const write = (what: string, run: () => Promise<unknown>) => void attempt(what, () => trackWrite(run))

/** Build, change and hear one progression. */
export function ProgressionEditor({ progression: p, song, songs }: { progression: Progression; song: Song | null; songs: Song[] }) {
  const name = useDraft(`progression:${p.id}:name`, p.name, (v) => updateProgression(p.id, { name: v }))
  const tunings = useTunings()
  const setup = setupOf(p, song, tunings)
  const [loop, setLoop] = useState(true)
  const [chosen, setChosen] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const now = useCurrentChord(p.id)
  const playing = now !== null
  const picked = p.chords.find((c) => c.id === chosen)
  const at = p.chords.findIndex((c) => c.id === chosen)

  useEffect(() => () => chordPlayer.stop(), [])
  useEffect(() => { if (playing) chordPlayer.adjust({ bpm: setup.bpm, loop }) }, [playing, setup.bpm, loop])

  const stop = () => chordPlayer.stop()
  const play = () => attempt('Playing the chords', () => playChords(p.id, p.chords, setup, loop))
  /** Changing the chords stops the loop, since what's playing would no longer match. */
  const edit = (what: string, run: () => Promise<unknown>) => {
    if (playing) stop()
    write(what, run)
  }
  const setBpm = (bpm: number) => write('Changing the speed', () => (song ? updateSong(song.id, { bpm }) : updateProgression(p.id, { bpm })))

  return (
    <section aria-label={name.value || 'Progression'} className="panel p-5">
      <div className="flex flex-wrap items-center gap-3">
        <input aria-label="Progression name" className="field field-bare -ml-3 min-w-48 flex-1 font-display text-2xl font-semibold" value={name.value} onChange={(e) => name.onChange(e.target.value)} onBlur={name.onBlur} />
        <button type="button" className="btn btn-main" disabled={p.chords.length === 0 || playing} onClick={() => void play()}>Play</button>
        <button type="button" className="btn" disabled={!playing} onClick={stop}>Stop</button>
        <button type="button" className={`btn ${loop ? 'border-amber text-amber' : ''}`} aria-pressed={loop} onClick={() => setLoop(!loop)}>Loop</button>
      </div>

      {p.chords.length === 0 ? <p className="mt-4 text-dust">No chords yet. Pick the first one below.</p> : (
        <ol aria-label="Chords" className="mt-4 flex flex-wrap gap-2">
          {p.chords.map((c, i) => (
            <li key={c.id}>
              <button
                type="button" aria-pressed={c.id === chosen} aria-current={now === i ? 'true' : undefined}
                aria-label={`${c.chord}, ${c.beats} beats`}
                className={`flex min-h-20 flex-col items-center justify-center rounded-lg border px-3 ${now === i ? 'border-amber bg-amber text-room' : c.id === chosen ? 'border-amber bg-raised' : 'border-edge hover:bg-raised'}`}
                style={{ minWidth: `${3 + Math.min(c.beats, 8) * 0.6}rem` }}
                onClick={() => { setChosen(c.id === chosen ? null : c.id); if (!playing) void hearChord(c.chord, setup) }}
              >
                <span className="font-display text-2xl font-semibold">{c.chord}</span>
                {setup.capo > 0 && <span className="text-xs">sounds {sounding(c.chord, setup.capo)}</span>}
                <span className="text-xs">{c.beats} {c.beats === 1 ? 'beat' : 'beats'}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {picked && (
        <div role="group" aria-label={`Change ${picked.chord}`} className="mt-3 flex flex-wrap items-end gap-2 rounded-lg bg-raised p-3">
          <ChangeChord key={picked.id + picked.chord} chord={picked.chord} onChange={(chord) => edit('Changing the chord', () => editChord(p.id, picked.id, { chord }))} />
          <label>
            <span className="mb-1 block text-sm text-dust">Beats</span>
            <select aria-label="Beats" className="field" value={picked.beats} onChange={(e) => edit('Changing the beats', () => editChord(p.id, picked.id, { beats: Number(e.target.value) }))}>
              {[...new Set([1, 2, 3, 4, 5, 6, 8, 12, 16, picked.beats])].sort((a, b) => a - b).map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <button type="button" className="btn" disabled={at === 0} onClick={() => edit('Moving the chord', () => moveChord(p.id, picked.id, -1))}>Earlier</button>
          <button type="button" className="btn" disabled={at === p.chords.length - 1} onClick={() => edit('Moving the chord', () => moveChord(p.id, picked.id, 1))}>Later</button>
          <button type="button" className="btn" onClick={() => edit('Removing the chord', () => removeChordFrom(p.id, picked.id))}>Remove</button>
        </div>
      )}

      <div className="mt-5 border-t border-line pt-4">
        <ChordPicker setup={setup} songKey={song?.key ?? null} recent={[...new Set(p.chords.map((c) => c.chord))]} verb="Add" onPick={(c) => edit('Adding the chord', () => addChords(p.id, [c]))} />
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-4 border-t border-line pt-4">
        <Slider
          label="Speed" value={setup.bpm} min={Math.min(40, setup.bpm)} max={Math.max(200, setup.bpm)} step={1} words={(v) => `${v} BPM`}
          onLive={(bpm) => { if (playing) chordPlayer.adjust({ bpm, loop }) }} onSave={setBpm}
        />
        {!song && (
          <>
            <label>
              <span className="mb-1 block text-sm text-dust">Tuning</span>
              <select aria-label="Tuning" className="field" value={setup.tuning.id} onChange={(e) => edit('Changing the tuning', () => updateProgression(p.id, { tuningId: e.target.value }))}>
                {tunings.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-sm text-dust">Capo</span>
              <select aria-label="Capo" className="field" value={p.capo} onChange={(e) => edit('Changing the capo', () => updateProgression(p.id, { capo: Number(e.target.value) }))}>
                {Array.from({ length: MAX_CAPO + 1 }, (_, i) => <option key={i} value={i}>{i === 0 ? 'No capo' : `Fret ${i}`}</option>)}
              </select>
            </label>
          </>
        )}
        <label>
          <span className="mb-1 block text-sm text-dust">Belongs to</span>
          <select aria-label="Belongs to" className="field" value={p.songId ?? ''} onChange={(e) => edit('Moving the progression', () => moveProgression(p.id, e.target.value || null))}>
            <option value="">No song yet</option>
            {songs.map((s) => <option key={s.id} value={s.id}>{songTitle(s)}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-quiet" onClick={() => setDeleting(true)}>Delete</button>
      </div>
      <p className="mt-4 text-sm text-dust">
        {p.chords.length > 0 && `${totalBeats(p.chords)} beats in all. `}
        The sound is made by the computer to give you the idea. It isn’t a recording of a real guitar.
        {song && ' Speed, tuning and capo come from the song.'}
      </p>
      {deleting && (
        <ConfirmDialog
          title={`Delete “${p.name}”?`} confirm="Move to trash" onClose={() => setDeleting(false)}
          onConfirm={() => void attempt('Deleting the progression', async () => {
            await trackWrite(() => trashProgression(p.id))
            notify(`“${p.name}” is in the trash.`, { label: 'Undo', run: () => write('Bringing it back', () => untrashProgression(p.id)) })
          })}
        >
          It goes to the trash, and you can bring it back.
        </ConfirmDialog>
      )}
    </section>
  )
}

function ChangeChord({ chord, onChange }: { chord: string; onChange: (chord: string) => void }) {
  const [text, setText] = useState(chord)
  const read = parseChord(text)
  const save = () => {
    if (read && chordName(read) !== chord) onChange(chordName(read))
  }
  return (
    <label>
      <span className="mb-1 block text-sm text-dust">Chord</span>
      <input aria-label="Chord" className="field w-28" value={text} aria-invalid={!read} onChange={(e) => setText(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && save()} />
    </label>
  )
}
