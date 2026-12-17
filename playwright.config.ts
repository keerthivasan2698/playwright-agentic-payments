import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
 import dotenv from 'dotenv';
 import path from 'path';
 dotenv.config({ path: path.resolve(__dirname, '.env') });

/** The public demo site. BASE_URL points the tests at another copy, e.g. the local Toolshop that CI starts. */
const PUBLIC_SITE = 'https://practicesoftwaretesting.com';
const baseURL = (process.env.BASE_URL || PUBLIC_SITE).replace(/\/+$/, '');
const usesPublicSite = baseURL === PUBLIC_SITE;

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* On CI: 1 worker against the public demo site (shared and slow), 2 against a private local copy
     (CI starts one, see .github/workflows/playwright.yml). See also `projects` below. */
  workers: process.env.CI ? (usesPublicSite ? 1 : 2) : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'html',
  /* The public demo site is shared and can be slow. Every checkout test first registers a user,
     logs in and walks the wizard to the Payment step, so allow generous time per test. */
  timeout: 180_000,
  expect: { timeout: 30_000 },
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    baseURL,
    /* The Toolshop app marks elements with data-test="...": make page.getByTestId() use it */
    testIdAttribute: 'data-test',
    actionTimeout: 30_000,
    navigationTimeout: 60_000,

    /* Evidence: a screenshot for every test; video and full trace kept only when a test fails */
    screenshot: 'on',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
    /* On CI only the chromium project runs: the suite was healed on Chromium only. */
  ].filter((project) => !process.env.CI || project.name === 'chromium'),

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});