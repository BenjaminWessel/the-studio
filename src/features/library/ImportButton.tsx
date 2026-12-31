import { useState } from 'react'
import { ImportError, type ImportProblem } from '../../audio/decode'
import { Dialog } from '../../components/Dialog'
import { songTitle } from '../../components/format'
import { notify } from '../../components/notices'
import { useSongs } from '../../data/hooks'
import { KIND_NAMES } from '../../data/takes'
import { TAKE_KINDS, type TakeKind } from '../../data/types'
import { importSound } from '../../studio/importing'

const PROBLEMS: Record<ImportProblem, string> = {
  midi: 'That’s a MIDI file. It holds instructions for playing notes, not sound, and the studio can’t play it yet.',
  'too-long': 'It’s longer than 20 minutes, which is the most the studio can take in one piece. Cut it into parts in another program first.',
  'too-big': 'It’s too big to open in a browser. Save it as an MP3, or cut it into parts, and try again.',
  empty: 'There’s no sound in it. It may not have finished downloading or copying.',
  unreadable: 'The browser can’t read that kind of file. MP3, WAV, M4A, OGG and FLAC work. Files bought with copy protection don’t. Try saving it as an MP3 or WAV in the program it came from.',
}

export function ImportButton({ songId, className = 'btn' }: { songId?: string; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>Import a sound file</button>
      {open && <ImportDialog songId={songId} onClose={() => setOpen(false)} />}
    </>
  )
}

function ImportDialog({ songId, onClose }: { songId: string | undefined; onClose: () => void }) {
  const songs = useSongs() ?? []
  const [kind, setKind] = useState<TakeKind>('other')
  const [song, setSong] = useState(songId ?? '')
  const [files, setFiles] = useState<File[]>([])
  const [working, setWorking] = useState<string | null>(null)
  const [problems, setProblems] = useState<{ name: string; why: string }[]>([])

  const run = async () => {
    setProblems([])
    const bad: { name: string; why: string }[] = []
    let added = 0
    for (const file of files) {
      setWorking(file.name)
      try {
        await importSound(file, { kind, songId: song || null })
        added++
      } catch (error) {
        console.error(error)
        bad.push({ name: file.name, why: error instanceof ImportError ? PROBLEMS[error.problem] : 'It couldn’t be saved. Your disk may be full. Nothing was changed.' })
      }
    }
    setWorking(null)
    if (added) notify(`${added === 1 ? `“${files.find((f) => !bad.some((b) => b.name === f.name))!.name}” is` : `${added} files are`} in your library${song ? ' and with the song' : ''}.`)
    if (bad.length === 0) return onClose()
    setProblems(bad)
    setFiles([])
  }
  return (
    <Dialog title="Import a sound file" onClose={() => { if (!working) onClose() }}>
      <p className="text-dust">A voice memo from your phone, a loop, or an old demo. The studio makes its own copy, and your file stays where it is.</p>
      <div className="mt-4 space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm text-dust">Choose one or more files</span>
          <input type="file" multiple accept="audio/*,.mp3,.wav,.m4a,.ogg,.oga,.flac,.aac,.webm,.opus" aria-label="Choose one or more files" className="field" disabled={!!working} onChange={(e) => { setFiles([...(e.target.files ?? [])]); setProblems([]) }} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-dust">What is it?</span>
          <select aria-label="What is it?" className="field" disabled={!!working} value={kind} onChange={(e) => setKind(e.target.value as TakeKind)}>
            {TAKE_KINDS.map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-dust">For which song?</span>
          <select aria-label="For which song?" className="field" disabled={!!working} value={song} onChange={(e) => setSong(e.target.value)}>
            <option value="">No song yet</option>
            {songs.map((s) => <option key={s.id} value={s.id}>{songTitle(s)}</option>)}
          </select>
        </label>
      </div>
      {problems.length > 0 && (
        <ul role="alert" className="mt-4 space-y-2">{problems.map((p) => <li key={p.name}><strong className="text-alarm">“{p.name}” wasn’t added.</strong> {p.why}</li>)}</ul>
      )}
      <p role="status" className="mt-3 text-dust">{working && `Adding “${working}”…`}</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn" disabled={!!working} onClick={onClose}>{problems.length ? 'Close' : 'Cancel'}</button>
        <button type="button" className="btn btn-main" disabled={!!working || files.length === 0} onClick={() => void run()}>Import</button>
      </div>
    </Dialog>
  )
}
