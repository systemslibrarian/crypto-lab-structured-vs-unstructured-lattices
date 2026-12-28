import { defineConfig, devices } from '@playwright/test';

// The port is this lab's own, pinned in crypto-lab/tools/playwright-ports.json.
const PORT = 4268;
const BASE = `http://localhost:${PORT}/crypto-lab-structured-vs-unstructured-lattices/`;

// Both lattices are WebGL scenes, and a CI runner has no GPU.
const launchOptions = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: BASE, colorScheme: 'dark', launchOptions },
  projects: [
    { name: 'a11y', testMatch: /a11y\.spec\.ts/ },
    { name: 'claims', testMatch: /claims\.spec\.ts/ },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: BASE,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
