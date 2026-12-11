import { expect, test, type Page } from '@playwright/test'
import { registerUser, openNavigationIfCompact } from './helpers/auth'

function uniqueEmail() {
  return `e2e-proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.example.com`
}

function uniqueProjectName() {
  return `Project ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
}

/**
 * The redesign (issue #158) moved project creation to its own route with a
 * dedicated form; the dashboard no longer embed an inline create form.
 */
async function openCreateForm(page: Page): Promise<void> {
  await page.goto('/projects/create')
  await expect(page.getByRole('heading', { name: 'Create project' })).toBeVisible()
  await expect(page.getByLabel('Project Name')).toBeVisible()
}

/** Fills and submits the create form, then waits for the project to list. */
async function createProject(page: Page, projectName: string): Promise<void> {
  await openCreateForm(page)
  await page.getByLabel('Project Name').fill(projectName)
  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/projects' &&
      response.request().method() === 'POST',
  )
  // Exact lowercase-p label: the sidebar item is "Create Project" (capital P).
  await page.getByRole('button', { name: 'Create project', exact: true }).click()
  expect((await created).status()).toBe(201)
  await expect(page.getByText(projectName)).toBeVisible()
}

test.describe('Project Management', () => {
  test('authenticated user can see project creation form', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Project User', email)
    await expect(page.getByText(/Signed in as/).first()).toBeVisible()

    await openCreateForm(page)
    await expect(page.getByRole('heading', { name: 'Create project' })).toBeVisible()
    await expect(page.getByLabel('Project Name')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create project', exact: true })).toBeVisible()
  })

  test('user can create a project after login', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Creator User', email)
    await expect(page.getByText(/Signed in as/).first()).toBeVisible()

    const projectName = uniqueProjectName()
    await createProject(page, projectName)
    await expect(page.getByText(projectName)).toBeVisible()
  })

  test('project persists after page reload', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Persistent User', email)
    await expect(page.getByText(/Signed in as/).first()).toBeVisible()

    const projectName = uniqueProjectName()
    await createProject(page, projectName)
    await expect(page.getByText(projectName)).toBeVisible()

    await page.reload()
    await expect(page.getByText(projectName)).toBeVisible()
    // A reload resets the compact drawer; reopen it to reach the footer.
    await openNavigationIfCompact(page)
    await expect(page.getByText(/Signed in as/).first()).toBeVisible()
  })

  test('user can delete own project', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Deleter User', email)
    await expect(page.getByText(/Signed in as/).first()).toBeVisible()

    const projectName = uniqueProjectName()
    await createProject(page, projectName)
    await expect(page.getByText(projectName)).toBeVisible()

    await page.getByRole('button', { name: `Delete ${projectName}` }).click()
    await expect(page.getByRole('button', { name: `Confirm delete ${projectName}` })).toBeVisible()
    await page.getByRole('button', { name: `Confirm delete ${projectName}` }).click()
    await expect(page.getByText(projectName)).not.toBeVisible()
  })

  test('validation errors displayed for empty project name', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Validation User', email)
    await expect(page.getByText(/Signed in as/).first()).toBeVisible()

    await openCreateForm(page)
    await page.getByRole('button', { name: 'Create project', exact: true }).click()
    await expect(page.getByText(/required/i)).toBeVisible()
  })

  test('multiple projects are listed', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Multi User', email)
    await expect(page.getByText(/Signed in as/).first()).toBeVisible()

    const projectName1 = uniqueProjectName()
    const projectName2 = uniqueProjectName()

    await createProject(page, projectName1)
    await expect(page.getByText(projectName1)).toBeVisible()

    await createProject(page, projectName2)
    await expect(page.getByText(projectName2)).toBeVisible()

    const cards = page.locator('[role="article"]')
    await expect(cards).toHaveCount(2)
  })
})
