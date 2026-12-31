let context: AudioContext | null = null

/** The one clock everything is scheduled against. Call from a click, or the browser keeps it asleep. */
export async function getAudioContext(): Promise<AudioContext> {
  if (!context || context.state === 'closed') context = new AudioContext({ latencyHint: 'interactive' })
  if (context.state !== 'running') await context.resume()
  return context
}

export const canRecord = () =>
  'AudioWorkletNode' in globalThis && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
