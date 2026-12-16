import { expect, test, type Page } from '@playwright/test'
import { registerUser } from './helpers/auth'
import { trackCleanliness, expectClean } from './track-cleanliness'

/**
 * Regression guard for issue #167: the local session cookie must stay
 * host-scoped so it is accepted by every local hostname.
 *
 * This spec runs against `http://localhost:5173` only (the `desktop-localhost`
 * Playwright project). The existing viewport projects keep using
 * `http://127.0.0.1:5173`, which is the hostname that matched the old pinned
 * cookie domain and therefore hid the defect.
 *
 * The flow is the human path a developer takes: register, create a project,
 * and keep the session alive. A pinned cookie domain makes the browser reject
 * the session cookie, the project request returns 401, and the UI shows
 * "Your session has expired".
 */

function uniqueEmail() {
  return `e2e-session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.example.com`
}

function uniqueProjectName() {
  return `Session Project ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
}

/**
 * Creates a project through the real UI and returns the created project id.
 * The POST response must be exactly 201 Created.
 */
async function createProjectViaUi(page: Page, projectName: string): Promise<number> {
  // The redesign (issue #158) moved project creation to its own route.
  await page.goto('/projects/create')
  await expect(page.getByRole('heading', { name: 'Create project' })).toBeVisible()
  await expect(page.getByLabel('Project Name')).toBeVisible()
  await page.getByLabel('Project Name').fill(projectName)
  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/projects' &&
      response.request().method() === 'POST',
  )
  // Exact lowercase-p label: the sidebar item is "Create Project" (capital P).
  await page.getByRole('button', { name: 'Create project', exact: true }).click()
  const projectResponse = await created
  const body = await projectResponse.json()
  expect(
    projectResponse.status(),
    'the project creation request must succeed with a host-scoped session cookie',
  ).toBe(201)
  expect(body.data?.id, 'the created project response must include the project id').toBeDefined()
  expect(body.data?.name, 'the created project response must include the project name').toBe(
    projectName,
  )
  return body.data.id as number
}

/** Deletes the created project through the UI and requires a 204 No Content. */
async function cleanupProject(page: Page, projectId: number, projectName: string): Promise<void> {
  await page.goto('/projects')
  await expect(page.getByRole('button', { name: `Open ${projectName}` })).toBeVisible()
  const deleted = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/v1/projects/${projectId}` &&
      response.request().method() === 'DELETE',
  )
  await page.getByRole('button', { name: `Delete ${projectName}` }).click()
  await page.getByRole('button', { name: `Confirm delete ${projectName}` }).click()
  const deleteResponse = await deleted
  expect(deleteResponse.status(), 'the project deletion request must return 204 No Content').toBe(
    204,
  )
  await expect(page.getByText(projectName)).not.toBeVisible()
}

test.describe('Local session cookie scope', () => {
  test('localhost origin creates a project without expiring the session', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    const email = uniqueEmail()
    const projectName = uniqueProjectName()
    let createdProjectId: number | null = null

    try {
      await registerUser(page, 'Localhost Session User', email)

      // This spec only makes sense on the localhost origin.
      expect(new URL(page.url()).origin).toBe('http://localhost:5173')
      await expect(page.getByText(/Signed in as/).first()).toBeVisible()

      createdProjectId = await createProjectViaUi(page, projectName)
      await expect(page.getByText(projectName)).toBeVisible()
      await expect(page.getByText('Your session has expired', { exact: true })).toHaveCount(0)
    } finally {
      // Never leave data behind, even when an assertion above failed.
      if (createdProjectId !== null) {
        await cleanupProject(page, createdProjectId, projectName)
      }
    }

    await expectClean(page, cleanliness)
  })
})
