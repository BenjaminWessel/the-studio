import { LessonLink } from '../../components/LessonLink'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { formatTime, songTitle } from '../../components/format'
import { NextStep } from '../../components/NextStep'
import { SaveStatus } from '../../components/SaveStatus'
import { Term } from '../../components/Term'
import { Waveform } from '../../components/Waveform'
import { useBeginnerMode, useSongs, useTake, useTakes } from '../../data/hooks'
import { KIND_NAMES, takeSeconds } from '../../data/takes'
import { TAKE_KINDS, type Take, type TakeKind } from '../../data/types'
import { useMic } from '../../studio/mic'
import { isBusy, pauseTake, resumeTake, startTake, stopTake, useRecorder } from '../../studio/recorder'
import { LiveTake } from './LiveTake'
import { MicPanel } from './MicPanel'
import { TakeList } from './TakeList'
import { UntestedNote } from './UntestedNote'
import { useTakePlayer } from './useTakePlayer'

const LESSON_FOR: Partial<Record<TakeKind, string>> = { guitar: 'guitar-mic', vocal: 'vocals-mic', harmonica: 'harmonica-mic' }

export function RecordingPage() {
  const [params, setParams] = useSearchParams()
  const songs = useSongs()
  const navigate = useNavigate()
  const takes = useTakes()
  const beginner = useBeginnerMode()
  const mic = useMic((s) => s.mic)
  const { phase, recording, lastTakeId, trouble } = useRecorder()
  const [kind, setKind] = useState<TakeKind>('guitar')
  const [name, setName] = useState('')
  const songId = songs?.some((s) => s.id === params.get('song')) ? params.get('song') : null
  const latest = useTake(lastTakeId)
  const ready = latest?.state === 'ready' && latest.deletedAt === null ? latest : null
  const busy = phase !== 'idle'

  // Leaving the room ends the take and keeps it, rather than recording unseen.
  useEffect(() => () => {
    if (isBusy()) void stopTake()
  }, [])

  const record = async () => {
    if (!mic) return
    if (await startTake(mic, { songId, kind, name })) setName('')
  }
  const shown = takes?.filter((t) => !songId || t.songId === songId)

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-5xl">Recording Room</h1>
        <SaveStatus />
      </div>
      <UntestedNote />
      {beginner && !busy && !ready && (
        <p className="mt-4 max-w-3xl text-lg">
          Let’s record your first guitar track. First, make sure your microphone is connected. Then press the red record button.
          Play something you know. When you’re finished, press stop.
        </p>
      )}

      {!busy && (
        <section aria-labelledby="layers-heading" className="wood mt-6 flex max-w-3xl flex-wrap items-end gap-4 rounded-lg p-5">
          <div className="min-w-64 flex-1">
            <h2 id="layers-heading" className="text-2xl">Build a song in layers</h2>
            <p className="mt-1">Guitar first, then your voice, then harmonica, with a click to keep time.</p>
          </div>
          {songId ? <Link className="btn btn-main" to={`/recording/${songId}`}>Open its tracks</Link> : songs?.length ? (
            <label>
              <span className="mb-1 block text-sm">Choose a song</span>
              <select aria-label="Open a song’s tracks" className="field" value="" onChange={(e) => navigate(`/recording/${e.target.value}`)}>
                <option value="" disabled>Pick one to open its tracks</option>
                {songs.map((s) => <option key={s.id} value={s.id}>{songTitle(s)}</option>)}
              </select>
            </label>
          ) : <Link className="btn btn-main" to="/songs">Start a song first</Link>}
        </section>
      )}

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <MicPanel />
        <section aria-labelledby="take-heading" className="panel p-5">
          <h2 id="take-heading" className="text-2xl">Record a <Term id="take">take</Term></h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <label>
              <span className="mb-1 block text-sm text-dust">What are you recording?</span>
              <select aria-label="What are you recording?" className="field" disabled={busy} value={kind} onChange={(e) => setKind(e.target.value as TakeKind)}>
                {TAKE_KINDS.map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-sm text-dust">For which song?</span>
              <select aria-label="For which song?" className="field" disabled={busy} value={songId ?? ''} onChange={(e) => setParams(e.target.value ? { song: e.target.value } : {}, { replace: true })}>
                <option value="">No song yet</option>
                {songs?.map((s) => <option key={s.id} value={s.id}>{songTitle(s)}</option>)}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-sm text-dust">Name (optional)</span>
              <input className="field" disabled={busy} placeholder="Named for you if empty" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
          </div>
          {!busy && <div className="mt-3"><LessonLink lesson={LESSON_FOR[kind] ?? 'first-recording'} /></div>}
          {trouble && <p role="alert" className="mt-4 text-alarm">{trouble}</p>}
          <div className="mt-6">
            {recording ? (
              <>
                <LiveTake recording={recording} paused={phase === 'paused'} />
                <div className="mt-5 flex flex-wrap gap-3">
                  <button type="button" className="btn btn-big btn-main" disabled={phase === 'saving'} onClick={() => void stopTake()}>Stop</button>
                  {phase === 'paused'
                    ? <button type="button" className="btn btn-big btn-rec" onClick={resumeTake}>Resume</button>
                    : <button type="button" className="btn btn-big" disabled={phase === 'saving'} onClick={pauseTake}>Pause</button>}
                </div>
                {beginner && <p className="mt-3 text-dust">Stop finishes and saves the take. Pause lets you catch your breath and carry on in the same take.</p>}
              </>
            ) : (
              <Ready key={ready?.id ?? 'none'} take={ready} canRecord={!!mic && !busy} onRecord={() => void record()} />
            )}
          </div>
        </section>
      </div>

      <section className="mt-10">
        <h2 className="text-3xl">{songId ? 'Recordings for this song' : 'All recordings'}</h2>
        {shown?.length === 0 && <p className="mt-3 text-dust">Nothing recorded yet.</p>}
        {ready && !busy && (
          <div className="mt-4 max-w-3xl"><NextStep>play it back. If you’d like another go, press Record again. This take stays safe either way.</NextStep></div>
        )}
        {shown && <TakeList takes={shown} showSong={!songId} />}
        {songId && <Link className="btn mt-6" to={`/songs/${songId}`}>Open the song</Link>}
      </section>
    </>
  )
}

