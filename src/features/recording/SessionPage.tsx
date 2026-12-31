import { LessonLink } from '../../components/LessonLink'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ConfirmDialog } from '../../components/Dialog'
import { download } from '../../components/download'
import { formatTime, songTitle } from '../../components/format'
import { attempt, notify } from '../../components/notices'
import { SaveStatus } from '../../components/SaveStatus'
import { Term } from '../../components/Term'
import { wavBlob } from '../../audio/wav'
import { trackWrite } from '../../data/drafts'
import { useBeginnerMode, useSetting, useSong, useSongTakes, useTracks } from '../../data/hooks'
import { updateSong } from '../../data/songs'
import { takeSeconds } from '../../data/takes'
import { keepMix } from '../../studio/keepMix'
import { placedAt, placeTake } from '../../data/tracks'
import type { Song, Take, TakeKind, Track } from '../../data/types'
import { barSeconds, DEFAULT_BPM, meterOf } from '../../music/rhythm'
import { useDelay, useMeasuring } from '../../studio/latency'
import { useMic } from '../../studio/mic'
import { stopTake, useRecorder } from '../../studio/recorder'
import {
  closeSession, countdown, mixdown, pause, play, player, record, seek, setClick, setRows, stop, useSession, type ClickSettings, type Row,
} from '../../studio/session'
import { fileName } from '../../words/export'
import { DelayPanel } from './DelayPanel'
import { LiveTake } from './LiveTake'
import { MetronomePanel } from './MetronomePanel'
import { MicPanel } from './MicPanel'
import { TakeList } from './TakeList'
import { UntestedNote } from './UntestedNote'
import { TrackRow } from './TrackRow'
import { usePlayhead, useSessionPlaying } from './usePlayhead'
import { Walkthrough } from './Walkthrough'

export function SessionPage() {
  const { songId = '' } = useParams()
  const song = useSong(songId)
  const tracks = useTracks(songId)
  const takes = useSongTakes(songId)
  if (song === undefined || !tracks || !takes) return null
  if (song === null || song.deletedAt !== null) {
    return (
      <>
        <h1 className="text-4xl">That song isn’t here</h1>
        <p className="mt-3 text-dust">It may be in the trash, or in another browser.</p>
        <Link className="btn btn-main mt-6" to="/recording">Back to the Recording Room</Link>
      </>
    )
  }
  return <Session key={song.id} song={song} tracks={tracks} takes={takes} />
}

const NEW: { value: string; kind: TakeKind; label: string }[] = [
  { value: 'new:guitar', kind: 'guitar', label: 'New guitar track' },
  { value: 'new:vocal', kind: 'vocal', label: 'New vocal track' },
  { value: 'new:harmonica', kind: 'harmonica', label: 'New harmonica track' },
  { value: 'new:other', kind: 'other', label: 'New track, something else' },
]

