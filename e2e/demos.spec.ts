import { expect, test } from '@playwright/test'

test.use({ baseURL: 'http://localhost:4322' })

type DemosModule = typeof import('../src/audio/demos')

/** The lessons make claims about these sounds. This measures that each claim is true. */
test('lesson demos really do what the lesson says, at matched loudness', async ({ page }) => {
  await page.goto('/')
  const found = await page.evaluate(async () => {
    const { DEMOS, renderDemo, rms, peakOf } = (await import('/src/audio/demos.ts' as string)) as DemosModule
    const measure = async (id: keyof typeof DEMOS) => (await renderDemo(id)).map((s) => {
      const loud = rms(s)
      // Loudness of each tenth of a second, sorted, to see how far loud and soft moments are apart.
      const step = 4410
      const bits = Array.from({ length: Math.floor(s[0].length / step) - 8 }, (_, i) => Math.sqrt(s[0].slice(i * step, (i + 1) * step).reduce((a, x) => a + x * x, 0) / step)).sort((a, b) => a - b)
      // One gentle low-pass splits deep sound from bright sound.
      let low = 0
      let deep = 0
      let soft = 0
      let bright = 0
      let sides = 0
      let flat = 0
      const peak = peakOf(s)
      s[0].forEach((x, i) => {
        low += (x - low) * 0.028
        deep += low * low
        soft += (x - soft) * 0.35
        bright += (x - soft) ** 2
        sides += (x - s[1][i]!) ** 2
        if (Math.abs(x) > peak * 0.999) flat++
      })
      const n = s[0].length
      return { loud, peak, spread: bits.at(-3)! / bits[Math.floor(bits.length * 0.2)]!, quietest: bits[0]! / loud, deep: Math.sqrt(deep / n) / loud, bright: Math.sqrt(bright / n) / loud, sides: Math.sqrt(sides / n) / loud, flat }
    })
    return Object.fromEntries(await Promise.all((Object.keys(DEMOS) as (keyof typeof DEMOS)[]).map(async (id) => [id, await measure(id)] as const))) as Record<keyof typeof DEMOS, Awaited<ReturnType<typeof measure>>>
  })
  if (process.env.SHOW) console.log(JSON.stringify(found, (_, v) => (typeof v === 'number' ? Number(v.toFixed(3)) : v), 1))
  for (const [id, versions] of Object.entries(found)) {
    for (const v of versions) {
      expect(v.peak, id).toBeLessThan(0.9)
      if (id !== 'mastering' || v !== versions[2]) expect(v.loud / versions[0]!.loud, id).toBeCloseTo(1, 1)
    }
  }
  const [quiet, good, loud] = found.level
  expect(quiet!.quietest, 'turning up a quiet take brings up the hiss').toBeGreaterThan(good!.quietest * 5)
  expect(good!.flat).toBeLessThan(5)
  expect(loud!.flat, 'a take that is too loud has its tops cut off flat').toBeGreaterThan(1000)
  expect(found.room[1]!.quietest, 'the far microphone hears the room between notes').toBeGreaterThan(found.room[0]!.quietest * 5)
  expect(found.pan[0]!.sides).toBeLessThan(0.01)
  expect(found.pan[1]!.sides, 'left and right differ once spread').toBeGreaterThan(0.3)
  expect(found.eq[1]!.deep, 'less boom').toBeLessThan(found.eq[0]!.deep * 0.8)
  expect(found.compression[1]!.spread, 'loud and soft are closer').toBeLessThan(found.compression[0]!.spread * 0.5)
  const [none, some, lots] = found.reverb
  expect(some!.quietest).toBeGreaterThan(none!.quietest * 3)
  expect(lots!.quietest).toBeGreaterThan(some!.quietest * 3)
  const [mix, matched, final] = found.mastering
  expect(matched!.deep, 'mastered is less boomy').toBeLessThan(mix!.deep)
  expect(matched!.bright, 'and brighter').toBeGreaterThan(mix!.bright)
  expect(matched!.peak / matched!.loud, 'and more even').toBeLessThan(mix!.peak / mix!.loud)
  expect(final!.loud, 'and then louder').toBeGreaterThan(mix!.loud * 1.3)
})
