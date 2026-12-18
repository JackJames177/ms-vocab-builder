import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts on purpose: the scheduler is pure TypeScript, so
// tests need neither the React plugin nor the PWA service-worker build.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