function Session({ song, tracks, takes }: { song: Song; tracks: Track[]; takes: Take[] }) {
  const beginner = useBeginnerMode()
  const { mic, devices } = useMic()
  const delay = useDelay(mic, devices)
  const { phase, recording, trouble } = useRecorder()
  const { recordingTo, problem } = useSession()
  const measuring = useMeasuring((s) => s.measuring)
  const playing = useSessionPlaying()
  const busy = phase !== 'idle' || measuring
  const [target, setTarget] = useState('new:guitar')
  const [reminded, setReminded] = useState(false)
  const [asking, setAsking] = useState(false)
  const controls = useRef<HTMLElement>(null)
  useEffect(() => {
    if (recordingTo) controls.current?.scrollIntoView({ block: 'nearest' })
  }, [recordingTo])

  const rows = useMemo<Row[]>(() => tracks.map((track) => ({ track, take: takes.find((t) => t.id === track.takeId) ?? null })), [tracks, takes])
  useEffect(() => setRows(rows), [rows])
  const clickOn = useSetting('clickOn', true)
  const clickVolume = useSetting('clickVolume', 0.6)
  const countIn = useSetting<ClickSettings['countIn']>('countIn', 1)
  const bpm = song.bpm ?? DEFAULT_BPM
  const meter = meterOf(song.timeSignature)
  useEffect(() => setClick({ bpm, meter, clickOn, clickVolume, countIn }), [bpm, meter, clickOn, clickVolume, countIn])
  useEffect(() => closeSession, [])

  const length = Math.max(0, ...rows.map(({ track, take }) => (take ? placedAt(take, track) + takeSeconds(take) : 0)))
  const shown = Math.max(20, length * 1.02)
  const onto = tracks.find((t) => t.id === target)
  const loose = takes.filter((t) => t.kind !== 'memo' && t.kind !== 'idea' && t.origin !== 'mix' && !tracks.some((track) => track.id === t.trackId))
  const hearsOthers = clickOn || rows.some((r) => r.take && r.track.id !== onto?.id && !r.track.muted)

  const start = () => {
    if (!mic) return
    const kind = onto?.kind ?? NEW.find((n) => n.value === target)?.kind ?? 'other'
    void attempt('Starting the recording', () => record(mic, { songId: song.id, kind, trackId: onto?.id ?? null }))
  }
  const press = () => (hearsOthers && !reminded ? setAsking(true) : start())

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link className="link" to="/recording">Recording Room</Link>
        <SaveStatus />
      </div>
      <h1 className="mt-3 text-4xl sm:text-5xl">{songTitle(song)}</h1>
      <p className="mt-2 text-dust">Record one <Term id="track">track</Term> at a time and hear them together. <Link className="link" to={`/songs/${song.id}`}>Open the song’s page</Link></p>
      {!recording && <UntestedNote />}
      {beginner && !recording && <Walkthrough takes={rows.map((r) => r.take)} measured={!!delay?.measured} />}

      <section ref={controls} aria-label="Controls" className="panel scroll-mt-4 mt-6 p-5">
        {recording ? (
          <CountIn mic={mic?.context}><LiveTake recording={recording} paused={false} /></CountIn>
        ) : <Ruler seconds={shown} length={length} bar={barSeconds(bpm, meter)} busy={busy} />}
        {(trouble ?? problem) && <p role="alert" className="mt-3 text-alarm">{trouble ?? problem}</p>}
        <div className="mt-4 flex flex-wrap items-end gap-3">
          {recordingTo || phase === 'saving' || phase === 'starting' ? (
            <button type="button" className="btn btn-big btn-main" disabled={phase !== 'recording'} onClick={() => void stopTake()}>Stop</button>
          ) : (
            <>
              <button type="button" className="btn btn-big btn-rec" disabled={!mic || busy} onClick={press}>
                <span aria-hidden className="size-4 rounded-full bg-current" />Record
              </button>
              <button type="button" className="btn btn-big" disabled={playing || busy || length === 0} onClick={() => void attempt('Playing the song', play)}>Play</button>
              <button type="button" className="btn btn-big" disabled={!playing} onClick={pause}>Pause</button>
              <button type="button" className="btn btn-big" disabled={busy} onClick={stop}>Stop</button>
              <label className="min-w-56">
                <span className="mb-1 block text-sm text-dust">Record onto</span>
                <select aria-label="Record onto" className="field" disabled={busy} value={onto || target.startsWith('new:') ? target : 'new:guitar'} onChange={(e) => setTarget(e.target.value)}>
                  {NEW.map((n) => <option key={n.value} value={n.value}>{n.label}</option>)}
                  {tracks.length > 0 && <optgroup label="Another take on">{tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>}
                </select>
              </label>
            </>
          )}
        </div>
        {!mic && !recording && <p className="mt-3 text-dust">Turn on the microphone below to record.</p>}
        {beginner && mic && !recording && <p className="mt-3 text-dust">Recording starts from the white line{clickOn || countIn > 0 ? ', at the start of that bar' : ''}. Press Stop to go back to the beginning.</p>}
      </section>

      <section aria-labelledby="tracks-heading" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="tracks-heading" className="text-3xl">Tracks</h2>
          {length > 0 && <ExportButton song={song} busy={busy} />}
        </div>
        {rows.length === 0 && <p className="mt-3 text-dust">No tracks yet. The first thing you record becomes one.</p>}
        <div className="mt-2"><LessonLink lesson={rows.length > 1 ? 'balance' : 'layers'} /></div>
        <ul className="mt-4 space-y-3">
          {rows.map((r) => <TrackRow key={r.track.id} row={r} takes={takes.filter((t) => t.trackId === r.track.id)} seconds={shown} busy={busy} />)}
        </ul>
      </section>

      <div className="mt-8 grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        <MicPanel />
        <DelayPanel busy={busy} />
        <MetronomePanel
          bpm={song.bpm} timeSignature={song.timeSignature} busy={busy} hasTracks={length > 0}
          onChange={(changes) => void attempt('Saving that change', () => trackWrite(() => updateSong(song.id, changes)))}
        />
      </div>

      {loose.length > 0 && (
        <section className="mt-10">
          <h2 className="text-3xl">Recordings not on a track</h2>
          <TakeList
            takes={loose}
            action={(t) => (
              <button type="button" className="btn btn-quiet" disabled={busy} aria-label={`Put ${t.name} on a track`} onClick={() => void attempt('Adding the track', () => placeTake(t.id))}>
                Put on a track
              </button>
            )}
          />
        </section>
      )}

      {asking && (
        <ConfirmDialog title="Headphones on?" confirm="They’re on. Record" onClose={() => setAsking(false)} onConfirm={() => { setReminded(true); start() }}>
          You’ll hear {length > 0 ? 'the other tracks' : 'the click'} while you record. Through speakers, the microphone would pick that up too, and you couldn’t take it out later. Headphones keep it in your ears.
        </ConfirmDialog>
      )}
    </>
  )
}

