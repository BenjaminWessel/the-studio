import { LessonLink } from '../../components/LessonLink'
import { useEffect, useRef, useState } from 'react'
import { describeLevel, toDb, type Level } from '../../audio/levels'
import type { InputProblem, MicInput } from '../../audio/input'
import { Player } from '../../audio/player'
import { Term } from '../../components/Term'
import { closeMic, listenBriefly, openMic, useMic } from '../../studio/mic'
import { claimPlayback, plainTrack } from '../../studio/playback'
import { isBusy, useRecorder } from '../../studio/recorder'

const PROBLEMS: Record<InputProblem, { title: string; help: string }> = {
  denied: {
    title: 'The browser isn’t allowed to use the microphone',
    help: 'Click the icon at the left end of the address bar, set Microphone to Allow, then try again. On Windows, also check Settings, Privacy & security, Microphone.',
  },
  missing: { title: 'No microphone was found', help: 'Plug one in, or check that the one in your computer is switched on in your sound settings. Then try again.' },
  busy: { title: 'Another program is using the microphone', help: 'Close other apps that might be using it, such as a video call, then try again.' },
  unsupported: { title: 'This browser can’t record', help: 'Open the studio in an up-to-date Chrome or Edge on a computer.' },
  failed: { title: 'The microphone didn’t start', help: 'Unplug it and plug it back in, then try again. Reloading the page can help too.' },
}

const LEVELS: Record<Level, { text: string; color: string }> = {
  silent: { text: 'No sound yet. Play or sing something.', color: 'bg-edge' },
  quiet: { text: 'Too quiet. Move closer to the microphone, or turn its volume up.', color: 'bg-dust' },
  good: { text: 'Good. That’s a healthy level.', color: 'bg-amber' },
  loud: { text: 'Too loud. Move back a little, or turn the microphone down.', color: 'bg-alarm' },
}

export function LevelMeter({ mic }: { mic: MicInput }) {
  const [peak, setPeak] = useState(0)
  const [held, setHeld] = useState(0)
  useEffect(() => {
    let recent: { at: number; peak: number }[] = []
    return mic.onLevel((p) => {
      const now = performance.now()
      recent = [...recent.filter((r) => now - r.at < 1500), { at: now, peak: p }]
      setPeak(p)
      setHeld(Math.max(...recent.map((r) => r.peak)))
    })
  }, [mic])
  const level = describeLevel(held)
  const width = Math.max(0, Math.min(100, ((toDb(peak) + 60) / 60) * 100))
  return (
    <div>
      <div role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)} aria-valuetext={LEVELS[level].text} className="relative h-5 overflow-hidden rounded bg-room">
        <div className={`h-full ${LEVELS[level].color}`} style={{ width: `${width}%` }} />
        {/* The good range runs from -30 to -3 dB. */}
        <div className="absolute inset-y-0 border-x-2 border-cream/60" style={{ left: '50%', right: '5%' }} />
      </div>
      <p className="mt-1 text-sm" data-level={level}>{LEVELS[level].text}</p>
    </div>
  )
}

/** Turning the microphone on, choosing which one, and checking it works. */
export function MicPanel({ simple }: { simple?: boolean } = {}) {
  const { mic, opening, problem, lost, devices } = useMic()
  const busy = useRecorder((s) => s.phase !== 'idle')
  useEffect(() => () => {
    if (!isBusy()) closeMic()
  }, [])

  return (
    <section aria-labelledby="mic-heading" className="panel p-5">
      <h2 id="mic-heading" className="text-2xl">Microphone</h2>
      {lost && !problem && <p role="alert" className="mt-3 text-alarm">The microphone stopped working. Check that it’s plugged in, then turn it on again.</p>}
      {problem && (
        <div role="alert" className="mt-3">
          <p className="font-semibold text-alarm">{PROBLEMS[problem].title}</p>
          <p className="mt-1 text-dust">{PROBLEMS[problem].help}</p>
        </div>
      )}
      {!mic ? (
        <>
          {!problem && !lost && <p className="mt-2 text-dust">The browser will ask if the studio may use it. Choose Allow. It’s only on while you’re in this room, and nothing you record leaves this computer.</p>}
          <button type="button" className="btn btn-main mt-4" disabled={opening} onClick={() => void openMic()}>
            {opening ? 'Waiting for the browser…' : problem || lost ? 'Try again' : 'Turn on the microphone'}
          </button>
        </>
      ) : (
        <div className="mt-3 space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm text-dust">Which microphone?</span>
            <select aria-label="Which microphone?" className="field" disabled={busy} value={mic.deviceId} onChange={(e) => void openMic(e.target.value)}>
              {!devices.some((d) => d.id === mic.deviceId) && <option value={mic.deviceId}>{mic.label}</option>}
              {devices.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
          </label>
          <div>
            <p className="mb-1 text-sm text-dust"><Term id="level">Level</Term> (aim for between the two lines)</p>
            <LevelMeter mic={mic} />
          </div>
          {!simple && <LessonLink lesson="level" />}
          {mic.stillProcessing.length > 0 && (
            <p role="status" className="text-sm text-alarm">
              This microphone still has {mic.stillProcessing.join(' and ')} on. That’s made for phone calls and can make music sound wobbly.
              Look for “audio enhancements” in your computer’s sound settings and turn them off, or try another microphone.
            </p>
          )}
          {!simple && <MicTest key={mic.deviceId} mic={mic} disabled={busy} />}
        </div>
      )}
    </section>
  )
}

const TEST_SECONDS = 4

/** Records a few seconds without saving them and plays them straight back. */
function MicTest({ mic, disabled }: { mic: MicInput; disabled: boolean }) {
  const [step, setStep] = useState<'ready' | 'listening' | 'playing' | 'silent'>('ready')
  const player = useRef<Player | null>(null)
  useEffect(() => () => player.current?.stop(), [])

  const run = async () => {
    setStep('listening')
    const heard = await listenBriefly(mic, TEST_SECONDS)
    if (!heard.some((s) => Math.abs(s) > 0.001)) {
      setStep('silent')
      return
    }
    const buffer = mic.context.createBuffer(1, heard.length, mic.context.sampleRate)
    buffer.copyToChannel(heard, 0)
    const p = (player.current = new Player())
    p.setTracks([plainTrack('test', buffer)])
    claimPlayback(p)
    setStep('playing')
    await p.play()
    p.subscribe(() => { if (!p.isPlaying()) setStep('ready') })
  }
  return (
    <div>
      <button type="button" className="btn" disabled={disabled || step === 'listening' || step === 'playing'} onClick={() => void run()}>
        {step === 'listening' ? 'Listening… play something' : step === 'playing' ? 'Playing it back' : 'Test it for 4 seconds'}
      </button>
      <p aria-live="polite" className="mt-1 text-sm text-dust">
        {step === 'silent' ? 'Nothing was heard. Try another microphone in the list above.' : 'You’ll hear yourself played back. Nothing is saved.'}
      </p>
    </div>
  )
}
