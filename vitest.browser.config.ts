import { defineConfig } from 'vitest/config'

/** Runs against an installed Chrome, see test/browser. */
export default defineConfig({
  test: {
    include: ['test/browser/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
