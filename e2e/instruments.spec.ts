import { expect, test } from '@playwright/test'

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

test('chords, capo and tunings stay in step, and a chord goes to a progression', async ({ page }) => {
  await page.goto('/#/instruments')
  await page.getByRole('button', { name: 'Show Am', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Am', exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: /^Am chord/ }).first()).toHaveAccessibleName(/5th string: open\. 4th string: fret 2, middle finger/)
  await page.getByLabel('Capo', { exact: true }).selectOption('2')
  await expect(page.getByText('Shape: Am. With the capo on 2, it sounds as Bm.')).toBeVisible()
  await expect(page.getByRole('button', { name: '2nd string, fret 3, D4, marked' })).toBeVisible()
  await expect(page.getByRole('button', { name: '2nd string, fret 1, C4' })).toBeDisabled()

  // Another tuning must never keep a standard-tuning picture.
  await page.getByLabel('Tuning', { exact: true }).selectOption('dadgad')
  await expect(page.getByText('Strings, thickest first: D A D G A D')).toBeVisible()
  await expect(page.getByRole('img', { name: /^Am chord/ }).first()).not.toHaveAccessibleName(/5th string: open\. 4th string: fret 2, middle finger\. 3rd string: fret 2, ring/)
  await expect(page.getByText('worked this shape out')).toBeVisible()
  await page.getByRole('button', { name: 'Show Dm', exact: true }).click()
  await page.getByRole('button', { name: 'Strum it' }).click()
  await page.getByRole('button', { name: 'Add Dm' }).click()
  await expect(page.getByText('New progression started with Dm.')).toBeVisible()
  await page.getByRole('button', { name: 'Add Dm' }).click()
  await page.getByRole('link', { name: 'Open it' }).click()
  await expect(page.getByRole('list', { name: 'Chords' }).getByRole('button')).toHaveCount(2)
  await expect(page.getByLabel('Tuning', { exact: true })).toHaveValue('dadgad')
  await expect(page.getByLabel('Capo', { exact: true })).toHaveValue('2')
})

test('a custom tuning can be made, used by a song and deleted without harm', async ({ page }) => {
  await page.goto('/#/instruments')
  await page.getByRole('button', { name: 'Make a tuning' }).click()
  await page.getByLabel('Name').fill('Porch')
  await page.getByLabel('6th string (thickest)').selectOption('C2')
  await page.getByRole('button', { name: 'Save tuning' }).click()
  await expect(page.getByText('Strings, thickest first: C A D G B E')).toBeVisible()
  await page.goto('/')
  await page.getByRole('button', { name: 'Start Creating' }).click()
  await page.getByRole('combobox', { name: 'Tuning' }).selectOption({ label: 'Porch' })
  await expect(page.getByText('Thickest string first: C A D G B E')).toBeVisible()
  const song = page.url()
  await page.goto('/#/instruments')
  await page.getByLabel('Tuning', { exact: true }).selectOption({ label: 'Porch' })
  await page.getByRole('button', { name: 'Delete this tuning' }).click()
  await expect(page.getByLabel('Tuning', { exact: true }).locator('option', { hasText: 'Porch' })).toHaveCount(0)
  await page.goto(song)
  await expect(page.getByText('Thickest string first: C A D G B E')).toBeVisible()
})

test('the fretboard works from the keyboard', async ({ page }) => {
  await page.goto('/#/instruments')
  await page.getByRole('button', { name: 'All note names' }).click()
  await page.getByRole('button', { name: '1st string, open, E4, marked' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('button', { name: '2nd string, fret 1, C4, marked' })).toBeFocused()
})

test('the harmonica page plays tunes, finds keys, and follows a progression', async ({ page }) => {
  await page.goto('/#/instruments/harmonica')
  await expect(page.getByRole('button', { name: 'Hole 7 draw, B5' }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Listen' }).first().click()
  await expect(page.locator('[data-lit="true"]')).toHaveAccessibleName('Hole 4 draw, D5')
  await page.getByRole('button', { name: 'Stop' }).first().click()

  await expect(page.getByText('Yes, it fits.')).toBeVisible()
  await page.getByLabel('with a capo on').selectOption('2')
  await expect(page.getByText('G major shapes with a capo on 2 sound in A major.')).toBeVisible()
  await expect(page.getByText('Not a natural fit.')).toBeVisible()

  await page.getByRole('link', { name: 'Make a progression' }).click()
  await page.getByRole('button', { name: 'New progression' }).click()
  await page.getByRole('button', { name: 'Add G', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Chords' }).getByRole('button')).toHaveCount(1)
  await page.goto('/#/instruments/harmonica')
  await page.getByRole('button', { name: 'Play the chords' }).click()
  const along = page.getByRole('region', { name: 'Play along with your chords' })
  // G, B and D: blow 3, 6 and 9, and draw 1, 2, 3, 4, 7 and 8.
  await expect(along.locator('[data-lit="true"]')).toHaveCount(9)
  await along.getByRole('button', { name: 'Stop the chords' }).click()
  await expect(along.locator('[data-lit="true"]')).toHaveCount(0)
})

test.describe('tuner', () => {
  test.use({ permissions: ['microphone'] })
  test('hears the pretend microphone’s A and says what to do', async ({ page }) => {
    await page.goto('/#/instruments/tuner')
    await page.getByRole('button', { name: 'Turn on the microphone' }).click()
    await expect(page.getByText('Too high. Loosen the string.')).toBeVisible()
    await expect(page.getByText('A', { exact: true }).first()).toBeVisible()
    await page.getByLabel('Tuning', { exact: true }).selectOption('open-c')
    await page.getByRole('button', { name: '6th string, C2', exact: true }).click()
    await expect(page.getByText(/That’s a long way from C/)).toBeVisible()
  })
})
