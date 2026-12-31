import { create } from 'zustand'
import { getAudioContext } from '../audio/context'
import type { MicInput } from '../audio/input'
import { Metronome } from '../audio/metronome'
import type { MixTrack } from '../audio/mix'
import { renderMix, type Mixdown } from '../audio/mixdown'
import { Player } from '../audio/player'
import { placedAt, placeTake } from '../data/tracks'
import type { Take, TakeKind, Track } from '../data/types'
import { barSeconds, beatSeconds, DEFAULT_BPM, meterOf, type Meter } from '../music/rhythm'
import { delayFor } from './latency'
import { claimPlayback, loadBuffer } from './playback'
import { isBusy, startTake, stopTake, useRecorder } from './recorder'

export interface Row {
  track: Track
  take: Take | null
}

export interface ClickSettings {
  bpm: number
  meter: Meter
  /** Click along while playing and recording. */
  clickOn: boolean
  clickVolume: number
  /** Bars of clicks before recording starts. */
  countIn: 0 | 1 | 2
}

type Balance = Partial<Pick<Track, 'volume' | 'pan' | 'muted' | 'solo'>>

interface SessionState {
  /** The click is running by itself, for practice. */
  practising: boolean
  recordingTo: { takeId: string; trackId: string | null; from: number } | null
  problem: string | null
}

export const useSession = create<SessionState>(() => ({ practising: false, recordingTo: null, problem: null }))
const set = useSession.setState
const get = useSession.getState

export const player = new Player()
const metronome = new Metronome()
let click: ClickSettings = { bpm: DEFAULT_BPM, meter: meterOf(null), clickOn: true, clickVolume: 0.6, countIn: 1 }
let rows: Row[] = []
let live: Record<string, Balance> = {}
/** The track being re-recorded, which stays quiet so you don't play along with the old take. */
let quiet: string | null = null
const buffers = new Map<string, Promise<AudioBuffer>>()
let turn = 0
let startedAt = 0
let startedFrom = 0

async function mixTracks(): Promise<MixTrack[]> {
  const playing = rows.filter((r): r is Row & { take: Take } => r.take !== null && r.track.id !== quiet)
  const wanted = new Set(playing.map((r) => r.take.id))
  for (const id of buffers.keys()) if (!wanted.has(id)) buffers.delete(id)
  return Promise.all(playing.map(async ({ track, take }) => {
    let buffer = buffers.get(take.id)
    if (!buffer) {
      buffers.set(take.id, (buffer = loadBuffer(take)))
      buffer.catch(() => buffers.delete(take.id))
    }
    const { volume, pan, muted, solo } = { ...track, ...live[track.id] }
    return { id: track.id, buffer: await buffer, start: placedAt(take, track), volume, pan, muted, solo }
  }))
}

async function refresh() {
  const mine = ++turn
  const tracks = await mixTracks()
  if (mine === turn) player.setTracks(tracks)
}

/** Called whenever the saved tracks change. Sound is only loaded once something has been played. */
export function setRows(next: Row[]) {
  rows = next
  live = {}
  if (buffers.size) refresh().catch(console.error)
}

/** Hears a change right away, before it's saved. */
export function adjust(trackId: string, change: Balance) {
  live[trackId] = { ...live[trackId], ...change }
  if (buffers.size) refresh().catch(console.error)
}

export function setClick(next: ClickSettings) {
  const speedChanged = next.bpm !== click.bpm || next.meter !== click.meter || next.clickOn !== click.clickOn
  click = next
  metronome.setVolume(next.clickVolume)
  if (!speedChanged || isBusy()) return
  if (get().practising) void startPractice()
  else if (player.playing) void followClick()
}

async function followClick() {
  metronome.stop()
  const context = await getAudioContext()
  if (!player.playing || !click.clickOn) return
  metronome.start(context, { ...click, zeroAt: startedAt - startedFrom, from: Math.max(startedAt, context.currentTime + 0.05) })
}

