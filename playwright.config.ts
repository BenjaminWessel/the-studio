import { defineConfig } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** The pretend microphone hears a steady 440 Hz tone at half volume, so tests can check the sound itself. */
const rate = 48000
const seconds = 10
const tone = join(tmpdir(), 'the-studio-test-tone.wav')
const wav = Buffer.alloc(44 + rate * seconds * 2)
wav.write('RIFF', 0)
wav.writeUInt32LE(36 + rate * seconds * 2, 4)
wav.write('WAVEfmt ', 8)
wav.writeUInt32LE(16, 16)
wav.writeUInt16LE(1, 20)
wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(rate, 24)
wav.writeUInt32LE(rate * 2, 28)
wav.writeUInt16LE(2, 32)
wav.writeUInt16LE(16, 34)
wav.write('data', 36)
wav.writeUInt32LE(rate * seconds * 2, 40)
for (let i = 0; i < rate * seconds; i++) wav.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 16384), 44 + i * 2)
writeFileSync(tone, wav)

// Runs against the real production build, in the full browser. The cut-down headless one has no audio input.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4321',
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chromium',
    launchOptions: { args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${tone}`] },
    actionTimeout: 7000,
    trace: 'retain-on-failure',
  },
  webServer: [
    { command: 'npm run build && npm run preview', url: 'http://localhost:4321', reuseExistingServer: false },
    // For e2e/engine.spec.ts, which imports source files directly.
    { command: 'npx vite --port 4322 --strictPort --bypass-lock', url: 'http://localhost:4322', reuseExistingServer: false },
  ],
})
