import { create } from 'zustand'
import type { MicInput } from '../audio/input'
import type { NewTake } from '../data/takes'
import { useMic, watchMic } from './mic'
import { stopPlayback } from './playback'
import { Recording } from './recording'

interface RecorderState {
  phase: 'idle' | 'starting' | 'recording' | 'paused' | 'saving'
  recording: Recording | null
  /** The newest finished take, and what went wrong with it if anything did. */
  lastTakeId: string | null
  trouble: string | null
}

export const useRecorder = create<RecorderState>(() => ({ phase: 'idle', recording: null, lastTakeId: null, trouble: null }))
const set = useRecorder.setState
const get = useRecorder.getState

export const isBusy = () => get().phase !== 'idle'

export async function startTake(
  mic: MicInput, info: Omit<NewTake, 'sampleRate' | 'device'>, options: { cue?: () => Promise<number>; keepPlaying?: boolean } = {},
): Promise<Recording | null> {
  if (isBusy()) return null
  if (!options.keepPlaying) stopPlayback()
  set({ phase: 'starting', trouble: null })
  try {
    const recording = await Recording.begin(mic, info, options.cue)
    recording.onCutShort = (why, takeId) => {
      const kept = takeId ? 'Everything up to that point is saved.' : 'Nothing had been recorded yet.'
      if (why === 'mic-lost') {
        mic.close()
        useMic.setState({ mic: null, lost: true })
      } else watchMic(mic)
      set({
        phase: 'idle', recording: null, lastTakeId: takeId ?? get().lastTakeId,
        trouble: why === 'mic-lost'
          ? `The microphone stopped partway through. ${kept} Check that it’s plugged in, then turn it on again.`
          : `Your computer ran out of room for the recording. ${kept} Make a backup, erase old recordings from the trash, then try again.`,
      })
    }
    set({ phase: 'recording', recording })
    return recording
  } catch (error) {
    console.error(error)
    set({ phase: 'idle', recording: null, trouble: 'The recording didn’t start, so nothing was saved. Try again. If it keeps happening, check Storage and backup to see if this browser is full.' })
    return null
  }
}

export function pauseTake() {
  get().recording?.pause()
  set({ phase: 'paused' })
}
export function resumeTake() {
  get().recording?.resume()
  set({ phase: 'recording' })
}

export async function stopTake(): Promise<string | null> {
  const { recording, phase } = get()
  if (!recording || phase === 'saving') return null
  set({ phase: 'saving' })
  let takeId: string | null = null
  try {
    takeId = await recording.finish()
    set({ trouble: takeId ? null : 'No sound arrived from the microphone, so there was nothing to save. Check the level meter, then try again.' })
  } catch (error) {
    console.error(error)
    set({ trouble: 'The end of that recording couldn’t be saved. Reload the page and the studio will offer to recover it.' })
  }
  const { mic } = useMic.getState()
  if (mic) watchMic(mic)
  set({ phase: 'idle', recording: null, lastTakeId: takeId ?? get().lastTakeId })
  return takeId
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (isBusy()) e.preventDefault()
  })
}
