import { chromium, expect, test, type Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const saved = (page: Page) => expect(page.getByText('Saved', { exact: true })).toBeVisible()
const lyrics = (page: Page, section: string) => page.getByRole('textbox', { name: `${section} lyrics`, exact: true })
const sectionNames = (page: Page) =>
  page.getByRole('textbox', { name: 'Section name' }).evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))

async function newSong(page: Page, title: string, url = '/') {
  await page.goto(url)
  await page.getByRole('button', { name: 'Start Creating' }).click()
  await page.getByLabel('Song title').fill(title)
  await lyrics(page, 'Verse 1').fill('first line\nsecond line')
  await lyrics(page, 'Chorus').fill('the chorus')
  await saved(page)
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

test('a song and its details survive a refresh', async ({ page }) => {
  await newSong(page, 'Porch light')
  await page.getByLabel('Status').selectOption('writing')
  await page.getByLabel('Key').selectOption('A')
  await page.getByLabel('Capo').selectOption('2')
  await page.getByLabel('Tuning').selectOption('dadgad')
  await page.getByLabel('Time signature').selectOption('3/4')
  await page.getByLabel('Speed in BPM').fill('84')
  await page.getByLabel('Notes').fill('for the drive home')
  await page.getByLabel('Song title').focus()
  await expect(page.getByText('play G shapes to sound in A')).toBeVisible()
  await saved(page)
  await page.reload()
  await expect(page.getByLabel('Song title')).toHaveValue('Porch light')
  await expect(lyrics(page, 'Verse 1')).toHaveValue('first line\nsecond line')
  await expect(page.getByLabel('Status')).toHaveValue('writing')
  await expect(page.getByLabel('Capo')).toHaveValue('2')
  await expect(page.getByLabel('Tuning')).toHaveValue('dadgad')
  await expect(page.getByLabel('Time signature')).toHaveValue('3/4')
  await expect(page.getByLabel('Speed in BPM')).toHaveValue('84')
  await expect(page.getByLabel('Notes')).toHaveValue('for the drive home')
})

test('a tempo that makes no sense is refused with a reason', async ({ page }) => {
  await newSong(page, 'x')
  await page.getByLabel('Speed in BPM').fill('fast')
  await expect(page.getByText('Use a whole number from 20 to 300')).toBeVisible()
})

test('sections can be added, renamed, moved, removed and brought back', async ({ page }) => {
  await newSong(page, 'Sections')
  await page.getByRole('button', { name: 'Move Chorus up' }).click()
  await expect.poll(() => sectionNames(page)).toEqual(['Intro', 'Verse 1', 'Chorus', 'Pre-Chorus', 'Verse 2', 'Bridge', 'Outro'])
  await expect(lyrics(page, 'Chorus')).toHaveValue('the chorus')
  await page.getByLabel('Add a section').fill('Harmonica break')
  await page.getByRole('button', { name: 'Add section' }).click()
  await expect(lyrics(page, 'Harmonica break')).toBeVisible()
  await page.getByRole('button', { name: 'Remove Chorus', exact: true }).click()
  await page.getByRole('button', { name: 'Remove section' }).click()
  await expect(lyrics(page, 'Chorus')).toHaveCount(0)
  await page.getByText('Removed sections (1)').click()
  await page.getByRole('button', { name: 'Bring back Chorus' }).click()
  await expect(lyrics(page, 'Chorus')).toHaveValue('the chorus')
  await page.getByRole('textbox', { name: 'Section name' }).nth(1).fill('First verse')
  await saved(page)
  await page.reload()
  await expect(lyrics(page, 'First verse')).toHaveValue('first line\nsecond line')
})

test('going back to an old version keeps the newer one', async ({ page }) => {
  await newSong(page, 'Versions')
  await page.getByLabel('Name this version').fill('Draft one')
  await page.getByRole('button', { name: 'Save version' }).click()
  await expect(page.getByRole('button', { name: 'View Draft one' })).toBeVisible()
  // Restore straight after typing, before the autosave delay, to prove those words are kept too.
  await lyrics(page, 'Chorus').fill('a newer chorus')
  await page.getByRole('button', { name: 'View Draft one' }).click()
  await page.getByRole('button', { name: 'Go back to this version' }).click()
  await expect(lyrics(page, 'Chorus')).toHaveValue('the chorus')
  await page.getByRole('button', { name: 'View Before restoring' }).click()
  await expect(page.getByRole('dialog').getByText('a newer chorus')).toBeVisible()
  await page.getByRole('button', { name: 'Go back to this version' }).click()
  await expect(lyrics(page, 'Chorus')).toHaveValue('a newer chorus')
})

test('songs can be searched, deleted and brought back', async ({ page }) => {
  await newSong(page, 'Keep me')
  await newSong(page, 'Other one')
  await page.getByRole('navigation').getByRole('link', { name: 'My Songs' }).click()
  await page.getByLabel('Search titles').fill('keep')
  await expect(page.getByRole('link', { name: /Other one/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Delete Keep me' }).click()
  await page.getByRole('button', { name: 'Move to trash' }).click()
  await expect(page.getByRole('link', { name: /Keep me/ })).toHaveCount(0)
  await page.getByRole('link', { name: 'Open the trash' }).click()
  await page.getByRole('button', { name: 'Bring back Keep me' }).click()
  await page.getByRole('link', { name: 'Back to My Songs' }).click()
  await page.getByRole('link', { name: /Keep me/ }).click()
  await expect(lyrics(page, 'Chorus')).toHaveValue('the chorus')
})

test('a backup restores into an empty browser', async ({ page, browser }, info) => {
  await newSong(page, 'Travels well')
  await page.getByRole('link', { name: 'Storage and backup' }).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download a backup' }).click()
  const file = info.outputPath('backup.zip')
  await (await downloading).saveAs(file)
  await expect(page.getByText(/Last backup:/)).toBeVisible()

  const other = await (await browser.newContext()).newPage()
  await other.goto('/#/songs')
  await expect(other.getByText('No songs yet')).toBeVisible()
  await other.goto('/#/storage')
  await other.getByLabel('Backup file').setInputFiles(file)
  await other.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(other.getByText('1 item added.')).toBeVisible()
  await other.getByRole('navigation').getByRole('link', { name: 'My Songs' }).click()
  await other.getByRole('link', { name: /Travels well/ }).click()
  await expect(lyrics(other, 'Verse 1')).toHaveValue('first line\nsecond line')
})

test('a file that is not a backup is refused kindly', async ({ page }) => {
  await page.goto('/#/storage')
  await page.getByLabel('Backup file').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('nope') })
  await expect(page.getByRole('alert')).toContainText('isn’t a backup The Studio can read')
})

test('every room opens from the sidebar', async ({ page }) => {
  await page.goto('/')
  for (const name of ['My Songs', 'Recording Room', 'Instrument Room', 'Music Theory', 'Songwriting Workshop', 'My Library', 'Learning Center']) {
    await page.getByRole('navigation', { name: 'Rooms' }).getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  }
  await expect(page.getByText(/coming in a later phase/i)).toHaveCount(0)
})

test('Beginner Mode explains words, and Advanced Mode stays on after a refresh', async ({ page }) => {
  await newSong(page, 'Modes')
  await page.getByRole('button', { name: 'Capo' }).hover()
  await expect(page.getByRole('tooltip')).toContainText('A clamp that goes across the guitar neck')
  await expect(page.getByLabel('Suggested next step')).toBeVisible()
  await page.getByRole('switch').click()
  await expect(page.getByLabel('Suggested next step')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByLabel('Capo')).toBeVisible()
})

test('two open tabs stay in step', async ({ page, context }) => {
  await newSong(page, 'Two tabs')
  const second = await context.newPage()
  await second.goto(page.url())
  await lyrics(second, 'Bridge').fill('from the other tab')
  await expect(lyrics(page, 'Bridge')).toHaveValue('from the other tab')
  await lyrics(page, 'Outro').fill('from this tab')
  await expect(lyrics(second, 'Outro')).toHaveValue('from this tab')
  await expect(lyrics(second, 'Bridge')).toHaveValue('from the other tab')
})

// eslint-disable-next-line no-empty-pattern
test('songs survive closing the browser and restarting the server, and the app opens offline', async ({}, info) => {
  const url = 'http://localhost:4323/'
  const serve = async () => {
    const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4323', '--bypass-lock'], { stdio: 'ignore' })
    await expect.poll(() => fetch(url).then((r) => r.ok, () => false)).toBe(true)
    return async () => {
      child.kill('SIGKILL') // An open browser would hold up a gentle stop.
      await once(child, 'exit')
    }
  }
  const open = () => chromium.launchPersistentContext(info.outputPath('profile'), { channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chromium' })
  let stop = await serve()
  let browser = await open()
  let page = await browser.newPage()
  await newSong(page, 'Still here', url)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await browser.close()
  await stop()

  stop = await serve()
  browser = await open()
  page = await browser.newPage()
  await page.goto(url)
  await page.getByRole('link', { name: /Still here/ }).click()
  await expect(lyrics(page, 'Verse 1')).toHaveValue('first line\nsecond line')
  await stop()

  await page.reload()
  await expect(lyrics(page, 'Verse 1')).toHaveValue('first line\nsecond line')
  await browser.close()
})
