import { expect, test } from '@playwright/test'

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

const TOPICS = ['notes', 'sharps', 'chords', 'rhythm', 'tempo', 'meter', 'progressions', 'structure', 'scales', 'keys', 'intervals', 'circle']

test('every theory topic opens, and every play button starts and stops', async ({ page }) => {
  await page.goto('/#/theory')
  for (const id of TOPICS) {
    await page.goto(`/#/theory/${id}`)
    await expect(page.getByRole('heading', { name: 'Try it', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'On your guitar' })).toBeVisible()
    const play = page.getByRole('region', { name: 'Try it' }).getByRole('button', { name: 'Play', exact: true })
    if (await play.count()) {
      await play.click()
      await expect(play).toBeDisabled()
      await page.getByRole('region', { name: 'Try it' }).getByRole('button', { name: 'Stop', exact: true }).click()
      await expect(play).toBeEnabled()
    }
  }
})

test('theory pages show the right notes', async ({ page }) => {
  await page.goto('/#/theory/notes')
  await page.getByRole('button', { name: 'C', exact: true }).click()
  await expect(page.getByRole('button', { name: '5th string, fret 3, C3, marked' })).toBeVisible()
  await page.goto('/#/theory/circle')
  await page.getByRole('button', { name: 'D major' }).click()
  await expect(page.getByText('The three main chords in D major are D, G and A. Its relative minor is Bm.')).toBeVisible()
  await page.goto('/#/theory/keys')
  await expect(page.getByRole('button', { name: 'Hear Em, chord vi' })).toBeVisible()
  await page.goto('/#/theory/progressions')
  await page.getByLabel('Pattern').selectOption('four')
  await expect(page.getByRole('list', { name: 'Chords' }).getByRole('button')).toHaveText([/^G/, /^D/, /^Em/, /^C/])
})

test('practice exercises answer honestly and remember', async ({ page }) => {
  await page.goto('/#/theory/notes')
  const neck = page.getByRole('group', { name: 'Practice fretboard' })
  await neck.getByRole('button', { name: '6th string, fret 1, F2' }).click()
  await expect(page.getByText('That one is F. Go a little higher.')).toBeVisible()
  await neck.getByRole('button', { name: '6th string, fret 3, G2' }).click()
  await expect(page.getByText('That’s G, at fret 3.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('You’ve found 1 so far')).toBeVisible()
  await page.goto('/#/theory/chords')
  await page.getByRole('button', { name: 'Play me one' }).click()
  const drill = page.getByRole('region', { name: /major or minor/ })
  await drill.getByRole('button', { name: 'Major' }).click()
  if (await drill.getByText('Not that one. Listen again.').isVisible()) await drill.getByRole('button', { name: 'Minor' }).click()
  await expect(drill.getByRole('button', { name: 'Another one' })).toBeVisible()
})

test('a lesson has its five parts, a working demo, and keeps progress', async ({ page }) => {
  await page.goto('/#/recording')
  await page.getByRole('link', { name: 'Where to point the microphone' }).click()
  for (const part of ['What it means', 'Why it matters', 'When you’d use it', 'How to do it in The Studio', 'For example']) {
    await expect(page.getByRole('heading', { name: part })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Toward the sound hole' }).click()
  await expect(page.getByText('Not that one. Have another go.')).toBeVisible()
  await page.getByRole('button', { name: 'Toward the neck' }).click()
  await expect(page.getByText('The deep boom comes from the sound hole.')).toBeVisible()
  await page.getByRole('button', { name: 'Mark as done' }).click()
  await expect(page.getByText('✓ Done')).toBeVisible()
  await page.goto('/#/learning')
  await page.reload()
  await expect(page.getByRole('link', { name: /Where to point the microphone.*Done/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Your first recording.*Up next/ })).toBeVisible()

  await page.getByRole('link', { name: /Turning down the boom/ }).click()
  await expect(page.getByText('The studio has no EQ controls yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Play: Boomy' }).click()
  await page.getByRole('button', { name: 'Play: Boom turned down' }).click()
  await expect(page.getByRole('button', { name: 'Playing: Boom turned down' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Play: Boom turned down' })).toBeVisible()
})