/** Record, plus the usual controls for the take you just made. */
function Ready({ take, canRecord, onRecord }: { take: Take | null; canRecord: boolean; onRecord: () => void }) {
  return (
    <>
      {take ? <JustRecorded take={take} record={<RecordButton can={canRecord} onRecord={onRecord} />} /> : (
        <div className="flex flex-wrap items-center gap-4">
          <RecordButton can={canRecord} onRecord={onRecord} />
          {!canRecord && <span className="text-dust">Turn on the microphone first.</span>}
        </div>
      )}
    </>
  )
}

const RecordButton = ({ can, onRecord }: { can: boolean; onRecord: () => void }) => (
  <button type="button" className="btn btn-big btn-rec" disabled={!can} onClick={onRecord}>
    <span aria-hidden className="size-4 rounded-full bg-current" />Record
  </button>
)

function JustRecorded({ take, record }: { take: Take; record: React.ReactNode }) {
  const player = useTakePlayer(take)
  return (
    <>
      <p className="font-semibold">{take.name} <span className="font-normal text-dust">({formatTime(takeSeconds(take))}, saved)</span></p>
      <Waveform className="mt-2 h-24" peaks={take.peaks} seconds={takeSeconds(take)} getPosition={player.position} playing={player.playing} onSeek={player.seek} label="Position in the new take" />
      <p className="mt-1 text-sm text-dust">Click the <Term id="waveform">waveform</Term> to jump to that spot.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        {record}
        <button type="button" className="btn btn-big" disabled={player.playing} onClick={player.play}>Play</button>
        <button type="button" className="btn btn-big" disabled={!player.playing} onClick={player.pause}>Pause</button>
        <button type="button" className="btn btn-big" onClick={player.stop}>Stop</button>
      </div>
    </>
  )
}
