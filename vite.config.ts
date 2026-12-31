import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// Saved songs belong to one exact web address, so the port must never drift.
const server = { port: 4321, strictPort: true, host: 'localhost' }

export default defineConfig({
  // Relative paths let the same build run at localhost and under /the-studio/ on GitHub Pages.
  base: './',
  server,
  preview: server,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'pronunciations.txt'],
        // The rhyme dictionary is about 3.5 MB (1 MB to download).
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        name: 'The Studio',
        short_name: 'The Studio',
        description: 'A personal music studio that runs in your browser.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#161311',
        theme_color: '#161311',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
})
