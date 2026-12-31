import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const saved = (page: Page) => expect(page.getByText('Saved', { exact: true })).toBeVisible()
const lyrics = (page: Page, section: string) => page.getByRole('textbox', { name: `${section} lyrics`, exact: true })
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Song tools' }).getByRole('link', { name }).click()
const order = (page: Page, list = 'Song order') => page.getByRole('list', { name: list }).locator('li p:first-child').allTextContents()

async function songInWorkshop(page: Page) {
  await page.goto('/#/songs')
  await page.getByLabel('New song title').fill('Test: song')
  await page.getByRole('button', { name: 'Create song' }).click()
  await page.getByRole('link', { name: 'Write in the workshop' }).click()
  await lyrics(page, 'Verse 1').fill('walking down the road\na zorblewood road')
  await lyrics(page, 'Chorus').fill('take me home')
  await saved(page)
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

test('counts syllables, marks repeated words and finds rhymes', async ({ page }) => {
  await songInWorkshop(page)
  await expect(page.locator('[data-syllables]')).toHaveText(['5', '~5', '3'])
  await page.getByRole('button', { name: 'Repeated words' }).click()
  await expect(page.locator('mark')).toHaveText(['road', 'road'])
  await page.getByRole('button', { name: 'Syllables' }).click()
  await expect(page.locator('[data-syllables]')).toHaveCount(0)

  const finder = page.getByRole('region', { name: 'Rhyme finder' })
  await lyrics(page, 'Chorus').focus()
  await page.keyboard.press('Control+End')
  await finder.getByRole('button', { name: 'Look up “home”' }).click()
  await expect(finder.getByRole('button', { name: 'roam', exact: true })).toBeVisible()
  await expect(finder.getByRole('button', { name: 'phone', exact: true })).toBeVisible()
  await finder.getByLabel('Word to rhyme').fill('zorblewood')
  await expect(finder.getByText('isn’t in the dictionary')).toBeVisible()
  await page.reload()
  await expect(page.locator('mark')).toHaveCount(2)
})

test('highlights sit exactly behind their words, even on wrapped lines', async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 900 })
  await songInWorkshop(page)
  await lyrics(page, 'Bridge').fill('a very long line about a river that keeps on going past the edge of the page to the river\nend')
  await page.getByRole('button', { name: 'Repeated words' }).click()
  await expect(page.locator('mark', { hasText: 'river' })).toHaveCount(2)
  const same = await lyrics(page, 'Bridge').evaluate((box) => {
    const behind = box.previousElementSibling!
    return [box.clientHeight - behind.clientHeight, behind.scrollHeight - behind.clientHeight, box.scrollHeight - box.clientHeight]
  })
  expect(same).toEqual([0, 0, 0])
})

test('undo and redo work from the keyboard and the buttons', async ({ page }) => {
  await songInWorkshop(page)
  const box = lyrics(page, 'Chorus')
  await box.focus()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' tonight')
  await page.keyboard.press('Control+z')
  await expect(box).toHaveValue('take me home')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(box).toHaveValue('take me home tonight')
  await page.getByRole('button', { name: 'Undo' }).click()
  await saved(page)
  await page.reload()
  await expect(box).toHaveValue('take me home')
})

test('one-section view and the song page share the same words', async ({ page }) => {
  await songInWorkshop(page)
  await page.getByLabel('Show', { exact: true }).selectOption('one')
  await page.getByRole('button', { name: 'Chorus', exact: true }).click()
  await expect(page.getByRole('textbox', { name: /lyrics$/ })).toHaveCount(1)
  await lyrics(page, 'Chorus').fill('changed here')
  await saved(page)
  await page.goto(page.url().replace('/workshop/', '/songs/'))
  await expect(lyrics(page, 'Chorus')).toHaveValue('changed here')
})

test('a loose idea survives a refresh and moves into a song', async ({ page }) => {
  await page.goto('/#/workshop')
  await page.getByRole('button', { name: 'New lyric idea' }).click()
  await page.getByRole('textbox', { name: 'Lyric idea' }).fill('line one\n\nline two')
  await saved(page)
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Lyric idea' })).toHaveValue('line one\n\nline two')
  await page.getByRole('button', { name: 'Move into a song' }).click()
  await page.getByRole('button', { name: 'Move it' }).click()
  await expect(lyrics(page, 'Idea 1')).toHaveValue('line one')
  await expect(lyrics(page, 'Idea 2')).toHaveValue('line two')
  await page.goto('/#/workshop')
  await expect(page.getByText('will wait here')).toBeVisible()
  await page.goto('/#/songs/trash')
  await page.getByRole('button', { name: 'Bring back idea' }).click()
  await page.goto('/#/workshop')
  await expect(page.getByRole('link', { name: /line one/ })).toBeVisible()
})

test('sections reorder by dragging and by keyboard, and lyrics follow', async ({ page }) => {
  await songInWorkshop(page)
  await tab(page, 'Order')
  const row = (name: string) => page.locator('li[draggable]').filter({ has: page.getByText(name, { exact: true }) })
  await row('Chorus').dragTo(row('Intro'), { targetPosition: { x: 40, y: 5 } })
  await expect.poll(() => order(page)).toEqual(['Chorus', 'Intro', 'Verse 1', 'Pre-Chorus', 'Verse 2', 'Bridge', 'Outro'])
  const down = page.getByRole('button', { name: 'Move Chorus down' })
  await down.focus()
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await order(page))[1]).toBe('Chorus')
  await expect(down).toBeFocused()
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await order(page))[2]).toBe('Chorus')
  await tab(page, 'Write')
  await expect(lyrics(page, 'Chorus')).toHaveValue('take me home')
  await expect(lyrics(page, 'Verse 1')).toHaveValue('walking down the road\na zorblewood road')
})

