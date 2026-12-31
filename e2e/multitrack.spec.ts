import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

/**
 * Joins the speakers to the microphone inside the page, with a known delay, the way a headphone
 * earcup held against a microphone would. `__heard` lets a test add its own sound to the air.
 */
const loopback = (page: Page, delay: number) => page.addInitScript((delay) => {
  const connect = AudioNode.prototype.connect as (...a: unknown[]) => unknown
  const air = new Map<BaseAudioContext, { into: DelayNode; stream: MediaStream }>()
  const room = (c: AudioContext) => {
    let r = air.get(c)
    if (!r) {
      const into = new DelayNode(c, { delayTime: delay, maxDelayTime: 2 })
      const out = c.createMediaStreamDestination()
      connect.call(into, out)
      air.set(c, (r = { into, stream: out.stream }))
    }
    return r
  }
  AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
    if (args[0] instanceof AudioDestinationNode && this.context instanceof AudioContext) connect.call(this, room(this.context).into)
    return connect.apply(this, args)
  } as typeof AudioNode.prototype.connect
  const Real = window.AudioContext
  let latest: AudioContext | null = null
  const remember = (c: AudioContext) => { latest = c }
  window.AudioContext = class extends Real {
    constructor(o?: AudioContextOptions) {
      super(o)
      remember(this)
    }
  }
  navigator.mediaDevices.getUserMedia = () => Promise.resolve(room(latest!).stream)
}, delay)

const saved = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('the-studio'); o.onsuccess = () => r(o.result) })
  const all = <T,>(store: string) => new Promise<T[]>((r) => { const q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => r(q.result as T[]) })
  const takes = await all<{ id: string; name: string; trackId: string; start: number; latencyMs: number; frames: number; sampleRate: number; createdAt: number }>('takes')
  const tracks = await all<{ id: string; takeId: string; name: string; nudgeMs: number }>('tracks')
  const settings = await all<{ key: string; value: { ms: number } }>('settings')
  const chunks = await all<{ takeId: string; index: number; samples: ArrayBuffer }>('chunks')
  db.close()
  const sound = takes.sort((a, b) => a.createdAt - b.createdAt).map((t) => {
    const parts = chunks.filter((c) => c.takeId === t.id).sort((a, b) => a.index - b.index).map((c) => new Float32Array(c.samples))
    return { ...t, samples: parts.flatMap((p) => [...p]) }
  })
  return { takes: sound, tracks, latency: settings.filter((s) => s.key.startsWith('latency:')) }
})

const newSong = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start Creating' }).click()
  await page.getByLabel('Song title').fill('Layers')
  await page.getByRole('link', { name: 'Record in layers' }).click()
  await page.getByRole('button', { name: 'Turn on the microphone' }).click()
  await expect(page.getByRole('meter')).toBeVisible()
}
const recordFor = async (page: Page, onto: string, time: string) => {
  await page.getByLabel('Record onto').selectOption({ label: onto })
  await page.getByRole('button', { name: 'Record', exact: true }).click()
  const reminder = page.getByRole('button', { name: 'They’re on. Record' })
  if (await reminder.isVisible().catch(() => false)) await reminder.click()
  await expect(page.getByRole('timer', { name: 'Beats until recording' })).toBeVisible()
  await expect(page.getByRole('timer')).toHaveText(time, { timeout: 12000 })
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeEnabled()
}

