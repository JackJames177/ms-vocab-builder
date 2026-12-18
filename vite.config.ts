import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// `base` is '/' for local dev and for a user/org GitHub Pages site. Project
// Pages sites serve from /<repo>/, so the deploy workflow derives VITE_BASE
// from the repo name at build time (e.g. /ms-vocab-builder/). Setting it wrong
// breaks the service worker scope, not just asset URLs, so it lives in one place.
const base = process.env.VITE_BASE ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        // Different name and icon from the SAT app ('SAT Vocab', indigo V) so
        // the two are easy to tell apart on a shared home screen.
        name: 'Word Builder',
        short_name: 'Word Builder',
        description: 'Spaced-repetition vocabulary flashcards for middle school.',
        theme_color: '#7a2414',
        background_color: '#7a2414',
        display: 'standalone',
        // 'any', not portrait: on a shared iPad landscape use is common.
        orientation: 'any',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // The whole app — shell, word data, icons — is precached. There are no
        // runtime network calls, so once installed it works offline forever.
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
      },
      // Lets the service worker be exercised in dev so offline behaviour is
      // verifiable without a production build.
      devOptions: { enabled: true },
    }),
  ],
  // host:true exposes the dev server on the LAN so the app can be opened on a
  // real iPad during development. Ports differ from the sibling projects
  // (defensive-iq 5173, sat-vocab 5174/4174) so all can run side by side.
  server: { host: true, port: 5175, strictPort: true },
  // `vite preview` serves the production build (dist/), which is the only way
  // to exercise the full service-worker precache and verify true offline use.
  preview: { host: true, port: 4175, strictPort: true },
})
