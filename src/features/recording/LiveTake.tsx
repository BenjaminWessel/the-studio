import { useEffect, useState } from 'react'
import { formatTime } from '../../components/format'
import { Waveform } from '../../components/Waveform'
import type { Recording } from '../../studio/recording'

/** The clock and moving picture while a take is being recorded. */
export function LiveTake({ recording, paused }: { recording: Recording; paused: boolean }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 80)
    return () => clearInterval(timer)
  }, [])
  const recent = recording.recentPeaks(800)
  return (
    <div>
      <p className="font-display text-4xl font-semibold tabular-nums">
        {!paused && <span aria-hidden className="mr-3 inline-block size-5 rounded-full bg-rec" />}
        <span role="timer">{formatTime(recording.seconds)}</span>
        <span className="ml-3 font-sans text-lg font-normal text-dust">{paused ? 'Paused' : 'Recording'}</span>
      </p>
      <Waveform className="mt-3 h-24" label="Sound coming in" seconds={8} peaks={[...Array<number>(800 - recent.length).fill(0), ...recent]} />
    </div>
  )
}
