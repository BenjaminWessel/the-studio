import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const micOn = async (page: Page) => {
  await page.getByRole('button', { name: 'Turn on the microphone' }).click()
  await expect(page.getByRole('meter', { name: 'Microphone level' })).toBeVisible()
}
const record = (page: Page) => page.getByRole('button', { name: 'Record', exact: true })

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

test.describe('with a microphone', () => {
  test.use({ permissions: ['microphone'] })

  test('records, survives a refresh, plays back and exports the real sound', async ({ page }) => {
    await page.goto('/#/recording')
    await micOn(page)
    await expect(page.locator('[data-level="good"]')).toBeVisible()
    await page.getByLabel('Name (optional)').fill('Tone')
    await record(page).click()
    await expect(page.getByRole('timer')).toHaveText('0:03')
    await page.getByRole('button', { name: 'Stop' }).click()
    await expect(page.getByText(/saved\)/)).toBeVisible()
    await page.reload()

    const row = page.getByRole('listitem', { name: 'Tone' })
    const position = row.getByRole('slider')
    await row.getByRole('button', { name: 'Play Tone' }).click()
    await expect.poll(async () => Number(await position.getAttribute('aria-valuenow'))).toBeGreaterThan(0.5)
    await row.getByRole('button', { name: 'Pause Tone' }).click()
    await position.click({ position: { x: 2, y: 10 } })
    await expect.poll(async () => Number(await position.getAttribute('aria-valuenow'))).toBeLessThan(0.3)

    const downloading = page.waitForEvent('download')
    await row.getByRole('button', { name: 'Export Tone as WAV' }).click()
    const wav = await readFile(await (await downloading).path())
    const rate = wav.readUInt32LE(24)
    const frames = wav.readUInt32LE(40) / 3
    expect(wav.toString('latin1', 0, 4) + wav.toString('latin1', 8, 12)).toBe('RIFFWAVE')
    expect(wav.length).toBe(44 + frames * 3 + ((frames * 3) % 2))
    expect(frames / rate).toBeGreaterThan(2.9)
    expect(frames / rate).toBeLessThan(5)
    const s = Array.from({ length: frames }, (_, i) => wav.readIntLE(44 + i * 3, 3) / 8388608)
    // A clean 440 Hz tone: right pitch, right volume, and no jumps where a click or a gap would be.
    const steady = s.slice(rate / 2, rate * 2.5)
    const crossings = steady.filter((v, i) => i > 0 && steady[i - 1]! < 0 && v >= 0).length
    expect(Math.abs(crossings / 2 - 440)).toBeLessThan(2)
    expect(Math.max(...steady)).toBeGreaterThan(0.45)
    expect(Math.max(...steady)).toBeLessThan(0.55)
    const jumps = steady.map((v, i) => (i ? Math.abs(v - steady[i - 1]!) : 0))
    expect(Math.max(...jumps)).toBeLessThan(0.04)
  })

  test('pause leaves out the time in between', async ({ page }) => {
    await page.goto('/#/recording')
    await micOn(page)
    await record(page).click()
    await expect(page.getByRole('timer')).toHaveText('0:01')
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(page.getByText('Paused')).toBeVisible()
    await page.waitForTimeout(2500)
    await expect(page.getByRole('timer')).toHaveText('0:01')
    await page.getByRole('button', { name: 'Resume' }).click()
    await expect(page.getByRole('timer')).toHaveText('0:02')
    await page.getByRole('button', { name: 'Stop' }).click()
    await expect(page.getByText(/\(0:0[23], saved\)/)).toBeVisible()
  })

  test('reloading in the middle of a take offers it back', async ({ page }) => {
    page.on('dialog', (d) => void d.accept())
    await page.goto('/#/recording')
    await micOn(page)
    await page.getByLabel('Name (optional)').fill('Cut off')
    await record(page).click()
    await expect(page.getByRole('timer')).toHaveText('0:03')
    await page.reload()
    await page.getByRole('button', { name: 'Keep it' }).click()
    const row = page.getByRole('listitem', { name: 'Cut off' })
    await expect(row).toContainText(/0:0[23]/)
    await expect(page.getByRole('button', { name: 'Keep it' })).toHaveCount(0)
  })

  test('a microphone unplugged partway keeps the take and explains', async ({ page }) => {
    await page.addInitScript(() => {
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = async (c) => {
        const stream = await real(c)
        Object.assign(window, { unplug: () => stream.getAudioTracks()[0]!.dispatchEvent(new Event('ended')) })
        return stream
      }
    })
    await page.goto('/#/recording')
    await micOn(page)
    await page.getByLabel('Name (optional)').fill('Unplugged')
    await record(page).click()
    await expect(page.getByRole('timer')).toHaveText('0:02')
    await page.evaluate(() => (window as unknown as { unplug: () => void }).unplug())
    await expect(page.getByText(/stopped partway through. Everything up to that point is saved/)).toBeVisible()
    await expect(page.getByRole('listitem', { name: 'Unplugged' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  })

  test('takes belong to songs, and travel in a backup', async ({ page, browser }, info) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Start Creating' }).click()
    await page.getByLabel('Song title').fill('With a take')
    await page.getByRole('link', { name: 'Record for this song' }).click()
    await micOn(page)
    await page.getByLabel('Name (optional)').fill('First pass')
    await record(page).click()
    await expect(page.getByRole('timer')).toHaveText('0:01')
    await page.getByRole('button', { name: 'Stop' }).click()
    await page.getByRole('link', { name: 'Open the song' }).click()
    await expect(page.getByRole('listitem', { name: 'First pass' })).toBeVisible()

    await page.getByRole('link', { name: 'Storage and backup' }).click()
    const downloading = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download a backup' }).click()
    const file = info.outputPath('backup.zip')
    await (await downloading).saveAs(file)
    const other = await (await browser.newContext()).newPage()
    await other.goto('/#/storage')
    await other.getByLabel('Backup file').setInputFiles(file)
    await other.getByRole('button', { name: 'Restore', exact: true }).click()
    await expect(other.getByText('1 item added.')).toBeVisible()
    await other.goto('/#/recording')
    await other.getByRole('button', { name: 'Play First pass' }).click()
    await expect(other.getByRole('button', { name: 'Pause First pass' })).toBeVisible()
  })
})

test('a blocked microphone gets a clear next step', async ({ page }) => {
  await page.goto('/#/recording')
  await expect(record(page)).toBeDisabled()
  await page.getByRole('button', { name: 'Turn on the microphone' }).click()
  await expect(page.getByRole('alert')).toContainText('isn’t allowed to use the microphone')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled()
})

test('no microphone gets a clear next step', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('none', 'NotFoundError'))
  })
  await page.goto('/#/recording')
  await page.getByRole('button', { name: 'Turn on the microphone' }).click()
  await expect(page.getByRole('alert')).toContainText('No microphone was found')
})
