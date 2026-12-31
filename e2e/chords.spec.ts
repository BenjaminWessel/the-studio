import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})
const writeSong = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start Creating' }).click()
  await page.getByLabel('Song title').fill('Chord song')
  await page.getByLabel('Verse 1 lyrics').fill('Dust on the window\nRain on the road')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Write in the workshop' }).click()
}

test('builds a progression, loops it, changes the speed and gives it to a section', async ({ page }) => {
  await writeSong(page)
  await page.getByRole('link', { name: 'Chords', exact: true }).click()
  await page.getByRole('button', { name: 'New progression' }).click()
  for (const c of ['G', 'C', 'Em']) await page.getByRole('button', { name: `Add ${c}`, exact: true }).click()
  await page.getByLabel('Or type any chord').fill('f#m7')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  const chords = page.getByRole('list', { name: 'Chords' }).getByRole('button')
  await expect(chords).toHaveCount(4)
  await expect(chords.last()).toHaveAccessibleName('F#m7, 4 beats')
  await chords.nth(1).click()
  await page.getByLabel('Beats', { exact: true }).selectOption('2')
  await page.getByRole('button', { name: 'Earlier' }).click()
  await expect(chords.first()).toHaveAccessibleName('C, 2 beats')
  await page.getByLabel('Speed', { exact: true }).fill('200')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.locator('[aria-current="true"]')).toHaveAccessibleName('G, 4 beats')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await page.getByLabel('Chords for Verse 1').selectOption({ index: 1 })
  await page.reload()
  await expect(chords).toHaveCount(4)
  await page.getByRole('link', { name: 'Write', exact: true }).click()
  // The chords page lists the same words in its menus, so wait until it has gone.
  await expect(page.getByLabel('Chords for Verse 1')).toHaveCount(0)
  await expect(page.getByText('C G Em F#m7')).toBeVisible()
})

test('chords sit above their words, follow edits, and print with the lyrics', async ({ page }) => {
  await writeSong(page)
  await page.getByRole('button', { name: 'Chords', exact: true }).click()
  const verse = page.getByLabel('Verse 1 lyrics')
  const put = async (chord: string, at: number) => {
    await verse.focus()
    await page.keyboard.press('Control+Home')
    for (let i = 0; i < at; i++) await page.keyboard.press('ArrowRight')
    await page.getByRole('button', { name: `Place ${chord}`, exact: true }).click()
  }
  await put('G', 14)
  await expect(page.getByRole('button', { name: 'Chord G, over window' })).toBeVisible()
  await put('D', 30)
  const d = page.getByRole('button', { name: 'Chord D, over the' })
  await expect(d).toBeVisible()

  await verse.fill('Old dust on the window\nRain on the road')
  await expect(page.getByRole('button', { name: 'Chord G, over window' })).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  // The chord's left edge lines up with its word.
  const g = page.getByRole('button', { name: 'Chord G, over window' })
  const gap = await g.evaluate((el) => {
    const word = el.closest('.relative')!.nextElementSibling!.getClientRects()[0]!
    return Math.abs(el.getBoundingClientRect().left - word.left)
  })
  expect(gap).toBeLessThan(2)
  await d.click()
  await page.getByRole('button', { name: 'Move a word on' }).click()
  await expect(page.getByRole('heading', { name: 'D over “road”' })).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('link', { name: 'Print and export' }).click()
  await expect(page.getByRole('article')).toContainText('G')
  await page.getByLabel('Show chords').uncheck()
  await expect(page.getByRole('article')).toContainText('Old dust on the window')
})

test.describe('melody ideas', () => {
  test.use({ permissions: ['microphone'] })
  test('a hummed idea keeps its section and notes after a refresh', async ({ page }) => {
    await writeSong(page)
    await page.getByRole('link', { name: 'Hum an idea for this' }).nth(3).click()
    await expect(page.getByLabel('For which part?').locator('option:checked')).toHaveText('Chorus')
    await page.getByRole('button', { name: 'Turn on the microphone' }).click()
    await page.getByRole('button', { name: 'Record', exact: true }).click()
    await expect(page.getByRole('timer')).toHaveText('0:01')
    await page.getByRole('button', { name: 'Stop' }).click()
    await page.getByLabel('Notes for Voice memo 1').fill('Starts low')
    await page.getByLabel('Notes for Voice memo 1').blur()
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('Notes for Voice memo 1')).toHaveValue('Starts low')
    await expect(page.getByLabel('Part for Voice memo 1').locator('option:checked')).toHaveText('Chorus')
    await page.getByRole('button', { name: 'Play Voice memo 1' }).click()
    await expect(page.getByRole('button', { name: 'Pause Voice memo 1' })).toBeVisible()
  })
})
