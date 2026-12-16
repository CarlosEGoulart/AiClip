import { defineConfig } from '@playwright/test'

const API_HOST = 'http://127.0.0.1:8000'
const WEB_HOST = 'http://127.0.0.1:5173'

// The session-host spec runs once against the localhost origin only. The
// existing viewport projects ignore it so the suite size does not grow.
const SESSION_HOST_SPEC = /session-host\.spec\.ts$/

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  retries: 0,
  outputDir: './test-results/output',
  reporter: [['list'], ['html', { outputFolder: './playwright-report', open: 'never' }]],
  use: {
    baseURL: WEB_HOST,
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'php artisan serve --host=127.0.0.1 --port=8000 --tries=0',
      cwd: '../api',
      url: `${API_HOST}/api/v1/health`,
      reuseExistingServer: true,
      timeout: 60000,
      env: {
        APP_ENV: 'testing',
        QUEUE_CONNECTION: 'sync',
        MEDIA_DISK: 'local',
        SESSION_DRIVER: 'cookie',
        SESSION_LOTTERY: '0',
        // The session cookie must stay host-scoped here (no Domain attribute):
        // a pinned domain makes the browser reject the cookie whenever the app
        // is opened through another local hostname, and the next authenticated
        // request returns 401.
      },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
      url: WEB_HOST,
      reuseExistingServer: true,
      timeout: 120000,
      env: {
        VITE_API_BASE_URL: '',
        VITE_API_PROXY_TARGET: API_HOST,
      },
    },
  ],
  projects: [
    {
      name: 'mobile',
      testIgnore: SESSION_HOST_SPEC,
      use: { browserName: 'chromium', viewport: { width: 390, height: 844 } },
    },
    {
      name: 'tablet',
      testIgnore: SESSION_HOST_SPEC,
      use: { browserName: 'chromium', viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'desktop',
      testIgnore: SESSION_HOST_SPEC,
      use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'desktop-localhost',
      testMatch: SESSION_HOST_SPEC,
      use: {
        browserName: 'chromium',
        viewport: { width: 1440, height: 900 },
        baseURL: 'http://localhost:5173',
      },
    },
  ],
})