test('a known delay is measured, and an overdub lands within 5 ms of the track it was played to', async ({ page }) => {
  test.setTimeout(90000)
  await loopback(page, 0.08)
  await newSong(page)
  await page.getByRole('button', { name: 'Measure the delay' }).click()
  await expect(page.getByText(/^Measured: [\d.]+ milliseconds/)).toBeVisible({ timeout: 20000 })
  const { latency } = await saved(page)
  // The pretend cable adds a little of its own on top of the 80.
  expect(latency[0]!.value.ms).toBeGreaterThanOrEqual(79)
  expect(latency[0]!.value.ms).toBeLessThan(140)

  // The first take hears only the click, so its clicks should land exactly on the beat.
  await page.getByLabel('Speed (BPM)').fill('120')
  await page.getByLabel('Speed (BPM)').press('Enter')
  await recordFor(page, 'New guitar track', '0:05')
  // The second hears the first take and no click, so it is a copy that came back late.
  const along = page.getByLabel('Click along while playing and recording')
  await along.click()
  await expect(along).not.toBeChecked()
  await recordFor(page, 'New vocal track', '0:04')
  await expect(page.getByRole('listitem', { name: /^Track / })).toHaveCount(2)

  const { takes, tracks } = await saved(page)
  expect(tracks.map((t) => t.name).sort()).toEqual(['Guitar', 'Vocal'])
  const [first, second] = takes
  const rate = first!.sampleRate
  /** Song times where sound jumps up from near silence. */
  const onsets = (t: typeof first) => {
    const found: number[] = []
    const peak = t!.samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0)
    let quietFor = 1e9
    t!.samples.forEach((s, i) => {
      if (Math.abs(s) > peak * 0.12) {
        if (quietFor > rate * 0.1) found.push(i / rate + t!.start - t!.latencyMs / 1000)
        quietFor = 0
      } else quietFor++
    })
    return found
  }
  const a = onsets(first).filter((t) => t > 0.3 && t < 3.5)
  const b = onsets(second).filter((t) => t > 0.3 && t < 3.5)
  expect(a.length).toBeGreaterThanOrEqual(6)
  a.forEach((t) => expect(Math.abs(t - Math.round(t * 2) / 2)).toBeLessThan(0.005))
  expect(b.length).toBe(a.length)
  b.forEach((t, i) => expect(Math.abs(t - a[i]!)).toBeLessThan(0.005))
})

test('tracks can be renamed, muted, nudged, re-recorded, removed and exported', async ({ page }) => {
  test.setTimeout(60000)
  await loopback(page, 0.03)
  await newSong(page)
  await page.getByLabel('Speed (BPM)').fill('200')
  await page.getByLabel('Speed (BPM)').press('Enter')
  await recordFor(page, 'New guitar track', '0:02')
  await recordFor(page, 'Guitar', '0:01')
  const track = page.getByRole('listitem', { name: /^Track / })
  await expect(track).toHaveCount(1)
  await track.getByText('Takes, left and right, timing').click()
  await expect(track.getByLabel('Which take plays?')).toContainText('Guitar 1')
  await expect(track.getByLabel('Which take plays?').locator('option:checked')).toContainText('Guitar 2')
  await track.getByLabel('Which take plays?').selectOption({ index: 1 })
  await track.getByRole('button', { name: 'Earlier' }).click()
  await track.getByRole('slider', { name: 'Volume' }).fill('0.5')
  await track.getByRole('slider', { name: 'Left and right' }).fill('-1')
  await track.getByLabel('Track name').fill('Rhythm')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(async () => Number(await page.getByRole('slider', { name: 'Position in the song' }).getAttribute('aria-valuenow'))).toBeGreaterThan(0.3)
  await page.getByRole('button', { name: 'Stop', exact: true }).click()

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export the mix as WAV' }).click()
  const file = await downloading
  expect(file.suggestedFilename()).toBe('Layers mix.wav')
  await track.getByRole('button', { name: 'Mute' }).click()
  await expect(track.getByRole('button', { name: 'Muted' })).toBeVisible()
  await page.getByRole('button', { name: 'Export the mix as WAV' }).click()
  await expect(page.getByText('That mix would be silent')).toBeVisible()

  await page.reload()
  const after = page.getByRole('listitem', { name: 'Track Rhythm' })
  await expect(after.getByRole('button', { name: 'Muted' })).toBeVisible()
  await expect(after.getByRole('slider', { name: 'Volume' })).toHaveValue('0.5')
  await after.getByText('Takes, left and right, timing').click()
  await expect(after.getByRole('textbox', { name: /Nudge/ })).toHaveValue('-5')
  await after.getByRole('button', { name: 'Remove track' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Remove track' }).click()
  await expect(page.getByRole('heading', { name: 'Recordings not on a track' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(after).toBeVisible()
})
