import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { formatTime } from './format'

/** Draws a waveform and, when `onSeek` is given, lets you jump by clicking or with the arrow keys. */
export function Waveform({ peaks, seconds, getPosition, playing, onSeek, label, className = 'h-20' }: {
  peaks: ArrayLike<number>
  seconds: number
  getPosition?: () => number
  playing?: boolean
  onSeek?: (seconds: number) => void
  label: string
  className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const slider = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = canvas.current!
    let frame = 0
    const draw = () => {
      const scale = window.devicePixelRatio || 1
      const width = Math.max(1, Math.round(el.clientWidth * scale))
      const height = Math.max(1, Math.round(el.clientHeight * scale))
      if (el.width !== width) el.width = width
      if (el.height !== height) el.height = height
      const g = el.getContext('2d')!
      g.clearRect(0, 0, width, height)
      const position = getPosition?.() ?? 0
      const playedTo = seconds > 0 ? (position / seconds) * width : 0
      const step = Math.max(2, Math.round(3 * scale))
      for (let x = 0; x < width; x += step) {
        const from = Math.floor((x / width) * peaks.length)
        const to = Math.max(from + 1, Math.floor(((x + step) / width) * peaks.length))
        let max = 0
        for (let i = from; i < to && i < peaks.length; i++) if (peaks[i]! > max) max = peaks[i]!
        // The square root lifts quiet playing so it can still be seen.
        const h = Math.max(scale, Math.sqrt(max / 255) * height * 0.95)
        g.fillStyle = x < playedTo ? '#eba545' : '#8b7766'
        g.fillRect(x, (height - h) / 2, step - scale, h)
      }
      if (getPosition) {
        g.fillStyle = '#eee3cd'
        g.fillRect(Math.min(width - 2 * scale, playedTo), 0, 2 * scale, height)
        slider.current?.setAttribute('aria-valuenow', position.toFixed(1))
        slider.current?.setAttribute('aria-valuetext', `${formatTime(position)} of ${formatTime(seconds)}`)
      }
      if (playing) frame = requestAnimationFrame(draw)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  })

  const picture = <canvas ref={canvas} aria-hidden className="block size-full" />
  if (!onSeek) return <div role="img" aria-label={label} className={className}>{picture}</div>

  const click = (e: PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    onSeek(((e.clientX - box.left) / box.width) * seconds)
  }
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 }[e.key]
    if (by !== undefined) onSeek(Math.max(0, Math.min(seconds, (getPosition?.() ?? 0) + by)))
    else if (e.key === 'Home') onSeek(0)
    else return
    e.preventDefault()
  }
  return (
    <div
      ref={slider} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={Math.round(seconds * 10) / 10} aria-valuenow={0}
      className={`cursor-pointer ${className}`} onPointerDown={click} onKeyDown={keys}
    >
      {picture}
    </div>
  )
}