export async function startPractice() {
  const context = await getAudioContext()
  metronome.setVolume(click.clickVolume)
  const at = context.currentTime + 0.1
  metronome.start(context, { ...click, zeroAt: at, from: at })
  set({ practising: true })
}
export function stopPractice() {
  metronome.stop()
  set({ practising: false })
}

export async function play() {
  if (isBusy()) return
  stopPractice()
  claimPlayback(player)
  await refresh()
  const at = await player.play()
  startedAt = at
  startedFrom = player.position
  await followClick()
}

export function pause() {
  player.pause()
}
export function stop() {
  player.stop()
}
export function seek(seconds: number) {
  if (isBusy()) return
  const was = player.playing
  if (was) player.pause()
  player.seek(seconds)
  if (was) void play()
}

/** Beats left before recording starts, or 0 once it has. */
export function countdown(context: AudioContext | undefined) {
  const to = get().recordingTo
  if (!to || !context) return 0
  return Math.max(0, Math.ceil((startedAt - context.currentTime) / beatSeconds(click.bpm) - 0.02))
}

/** Records from the current spot while the other tracks play. */
export async function record(mic: MicInput, { songId, kind, trackId }: { songId: string; kind: TakeKind; trackId: string | null }) {
  if (isBusy()) return
  stopPractice()
  claimPlayback(player)
  player.pause()
  quiet = trackId
  await refresh()
  const bar = barSeconds(click.bpm, click.meter)
  const onGrid = click.clickOn || click.countIn > 0
  // With a click, start at the top of a bar so "one" is really one.
  const from = onGrid ? Math.floor(player.position / bar + 1e-6) * bar : player.position
  player.seek(from)
  const delay = await delayFor(mic)
  const recording = await startTake(mic, { songId, kind, start: from, latencyMs: delay.ms }, {
    keepPlaying: true,
    cue: async () => {
      const wait = click.countIn * bar
      startedAt = await player.play({ at: (c) => c.currentTime + 0.25 + wait, openEnded: true })
      startedFrom = from
      metronome.setVolume(click.clickVolume)
      if (onGrid) {
        metronome.start(mic.context, {
          ...click, zeroAt: startedAt - from, from: startedAt - wait, until: click.clickOn ? Infinity : startedAt,
        })
      }
      return Math.round(startedAt * mic.context.sampleRate)
    },
  })
  if (recording) set({ recordingTo: { takeId: recording.takeId, trackId, from }, problem: null })
  else settle(from)
}

function settle(from: number) {
  metronome.stop()
  player.pause()
  player.seek(from)
  quiet = null
  if (buffers.size) refresh().catch(console.error)
}

// However a take ends, even by a pulled plug, the tracks stop and the take lands on its track.
useRecorder.subscribe((now) => {
  const to = get().recordingTo
  if (!to) return
  if (now.phase === 'saving') {
    metronome.stop()
    player.pause()
  }
  if (now.phase !== 'idle') return
  set({ recordingTo: null })
  settle(to.from)
  if (now.lastTakeId !== to.takeId) return
  placeTake(to.takeId, to.trackId).catch((error: unknown) => {
    console.error(error)
    set({ problem: 'Your recording is saved with the song, but it didn’t go onto a track. You’ll find it below, under recordings that aren’t on a track.' })
  })
})

player.subscribe(() => {
  if (!player.playing && !get().practising && !isBusy()) metronome.stop()
})

export async function mixdown(): Promise<Mixdown> {
  const tracks = await mixTracks()
  return renderMix(tracks, Math.max(44100, ...tracks.map((t) => t.buffer.sampleRate)))
}

/** Leaving the room keeps any take in progress and lets go of the sound in memory. */
export function closeSession() {
  if (get().recordingTo) void stopTake()
  stopPractice()
  player.stop()
  player.setTracks([])
  rows = []
  live = {}
  buffers.clear()
}
