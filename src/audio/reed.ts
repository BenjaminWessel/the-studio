import { hzOf } from '../music/notes'

let shape: { context: BaseAudioContext; wave: PeriodicWave } | null = null

/** A simple reed-like tone. A preview of the pitch, not a recording of a harmonica. */
export function reedTone(context: BaseAudioContext, out: AudioNode, midi: number, at: number, seconds: number) {
  if (shape?.context !== context) {
    const overtones = [0, 1, 0.75, 0.6, 0.35, 0.3, 0.18, 0.14, 0.08, 0.06, 0.04]
    shape = { context, wave: context.createPeriodicWave(new Float32Array(overtones.length), Float32Array.from(overtones)) }
  }
  const tone = context.createOscillator()
  tone.setPeriodicWave(shape.wave)
  tone.frequency.value = hzOf(midi)
  const gain = context.createGain()
  const end = at + seconds
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(0.22, at + 0.03)
  gain.gain.setValueAtTime(0.22, Math.max(at + 0.03, end - 0.05))
  gain.gain.linearRampToValueAtTime(0, end)
  tone.connect(gain).connect(out)
  tone.start(at)
  tone.stop(end + 0.01)
  return tone
}
