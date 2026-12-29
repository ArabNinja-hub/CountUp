import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'supabase/**/*.test.ts'],
    environment: 'node',
    // Some suites run hundreds of real PostgreSQL operations through PGlite,
    // which can take longer than the 5-second Vitest default on slower machines.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
