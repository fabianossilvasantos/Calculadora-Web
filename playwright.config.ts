import { defineConfig, devices } from '@playwright/test'
import type { Project } from '@playwright/test'

const PORT = 4173
const VIEWPORT = { width: 1280, height: 800 }

const projects: Project[] = [
  {
    name: 'chromium',
    use: { ...devices['Desktop Chrome'], viewport: VIEWPORT },
  },
  {
    name: 'firefox',
    use: { ...devices['Desktop Firefox'], viewport: VIEWPORT },
  },
  {
    name: 'webkit',
    use: { ...devices['Desktop Safari'], viewport: VIEWPORT },
  },
]

// Edge uses the system install (Windows/macOS); opt in with PW_EDGE=1 so the
// default suite stays portable to machines without Edge.
if (process.env.PW_EDGE === '1') {
  projects.push({
    name: 'msedge',
    use: { ...devices['Desktop Chrome'], channel: 'msedge', viewport: VIEWPORT },
  })
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    screenshot: 'off',
  },
  projects,
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
