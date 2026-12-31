import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e })
})

/** Half a second of 16-bit stereo, 44.1 kHz, with different sound on each side. */
function stereoWav() {
  const frames = 22050
  const b = Buffer.alloc(44 + frames * 4)
  b.write('RIFF', 0); b.writeUInt32LE(36 + frames * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22)
  b.writeUInt32LE(44100, 24); b.writeUInt32LE(44100 * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    b.writeInt16LE(Math.round(Math.sin(i / 20) * 12000), 44 + i * 4)
    b.writeInt16LE(Math.round(Math.sin(i / 50) * 6000), 46 + i * 4)
  }
  return b
}

test('imports a sound file without changing a sample, and explains files it can’t read', async ({ page }) => {
  const wav = stereoWav()
  await page.goto('/#/library')
  await expect(page.getByText('Nothing here yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Import a sound file' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Choose one or more files').setInputFiles([
    { name: 'porch demo.wav', mimeType: 'audio/wav', buffer: wav },
    { name: 'tune.mid', mimeType: 'audio/midi', buffer: Buffer.from('MThd\0\0\0\x06') },
    { name: 'letter.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('this is only words') },
  ])
  await dialog.getByRole('button', { name: 'Import', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('“tune.mid” wasn’t added. That’s a MIDI file.')
  await expect(dialog.getByRole('alert')).toContainText('“letter.mp3” wasn’t added. The browser can’t read that kind of file. MP3, WAV, M4A, OGG and FLAC work.')
  await dialog.getByRole('button', { name: 'Close' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Imported audio 1' }).click()
  await expect(page.getByRole('listitem', { name: 'porch demo' })).toContainText('Imported, 0:00')
  await page.getByRole('button', { name: 'Play porch demo' }).click()

  const saved = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export porch demo as WAV' }).click()
  const out = readFileSync(await (await saved).path())
  expect(out.readUInt32LE(24)).toBe(44100)
  expect(out.readUInt16LE(22)).toBe(2)
  for (const i of [0, 1, 777, 30001, 44099]) expect(Math.round(out.readIntLE(44 + i * 3, 3) / 256)).toBeCloseTo(wav.readInt16LE(44 + i * 2), -0.5)
})

test('finds old ideas by their words, and says when nothing matches', async ({ page }) => {
  await page.goto('/')
  const question = await page.getByRole('region', { name: 'A question to write from' }).getByRole('paragraph').innerText()
  await page.getByRole('button', { name: 'Write my answer' }).click()
  await expect(page.getByText(question)).toBeVisible()
  await page.getByRole('textbox').first().fill('A light in the window at the end of the road')
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await page.goto('/#/library')
  await page.getByLabel('Search your library').fill('window road')
  await expect(page.getByRole('link', { name: /Loose idea/ })).toBeVisible()
  await page.getByLabel('Search your library').fill('submarine')
  await expect(page.getByText('Nothing matches.')).toBeVisible()
  await page.getByRole('button', { name: 'Show everything' }).click()
  await expect(page.getByRole('link', { name: /Loose idea/ })).toBeVisible()
})

test.describe('from nothing to a finished song', () => {
  test.use({ permissions: ['microphone'] })
  test('Start Creating leads to a three-track song, exported and kept', async ({ page }) => {
    test.setTimeout(60000)
    await page.goto('/')
    await expect(page.getByLabel('Suggested next step')).toContainText('press Start Creating')
    await page.getByRole('button', { name: 'Start Creating' }).click()
    await page.getByLabel('Song title').fill('First One')
    await page.getByRole('link', { name: 'Record in layers' }).click()
    await page.getByRole('button', { name: 'Turn on the microphone' }).click()
    await page.getByLabel('Count-in before recording').selectOption('0')
    for (const [i, kind] of ['guitar', 'vocal', 'harmonica'].entries()) {
      await page.getByLabel('Record onto').selectOption(`new:${kind}`)
      await page.getByRole('button', { name: 'Record', exact: true }).click()
      if (i === 0) await page.getByRole('button', { name: 'They’re on. Record' }).click()
      await page.waitForTimeout(1200)
      await page.getByRole('button', { name: 'Stop', exact: true }).click()
      await expect(page.getByRole('listitem', { name: /^Track / })).toHaveCount(i + 1)
    }
    const saved = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export the mix as WAV' }).click()
    expect((await saved).suggestedFilename()).toBe('First One mix.wav')
    await expect(page.getByText('A copy is in My Library.')).toBeVisible()
    await page.getByRole('navigation', { name: 'Rooms' }).getByRole('link', { name: 'My Library' }).click()
    await page.getByRole('button', { name: 'Exported songs 1' }).click()
    await expect(page.getByRole('listitem', { name: /^First One, mix of/ })).toBeVisible()
    await page.getByRole('navigation', { name: 'Rooms' }).getByRole('link', { name: 'Studio Home' }).click()
    await expect(page.getByRole('region', { name: 'Recently recorded' }).getByRole('button', { name: /^Play First One, mix of/ })).toBeVisible()
  })
})
