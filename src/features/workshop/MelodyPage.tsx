import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { attempt } from '../../components/notices'
import { NextStep } from '../../components/NextStep'
import { trackWrite } from '../../data/drafts'
import { useDraft, useSongTakes } from '../../data/hooks'
import { updateTake } from '../../data/takes'
import type { Section, Take } from '../../data/types'
import { useMic } from '../../studio/mic'
import { isBusy, startTake, stopTake, useRecorder } from '../../studio/recorder'
import { LiveTake } from '../recording/LiveTake'
import { MicPanel } from '../recording/MicPanel'
import { TakeList } from '../recording/TakeList'
import { useDesk } from './SongDesk'

/** Quick voice memos for tunes. They're ordinary recordings, marked as memos and tied to a section. */
export function MelodyPage() {
  const { song, sections } = useDesk()
  const [params, setParams] = useSearchParams()
  const takes = useSongTakes(song.id)
  const mic = useMic((s) => s.mic)
  const { phase, recording, trouble } = useRecorder()
  const section = sections.find((s) => s.id === params.get('section'))
  const [kind, setKind] = useState<'memo' | 'idea'>('memo')
  const memos = takes?.filter((t) => t.kind === 'memo' || t.kind === 'idea') ?? []
  const shown = section ? memos.filter((t) => t.sectionId === section.id) : memos
  const record = async () => {
    if (mic) await startTake(mic, { songId: song.id, sectionId: section?.id ?? null, kind })
  }
  useEffect(() => () => {
    if (isBusy()) void stopTake()
  }, [])
  return (
    <>
      <h2 className="text-4xl">Melody ideas</h2>
      <p className="mt-2 max-w-2xl text-dust">Catch a tune before it slips away. Hum it, la-la it, or play it. It doesn’t have to be good.</p>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <MicPanel />
        <section aria-label="Record an idea" className="panel p-5">
          <label className="block max-w-xs">
            <span className="mb-1 block text-sm text-dust">For which part?</span>
            <select aria-label="For which part?" className="field" disabled={phase !== 'idle'} value={section?.id ?? ''} onChange={(e) => setParams(e.target.value ? { section: e.target.value } : {}, { replace: true })}>
              <option value="">The whole song</option>
              {sections.map((s) => <option key={s.id} value={s.id}>{s.name || 'Unnamed section'}</option>)}
            </select>
          </label>
          <label className="mt-3 block max-w-xs">
            <span className="mb-1 block text-sm text-dust">What is it?</span>
            <select aria-label="What kind of idea?" className="field" disabled={phase !== 'idle'} value={kind} onChange={(e) => setKind(e.target.value as 'memo' | 'idea')}>
              <option value="memo">Sung or hummed (voice memo)</option>
              <option value="idea">Played (instrumental idea)</option>
            </select>
          </label>
          {section?.lyrics.trim() && <p className="mt-4 rounded-lg bg-room p-3 whitespace-pre-line">{section.lyrics.trimEnd()}</p>}
          {trouble && <p role="alert" className="mt-4 text-alarm">{trouble}</p>}
          <div className="mt-5">
            {recording ? (
              <>
                <LiveTake recording={recording} paused={false} />
                <button type="button" className="btn btn-big btn-main mt-4" disabled={phase === 'saving'} onClick={() => void stopTake()}>Stop</button>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" className="btn btn-big btn-rec" disabled={!mic || phase !== 'idle'} onClick={() => void record()}>
                  <span aria-hidden className="size-4 rounded-full bg-current" />Record
                </button>
                {!mic && <span className="text-dust">Turn on the microphone first.</span>}
              </div>
            )}
          </div>
        </section>
      </div>
      <h3 className="mt-10 text-3xl">{section ? `Ideas for ${section.name || 'this section'}` : 'All ideas for this song'}</h3>
      {shown.length === 0 && <div className="mt-3 max-w-2xl"><NextStep>record ten seconds of humming over the first line. Then try it a second way.</NextStep></div>}
      <TakeList takes={shown} below={(t) => <MemoNotes take={t} sections={sections} />} />
    </>
  )
}

function MemoNotes({ take, sections }: { take: Take; sections: Section[] }) {
  const notes = useDraft(`take:${take.id}:notes`, take.notes, (v) => updateTake(take.id, { notes: v }))
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-[14rem_minmax(0,1fr)]">
      <label>
        <span className="mb-1 block text-sm text-dust">Part</span>
        <select aria-label={`Part for ${take.name}`} className="field" value={sections.some((s) => s.id === take.sectionId) ? take.sectionId! : ''} onChange={(e) => void attempt('Moving the idea', () => trackWrite(() => updateTake(take.id, { sectionId: e.target.value || null })))}>
          <option value="">The whole song</option>
          {sections.map((s) => <option key={s.id} value={s.id}>{s.name || 'Unnamed section'}</option>)}
        </select>
      </label>
      <label>
        <span className="mb-1 block text-sm text-dust">Notes</span>
        <textarea aria-label={`Notes for ${take.name}`} rows={1} className="field write" placeholder="Slower, starts on the low note" value={notes.value} onChange={(e) => notes.onChange(e.target.value)} onBlur={notes.onBlur} />
      </label>
    </div>
  )
}
