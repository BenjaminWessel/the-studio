import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Dialog } from '../../components/Dialog'
import { songTitle } from '../../components/format'
import { attempt, notify } from '../../components/notices'
import { flushDrafts, trackWrite } from '../../data/drafts'
import { useIdea, useSongs } from '../../data/hooks'
import { blocksOf, moveIdeaToSong, trashIdea, untrashIdea, updateIdea } from '../../data/ideas'
import type { Idea } from '../../data/types'
import { Desk } from './Desk'
import { LyricField } from './LyricField'
import { Writer } from './Writer'

export function IdeaPage() {
  const { id = '' } = useParams()
  const idea = useIdea(id)
  const navigate = useNavigate()
  const question = (useLocation().state as { question?: string } | null)?.question
  const [moving, setMoving] = useState(false)
  if (idea === undefined) return null
  if (idea === null || idea.deletedAt !== null) {
    return (
      <Desk title="Idea">
        <p className="text-dust">{!idea ? 'This idea isn’t in this browser.' : idea.usedInSongId ? 'This idea’s words moved into a song.' : 'This idea is in the trash.'}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {idea?.usedInSongId && <Link className="btn btn-main" to={`/workshop/${idea.usedInSongId}`}>Open the song</Link>}
          {idea && <button type="button" className="btn" onClick={() => void attempt('Bringing the idea back', () => untrashIdea(idea.id))}>Bring back the idea</button>}
        </div>
      </Desk>
    )
  }
  const remove = () =>
    attempt('Deleting the idea', async () => {
      if (!(await flushDrafts())) throw new Error('Unsaved text')
      await trashIdea(idea.id)
      void navigate('/workshop')
      notify('The idea is in the trash.', { label: 'Undo', run: () => void attempt('Bringing the idea back', () => untrashIdea(idea.id)) })
    })
  return (
    <Desk title="Lyric idea">
      <Writer
        key={idea.id} text={idea.text}
        controls={<button type="button" className="btn btn-main" disabled={!idea.text.trim()} onClick={() => setMoving(true)}>Move into a song</button>}
      >
        {(tools) => (
          <>
            {question && <p className="mb-4 font-display text-2xl text-amber">{question}</p>}
            <LyricField
              draftKey={`idea:${idea.id}`} stored={idea.text} save={(v) => updateIdea(idea.id, v)}
              label="Lyric idea" placeholder="A line, a word, something you overheard" tools={tools} autoFocus
            />
            <button type="button" className="btn btn-quiet mt-10" onClick={() => void remove()}>Delete this idea</button>
          </>
        )}
      </Writer>
      {moving && <MoveDialog idea={idea} onClose={() => setMoving(false)} />}
    </Desk>
  )
}

function MoveDialog({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const songs = useSongs() ?? []
  const navigate = useNavigate()
  const [songId, setSongId] = useState('')
  const [split, setSplit] = useState(true)
  const blocks = blocksOf(idea.text).length
  const move = () =>
    attempt('Moving the idea', async () => {
      if (!(await flushDrafts())) throw new Error('Unsaved text')
      const id = await trackWrite(() => moveIdeaToSong(idea.id, { songId: songId || undefined, split }))
      onClose()
      void navigate(songId ? `/workshop/${id}` : `/songs/${id}`)
      notify(songId ? 'Your lines are at the end of the song.' : 'Your idea is a song now. Give it a title whenever you like.')
    })
  return (
    <Dialog title="Move into a song" onClose={onClose}>
      <label className="block">
        <span className="mb-1 block text-sm text-dust">Which song?</span>
        <select className="field" value={songId} onChange={(e) => setSongId(e.target.value)}>
          <option value="">A new song</option>
          {songs.map((s) => <option key={s.id} value={s.id}>{songTitle(s)}</option>)}
        </select>
      </label>
      {blocks > 1 && (
        <label className="mt-4 flex items-start gap-2">
          <input type="checkbox" className="mt-1 size-5 accent-amber" checked={split} onChange={(e) => setSplit(e.target.checked)} />
          Make {blocks} sections, one for each group of lines with a gap between them
        </label>
      )}
      <p className="mt-4 text-sm text-dust">The lines go at the end, and nothing in the song changes. The original idea stays in the trash in case you want it back.</p>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-main" onClick={() => void move()}>Move it</button>
      </div>
    </Dialog>
  )
}
