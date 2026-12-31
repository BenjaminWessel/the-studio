import { expect, test } from '@playwright/test'

/**
 * Exercises the audio code directly, in a real browser audio engine. A small development
 * server hands out the source files one by one so the page can import them.
 */
test.use({ baseURL: 'http://localhost:4322', launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } })
test.beforeEach(({ page }) => page.goto('/'))

type MixModule = typeof import('../src/audio/mix')
type MixdownModule = typeof import('../src/audio/mixdown')
type PlayerModule = typeof import('../src/audio/player')
type ContextModule = typeof import('../src/audio/context')

test('tracks start on the same sample and are still together after five minutes', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { Mix } = (await import('/src/audio/mix.ts' as string)) as MixModule
    const rate = 48000
    const seconds = 300
    const context = new OfflineAudioContext(2, rate * seconds, rate)
    // Both tracks have a spike at the same musical moments. One was started later and corrected for delay.
    const spikes = [2, 60, 151.5, 240, 299]
    const make = (id: string, start: number, pan: number) => {
      const buffer = new AudioBuffer({ length: rate * seconds, sampleRate: rate, numberOfChannels: 1 })
      for (const s of spikes) buffer.getChannelData(0)[Math.round((s - start) * rate)] = 1
      return { id, buffer, start, volume: 1, pan, muted: false, solo: false }
    }
    new Mix(context, [make('a', 0, -1), make('b', 1.5 - 0.0825, 1), make('c', -0.08, 1)], 0, 0)
    const out = await context.startRendering()
    const where = (channel: number) => {
      const found: [number, number][] = []
      out.getChannelData(channel).forEach((v, i) => { if (Math.abs(v) > 0.01) found.push([i, Math.round(v * 100) / 100]) })
      return found
    }
    return { left: where(0), right: where(1), expected: spikes.map((s) => s * rate) }
  })
  expect(result.left).toEqual(result.expected.map((f) => [f, 1]))
  // A height of 2 means both right-hand tracks landed on the very same sample.
  expect(result.right).toEqual(result.expected.map((f) => [f, 2]))
})

test('what you hear is what gets exported, for volume, pan, mute and solo', async ({ page }) => {
  test.setTimeout(45000)
  const differences = await page.evaluate(async () => {
    const { Player } = (await import('/src/audio/player.ts' as string)) as PlayerModule
    const { renderMix } = (await import('/src/audio/mixdown.ts' as string)) as MixdownModule
    const { getAudioContext } = (await import('/src/audio/context.ts' as string)) as ContextModule
    const context = await getAudioContext()
    const rate = context.sampleRate
    const code = `registerProcessor('tap', class extends AudioWorkletProcessor {
      process([input]) { if (input.length) this.port.postMessage({ frame: currentFrame, channels: input.map((c) => c.slice()) }); return true }
    })`
    await context.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
    const tap = new AudioWorkletNode(context, 'tap', { numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' })
    const connect = AudioNode.prototype.connect as (...a: unknown[]) => unknown
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (args[0] === context.destination) connect.call(this, tap)
      return connect.apply(this, args)
    } as typeof AudioNode.prototype.connect

    const tone = (hz: number) => {
      const buffer = new AudioBuffer({ length: rate, sampleRate: rate, numberOfChannels: 1 })
      buffer.getChannelData(0).forEach((_, i, d) => { d[i] = Math.sin((2 * Math.PI * hz * i) / rate) * 0.3 })
      return buffer
    }
    const base = [220, 330, 495].map((hz, i) => ({ id: String(i), buffer: tone(hz), start: i * 0.1, volume: 1, pan: 0, muted: false, solo: false }))
    const cases = [
      base,
      base.map((t, i) => ({ ...t, volume: [0.2, 1.3, 0.6][i]!, pan: [-1, 0.4, 1][i]! })),
      base.map((t, i) => ({ ...t, muted: i === 1 })),
      base.map((t, i) => ({ ...t, solo: i > 0, muted: i === 2, pan: -0.5 })),
    ]
    const results: { difference: number; loudness: number }[] = []
    for (const [n, target] of cases.entries()) {
      for (const changeWhilePlaying of [false, true]) {
        const player = new Player()
        player.setTracks(changeWhilePlaying ? cases[(n + 1) % cases.length]! : target)
        const blocks: { frame: number; channels: Float32Array[] }[] = []
        tap.port.onmessage = (e) => blocks.push(e.data as { frame: number; channels: Float32Array[] })
        const at = await player.play()
        if (changeWhilePlaying) player.setTracks(target)
        await new Promise((r) => setTimeout(r, 1500))
        player.stop()
        const mix = await renderMix(target, rate)
        const start = Math.round(at * rate)
        // Changes glide over a few hundredths of a second, so compare once they've settled.
        const settled = changeWhilePlaying ? rate * 0.3 : 0
        let difference = 0
        let loudness = 0
        let checked = 0
        for (const { frame, channels } of blocks) {
          for (let i = 0; i < 128; i++) {
            const k = frame + i - start
            if (k < settled || k >= mix.channels[0].length) continue
            checked++
            for (const c of [0, 1]) {
              const exported = mix.channels[c]![k]! * 10 ** (mix.turnedDownDb / 20)
              difference = Math.max(difference, Math.abs((channels[c] ?? channels[0]!)[i]! - exported))
              loudness = Math.max(loudness, Math.abs(exported))
            }
          }
        }
        if (checked < rate * 0.8) throw new Error(`Only ${checked} samples were compared`)
        results.push({ difference, loudness })
      }
    }
    return results
  })
  expect(differences).toHaveLength(8)
  for (const { difference, loudness } of differences) {
    expect(loudness).toBeGreaterThan(0.1)
    expect(difference).toBeLessThan(0.001)
  }
})
