import { strum } from './pluck'
import { reedTone } from './reed'

/**
 * Before-and-after examples for the lessons. The playing is computer-made, but every effect here is
 * really applied to it, and versions are matched in loudness so that "louder" can't pass for "better".
 */
export const DEMOS = {
  level: ['quiet', 'good', 'loud'],
  room: ['close', 'far'],
  timing: ['together', 'late'],
  balance: ['buried', 'balanced'],
  pan: ['middle', 'spread'],
  eq: ['before', 'after'],
  compression: ['before', 'after'],
  reverb: ['none', 'some', 'lots'],
  mastering: ['mix', 'matched', 'loud'],
} as const
export type DemoId = keyof typeof DEMOS
export type Stereo = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]

const RATE = 44100
const BEAT = 60 / 88
const SECONDS = 16 * BEAT

// G, C, D, G, four beats each, and a small tune over the top.
const CHORDS = [[43, 47, 50, 55, 59, 67], [48, 52, 55, 60, 64], [50, 57, 62, 66], [43, 47, 50, 55, 59, 67]]
const TUNE: [beat: number, midi: number, beats: number][] = [
  [0, 74, 1.5], [1.5, 71, 0.5], [2, 67, 2], [4, 72, 1.5], [5.5, 76, 0.5], [6, 72, 2],
  [8, 74, 1], [9, 69, 1], [10, 66, 2], [12, 71, 1], [13, 69, 1], [14, 67, 2],
]

type Wire = (context: OfflineAudioContext) => AudioNode
/** Builds sound into the node it's given and returns nothing. */
type Part = (context: OfflineAudioContext, out: AudioNode) => void

const strums: Part = (context, out) => CHORDS.forEach((notes, bar) => {
  for (const [beat, loudness] of [[0, 1], [1, 0.55], [2, 0.8], [2.5, 0.45], [3, 0.55]] as const) {
    strum(context, out, notes, (bar * 4 + beat) * BEAT, { loudness, until: (bar + 1) * 4 * BEAT })
  }
})
const picked: Part = (context, out) => CHORDS.forEach((notes, bar) => {
  for (let i = 0; i < 8; i++) {
    const high = notes.slice(-3)
    strum(context, out, [high[[0, 1, 2, 1][i % 4]!]! + 12], (bar * 4 + i / 2) * BEAT, { loudness: 0.5, until: (bar + 1) * 4 * BEAT })
  }
})
const tune = (late = 0): Part => (context, out) => TUNE.forEach(([beat, midi, beats]) => reedTone(context, out, midi, beat * BEAT + late, beats * BEAT - 0.04))
/** One strum hit far harder than its neighbours, which is what compression is for. */
const uneven: Part = (context, out) => CHORDS.forEach((notes, bar) => {
  for (const [beat, loudness] of [[0, 1.6], [1, 0.25], [2, 0.3], [3, 0.2]] as const) {
    strum(context, out, notes, (bar * 4 + beat) * BEAT, { loudness, until: (bar + 1) * 4 * BEAT })
  }
})

const level = (context: OfflineAudioContext, value: number) => {
  const node = context.createGain()
  node.gain.value = value
  return node
}
const gain = (value: number): Wire => (context) => level(context, value)
const panned = (value: number): Wire => (context) => {
  const node = context.createStereoPanner()
  node.pan.value = value
  return node
}
const filter = (type: BiquadFilterType, hz: number, db: number, q = 0.8): Wire => (context) => {
  const node = context.createBiquadFilter()
  Object.assign(node, { type })
  node.frequency.value = hz
  node.gain.value = db
  node.Q.value = q
  return node
}
const squeeze = (threshold: number, ratio: number): Wire => (context) => {
  const node = context.createDynamicsCompressor()
  node.threshold.value = threshold
  node.ratio.value = ratio
  node.knee.value = 6
  node.attack.value = 0.005
  node.release.value = 0.15
  return node
}

async function render(parts: { part: Part; through?: Wire[] }[], master: Wire[] = []): Promise<Stereo> {
  const context = new OfflineAudioContext(2, Math.round((SECONDS + 1) * RATE), RATE)
  const chain = (wires: Wire[], to: AudioNode) => wires.reduceRight<AudioNode>((next, wire) => {
    const node = wire(context)
    node.connect(next)
    return node
  }, to)
  const end = chain(master, context.destination)
  for (const { part, through = [] } of parts) part(context, chain(through, end))
  const made = await context.startRendering()
  return [made.getChannelData(0), made.getChannelData(1)]
}

