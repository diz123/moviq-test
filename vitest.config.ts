import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
    // One time zone for every run, so time-label assertions are stable (T21).
    env: { TZ: 'Asia/Ho_Chi_Minh' },
    passWithNoTests: true,
    // Tests share one database: run files one after another.
    fileParallelism: false,
  },
});