/** Shows the count-in, then the take itself. */
function CountIn({ mic, children }: { mic: AudioContext | undefined; children: React.ReactNode }) {
  const [left, setLeft] = useState(() => countdown(mic))
  useEffect(() => {
    const timer = setInterval(() => setLeft(countdown(mic)), 30)
    return () => clearInterval(timer)
  }, [mic])
  if (left === 0) return children
  return (
    <div className="h-36">
      <p className="text-dust">Get ready. You start in</p>
      <p role="timer" aria-label="Beats until recording" className="font-display text-7xl font-semibold text-amber">{left}</p>
    </div>
  )
}

/** The clock and the bar lines. Click it, or use the arrow keys, to move around the song. */
function Ruler({ seconds, length, bar, busy }: { seconds: number; length: number; bar: number; busy: boolean }) {
  const head = useRef<HTMLDivElement>(null)
  const clock = useRef<HTMLSpanElement>(null)
  const slider = useRef<HTMLDivElement>(null)
  usePlayhead(useCallback((at: number) => {
    head.current!.style.left = `${Math.min(100, (at / seconds) * 100)}%`
    clock.current!.textContent = formatTime(at)
    slider.current!.setAttribute('aria-valuenow', at.toFixed(1))
    slider.current!.setAttribute('aria-valuetext', `${formatTime(at)} of ${formatTime(length)}`)
  }, [seconds, length]))
  const every = [1, 2, 4, 8, 16, 32, 64].find((n) => (seconds / (n * bar)) <= 20) ?? 128
  const marks = Array.from({ length: Math.ceil(seconds / (bar * every)) }, (_, i) => i * every)
  const keys = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -bar, ArrowRight: bar, PageDown: -4 * bar, PageUp: 4 * bar }[e.key]
    if (by !== undefined) seek(Math.max(0, Math.min(length, player.position + by)))
    else if (e.key === 'Home') seek(0)
    else return
    e.preventDefault()
  }
  return (
    <>
      <p className="font-display text-4xl font-semibold tabular-nums"><span ref={clock} /> <span className="font-sans text-lg font-normal text-dust">of {formatTime(length)}</span></p>
      <div
        ref={slider} role="slider" tabIndex={0} aria-label="Position in the song" aria-disabled={busy} aria-valuemin={0} aria-valuemax={Math.round(length * 10) / 10} aria-valuenow={0}
        className="relative mt-2 h-9 cursor-pointer overflow-hidden rounded bg-room" onKeyDown={keys}
        onPointerDown={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          seek(((e.clientX - box.left) / box.width) * seconds)
        }}
      >
        {marks.map((m) => (
          <span key={m} aria-hidden className="absolute inset-y-0 border-l border-line pl-1 text-xs text-dust" style={{ left: `${((m * bar) / seconds) * 100}%` }}>{m + 1}</span>
        ))}
        <div ref={head} className="absolute inset-y-0 w-0.5 bg-cream" />
      </div>
      <p className="mt-1 text-sm text-dust">The small numbers count bars.</p>
    </>
  )
}

function ExportButton({ song, busy }: { song: Song; busy: boolean }) {
  const [working, setWorking] = useState(false)
  const run = async () => {
    setWorking(true)
    await attempt('Exporting the mix', async () => {
      const mix = await mixdown()
      if (mix.silent) return notify('That mix would be silent, so no file was made. Check that your tracks aren’t muted or turned all the way down.')
      download(wavBlob(mix.channels, mix.sampleRate), 'audio/wav', `${fileName(songTitle(song))} mix.wav`)
      // The file is what matters. If the disk is too full for a second copy, say so and carry on.
      const kept = await keepMix(song, mix).then(() => true, () => false)
      notify((mix.turnedDownDb > 0
        ? `Mix exported. Together your tracks were too loud for a file, so the whole mix was turned down by ${mix.turnedDownDb.toFixed(1)} decibels to keep it from crackling.`
        : 'Mix exported. It’s in your downloads folder.') + (kept ? ' A copy is in My Library.' : ' There wasn’t room to keep a copy in My Library.'))
    })
    setWorking(false)
  }
  return <button type="button" className="btn btn-main" disabled={busy || working} onClick={() => void run()}>{working ? 'Mixing…' : 'Export the mix as WAV'}</button>
}