test('a saved order can repeat a section, survive a refresh and be printed or used', async ({ page }) => {
  await songInWorkshop(page)
  await tab(page, 'Order')
  await page.getByLabel(/Try another order/).fill('Chorus twice')
  await page.getByRole('button', { name: 'Save as another order' }).click()
  await page.getByRole('button', { name: 'Leave out Intro' }).click()
  await page.getByRole('button', { name: 'Add Chorus', exact: true }).click()
  const wanted = ['Verse 1', 'Pre-Chorus', 'Chorus', 'Verse 2', 'Bridge', 'Outro', 'Chorus']
  await expect.poll(() => order(page, 'Saved order')).toEqual(wanted)
  await page.reload()
  await page.getByRole('button', { name: 'Chorus twice' }).click()
  await expect.poll(() => order(page, 'Saved order')).toEqual(wanted)

  await tab(page, 'Print and export')
  const sheet = page.getByRole('article', { name: 'Lyric sheet' })
  await expect(sheet.locator('h3')).toHaveText(['Verse 1', 'Chorus'])
  await page.getByLabel('Order', { exact: true }).selectOption({ label: 'Chorus twice' })
  await expect(sheet.locator('h3')).toHaveText(['Verse 1', 'Chorus', 'Chorus'])
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download as a text file' }).click()
  const file = await downloading
  expect(file.suggestedFilename()).toBe('Test song.txt')
  expect(await readFile(await file.path(), 'utf8')).toContain('[Chorus]\r\ntake me home\r\n\r\n[Chorus]\r\ntake me home')
  await page.emulateMedia({ media: 'print' })
  await expect(sheet).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print' })).toBeHidden()
  await page.emulateMedia({ media: 'screen' })

  await tab(page, 'Order')
  await page.getByRole('button', { name: 'Chorus twice' }).click()
  await page.getByRole('button', { name: 'Use this order for the song' }).click()
  await page.getByRole('button', { name: 'Use this order', exact: true }).click()
  await page.getByRole('button', { name: 'The song now' }).click()
  await expect.poll(() => order(page)).toEqual(['Verse 1', 'Pre-Chorus', 'Chorus', 'Verse 2', 'Bridge', 'Outro', 'Intro'])
})

test('versions compare side by side, and using an old one keeps the newer', async ({ page }) => {
  await songInWorkshop(page)
  await tab(page, 'Versions')
  await page.getByLabel('Name this version').fill('Draft one')
  await page.getByRole('button', { name: 'Save version' }).click()
  await expect(page.getByRole('button', { name: 'Use these lyrics' })).toBeVisible()
  await tab(page, 'Write')
  await lyrics(page, 'Chorus').fill('take me back')
  await tab(page, 'Versions')
  await expect(page.locator('main').getByText('Different:')).toHaveCount(2)
  await expect(page.getByText('take me back')).toBeVisible()
  await page.getByRole('button', { name: 'Use these lyrics' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Use these lyrics' }).click()
  await expect(page.getByLabel('Compare')).toContainText('Before restoring')
  await tab(page, 'Write')
  await expect(lyrics(page, 'Chorus')).toHaveValue('take me home')
  await page.getByRole('link', { name: 'Leave' }).click()
  await expect(page.getByRole('heading', { name: 'Songwriting Workshop' })).toBeVisible()
})

test('songs saved by the phase 1 website open in this one', async ({ page }) => {
  // Build the phase 1 database by hand, before the app has run in this browser.
  await page.goto('/icon.svg')
  await page.evaluate(async () => {
    const open = indexedDB.open('the-studio', 10)
    open.onupgradeneeded = () => {
      const add = (name: string, indexes: string[], keyPath = 'id') => {
        const store = open.result.createObjectStore(name, { keyPath })
        indexes.forEach((i) => store.createIndex(i, i))
      }
      add('songs', ['updatedAt', 'openedAt'])
      add('sections', ['songId'])
      add('snapshots', ['songId'])
      add('settings', [], 'key')
    }
    await new Promise((r) => { open.onsuccess = r })
    const song = {
      id: 's1', title: 'From phase one', status: 'idea', key: 'G', bpm: null, timeSignature: null, tuningId: 'standard',
      capo: 0, notes: '', createdAt: 1, updatedAt: 1, openedAt: 1, deletedAt: null,
    }
    const section = { id: 'p1', songId: 's1', name: 'Verse 1', order: 0, lyrics: 'precious words', createdAt: 1, updatedAt: 1, deletedAt: null }
    const write = open.result.transaction(['songs', 'sections', 'snapshots'], 'readwrite')
    write.objectStore('songs').add(song)
    write.objectStore('sections').add(section)
    write.objectStore('snapshots').add({ id: 'v1', songId: 's1', name: 'First', kind: 'named', createdAt: 1, song, sections: [section] })
    await new Promise((r) => { write.oncomplete = r })
    open.result.close()
  })
  await page.goto('/#/workshop')
  await page.getByRole('link', { name: /From phase one/ }).click()
  await expect(lyrics(page, 'Verse 1')).toHaveValue('precious words')
  await lyrics(page, 'Verse 1').fill('precious words\nand more')
  await saved(page)
  await tab(page, 'Versions')
  await expect(page.getByLabel('Compare')).toContainText('First')
})