/** The sound of a space: noise that dies away. Longer means a bigger room. */
async function inRoom(dry: Stereo, seconds: number, wet: number, direct: number): Promise<Stereo> {
  const context = new OfflineAudioContext(2, dry[0].length, RATE)
  const space = context.createBuffer(2, Math.round(seconds * RATE), RATE)
  let seed = 11
  for (const c of [0, 1]) {
    const data = space.getChannelData(c)
    let soft = 0
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647
      soft += ((seed / 2147483647) * 2 - 1 - soft) * 0.4
      data[i] = soft * 0.001 ** (i / data.length)
    }
  }
  const source = context.createBufferSource()
  source.buffer = asBuffer(dry)
  const reverb = context.createConvolver()
  reverb.buffer = space
  source.connect(level(context, direct)).connect(context.destination)
  source.connect(reverb).connect(level(context, wet)).connect(context.destination)
  source.start()
  const made = await context.startRendering()
  return [made.getChannelData(0), made.getChannelData(1)]
}
export function asBuffer(channels: Stereo): AudioBuffer {
  const buffer = new AudioBuffer({ length: channels[0].length, sampleRate: RATE, numberOfChannels: 2 })
  channels.forEach((c, i) => buffer.copyToChannel(c, i))
  return buffer
}

export const rms = (s: Stereo) => Math.sqrt(s.reduce((n, c) => n + c.reduce((a, x) => a + x * x, 0), 0) / (s[0].length * 2))
export const peakOf = (s: Stereo) => s.reduce((n, c) => c.reduce((a, x) => Math.max(a, Math.abs(x)), n), 0)
const times = (s: Stereo, by: number) => s.map((c) => c.map((x) => x * by)) as Stereo
const clip = (s: Stereo, at: number) => s.map((c) => c.map((x) => Math.max(-at, Math.min(at, x)))) as Stereo
/** Adds the faint hiss that every microphone and computer has. */
function hiss(s: Stereo, amount: number): Stereo {
  let seed = 23
  const noise = s[0].map(() => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * amount)
  return s.map((c) => c.map((x, i) => x + noise[i]!)) as Stereo
}

/** Same average loudness for all, then all turned down together until none can clip. */
function match(versions: Stereo[], loudness = 0.1): Stereo[] {
  const even = versions.map((v) => times(v, loudness / rms(v)))
  const top = Math.max(...even.map(peakOf))
  return top > 0.85 ? even.map((v) => times(v, 0.85 / top)) : even
}

const RECIPES: Record<DemoId, () => Promise<Stereo[]>> = {
  async level() {
    const guitar = await render([{ part: strums }])
    const full = times(guitar, 0.7 / peakOf(guitar))
    // All three share the same hiss. The quiet one is then turned up, as you'd have to, and the hiss comes too.
    return match([hiss(times(full, 0.03), 0.0015), hiss(full, 0.0015), clip(hiss(times(full, 7), 0.0015), 1)])
  },
  async room() {
    const guitar = await render([{ part: strums }])
    return match([guitar, hiss(await inRoom(guitar, 0.9, 0.5, 0.25), 0.002)])
  },
  timing: async () => match([
    await render([{ part: strums }, { part: picked }]),
    await render([{ part: strums }, { part: (context, out) => picked(context, delayed(context, out, 0.11)) }]),
  ]),
  balance: async () => match([
    await render([{ part: strums }, { part: tune(), through: [gain(0.12)] }]),
    await render([{ part: strums, through: [gain(0.8)] }, { part: tune(), through: [gain(0.7)] }]),
  ]),
  pan: async () => match([
    await render([{ part: strums }, { part: picked }, { part: tune(), through: [gain(0.5)] }]),
    await render([{ part: strums, through: [panned(-0.7)] }, { part: picked, through: [panned(0.7)] }, { part: tune(), through: [gain(0.5)] }]),
  ]),
  async eq() {
    // Made boomy on purpose, the way a microphone pointed at the sound hole can be.
    const boom = filter('lowshelf', 220, 12)
    return match([
      await render([{ part: strums }], [boom]),
      await render([{ part: strums }], [boom, filter('lowshelf', 220, -11), filter('highshelf', 3500, 3)]),
    ])
  },
  compression: async () => match([
    await render([{ part: uneven }]),
    await render([{ part: uneven }], [squeeze(-30, 5)]),
  ]),
  async reverb() {
    const song = await render([{ part: strums }, { part: tune(), through: [gain(0.5)] }])
    return match([song, await inRoom(song, 1.8, 0.22, 1), await inRoom(song, 3.5, 0.6, 0.6)])
  },
  async mastering() {
    const parts = [{ part: strums, through: [panned(-0.3)] }, { part: picked, through: [panned(0.4)] }, { part: tune(), through: [gain(0.5)] }]
    const polish = [filter('lowshelf', 180, -3), filter('highshelf', 3000, 5), squeeze(-16, 2), squeeze(-7, 12)]
    const [mix, matched] = match([await render(parts), await render(parts, polish)], 0.07)
    const top = 0.89 / peakOf(matched!)
    return [mix!, matched!, times(matched!, top)]
  },
}
function delayed(context: OfflineAudioContext, out: AudioNode, seconds: number) {
  const node = context.createDelay(1)
  node.delayTime.value = seconds
  node.connect(out)
  return node
}

export const renderDemo = (id: DemoId) => RECIPES[id]()
