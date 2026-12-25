import { defineConfig } from '@playwright/test';

/** Another port lets several checkouts run their tests at once. */
const PORT = Number(process.env.PORT ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  // Shared CI runners draw by software on a few slow cores.
  timeout: process.env.CI ? 180_000 : 60_000,
  // Software WebGL can keep the page busy for seconds, more so when several tests run at once.
  expect: { timeout: process.env.CI ? 60_000 : 30_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  // As many as a runner's four cores get by default, wherever CI is imitated (scripts/ci.mjs).
  workers: process.env.CI ? 2 : undefined,
  // On CI each failure also becomes an annotation on the run, readable without its logs.
  reporter: process.env.CI ? [['github'], ['line']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    // Software WebGL, so that the tests run on machines without a GPU.
    launchOptions: {
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
});
