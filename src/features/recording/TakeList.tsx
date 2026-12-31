import { useState, type ReactNode } from 'react'
import { ConfirmDialog, Dialog } from '../../components/Dialog'
import { download } from '../../components/download'
import { formatDate, formatTime, songTitle } from '../../components/format'
import { attempt, notify } from '../../components/notices'
import { Waveform } from '../../components/Waveform'
import { useDraft, useSongs } from '../../data/hooks'
import { KIND_NAMES, takeSeconds, takeToWav, trashTake, untrashTake, updateTake } from '../../data/takes'
import { TAKE_KINDS, type Take, type TakeKind } from '../../data/types'
import { fileName } from '../../words/export'
import { useTakePlayer } from './useTakePlayer'

const PAGE = 20

/** Long lists open a page at a time, because drawing hundreds of waveforms at once is slow. */
export function TakeList({ takes, showSong, action, below }: { takes: Take[]; showSong?: boolean; action?: (take: Take) => ReactNode; below?: (take: Take) => ReactNode }) {
  const [shown, setShown] = useState(PAGE)
  return (
    <>
    <ul className="mt-4 space-y-3">
      {takes.slice(0, shown).map((t) => <TakeRow key={t.id} take={t} showSong={showSong} action={action?.(t)} below={below?.(t)} />)}
    </ul>
    {takes.length > shown && <button type="button" className="btn mt-4" onClick={() => setShown(shown + PAGE)}>Show more ({takes.length - shown} left)</button>}
    </>
  )
}

export const exportTake = (take: Take) =>
  attempt('Making the WAV file', async () => download(await takeToWav(take), 'audio/wav', `${fileName(take.name)}.wav`))

export function TakeRow({ take, showSong, action, below, label, compact }: { take: Take; showSong?: boolean; action?: ReactNode; below?: ReactNode; label?: string; compact?: boolean }) {
  const player = useTakePlayer(take)
  const songs = useSongs()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const song = songs?.find((s) => s.id === take.songId)
  const seconds = takeSeconds(take)
  const save = (changes: Parameters<typeof updateTake>[1]) => void attempt('Saving that change', () => updateTake(take.id, changes))
  const remove = () =>
    attempt('Deleting the recording', async () => {
      player.stop()
      await trashTake(take.id)
      notify(`“${take.name}” is in the trash.`, { label: 'Undo', run: () => void attempt('Bringing it back', () => untrashTake(take.id)) })
    })
  return (
    <li className="panel p-4" aria-label={take.name}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className="btn min-w-24" aria-label={`${player.playing ? 'Pause' : 'Play'} ${take.name}`} onClick={player.playing ? player.pause : player.play}>
          {player.playing ? 'Pause' : 'Play'}
        </button>
        <div className="min-w-40 flex-1">
          <p className="font-semibold break-words">{take.favorite && <span className="text-amber">★ </span>}{take.name}</p>
          <p className="text-sm text-dust">
            {[label ?? (take.origin === 'mix' ? 'Exported song' : KIND_NAMES[take.kind]), formatTime(seconds), formatDate(take.createdAt), showSong && (song ? songTitle(song) : take.songId ? null : 'No song')].filter(Boolean).join(', ')}
          </p>
        </div>
        <div className="flex flex-wrap">
          {action}
          <button type="button" className="btn btn-quiet" aria-pressed={take.favorite} aria-label={`Favorite ${take.name}`} onClick={() => save({ favorite: !take.favorite })}>
            {take.favorite ? 'Favorite ★' : 'Favorite'}
          </button>
          <button type="button" className="btn btn-quiet" aria-label={`Edit ${take.name}`} onClick={() => setEditing(true)}>Edit</button>
          <button type="button" className="btn btn-quiet" aria-label={`Export ${take.name} as WAV`} onClick={() => void exportTake(take)}>Export WAV</button>
          <button type="button" className="btn btn-quiet" aria-label={`Delete ${take.name}`} onClick={() => setDeleting(true)}>Delete</button>
        </div>
      </div>
      <Waveform
        className={compact ? 'mt-2 h-10' : 'mt-3 h-16'} peaks={take.peaks} seconds={seconds} getPosition={player.position} playing={player.playing}
        onSeek={player.seek} label={`Position in ${take.name}`}
      />
      {below}
      {!below && take.notes && <p className="mt-2 text-sm whitespace-pre-line text-dust">{take.notes}</p>}
      {take.hasGaps && <p className="mt-2 text-sm text-alarm">Your computer struggled during this one, so listen for clicks or skips. Closing other programs helps.</p>}
      {editing && <EditTake take={take} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDialog title={`Delete “${take.name}”?`} confirm="Move to trash" onConfirm={() => void remove()} onClose={() => setDeleting(false)}>
          It goes to the trash, and you can bring it back.
        </ConfirmDialog>
      )}
    </li>
  )
}

function EditTake({ take, onClose }: { take: Take; onClose: () => void }) {
  const songs = useSongs() ?? []
  const name = useDraft(`take:${take.id}:name`, take.name, (v) => updateTake(take.id, { name: v }))
  const notes = useDraft(`take:${take.id}:notes`, take.notes, (v) => updateTake(take.id, { notes: v }))
  const save = (changes: Parameters<typeof updateTake>[1]) => void attempt('Saving that change', () => updateTake(take.id, changes))
  return (
    <Dialog title="Edit recording" onClose={onClose}>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm text-dust">Name</span>
          <input className="field" value={name.value} onChange={(e) => name.onChange(e.target.value)} onBlur={name.onBlur} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-dust">What is it?</span>
          <select aria-label="What is it?" className="field" value={take.kind} onChange={(e) => save({ kind: e.target.value as TakeKind })}>
            {TAKE_KINDS.map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-dust">Song</span>
          <select aria-label="Song" className="field" value={take.songId ?? ''} onChange={(e) => save({ songId: e.target.value || null })}>
            <option value="">No song yet</option>
            {songs.map((s) => <option key={s.id} value={s.id}>{songTitle(s)}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-dust">Notes</span>
          <textarea className="field write" rows={3} value={notes.value} onChange={(e) => notes.onChange(e.target.value)} onBlur={notes.onBlur} />
        </label>
      </div>
      <div className="mt-6 flex justify-end"><button type="button" className="btn btn-main" onClick={onClose}>Done</button></div>
    </Dialog>
  )
}
