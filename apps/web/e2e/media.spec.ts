import { expect, test, type Page } from '@playwright/test'
import { trackCleanliness } from './track-cleanliness'
import { registerUser } from './helpers/auth'

function uniqueEmail() {
  return `e2e-media-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.example.com`
}

async function switchToRegister(page: Page) {
  // The guest landing at "/" is the marketing hero; auth forms live at
  // "/login" (redesign of issue #158).
  await page.goto('/login')
  const registerHeading = page.getByRole('heading', { name: 'Create your workspace' })
  if (await registerHeading.isVisible().catch(() => false)) return
  await page.getByRole('button', { name: 'Create one' }).click()
  await expect(registerHeading).toBeVisible()
}

async function openProject(page: Page, projectName: string) {
  await page.getByRole('button', { name: `Open ${projectName}` }).click()
  await expect(page.getByRole('button', { name: 'Back to projects' })).toBeVisible()
}

/**
 * The redesign (issue #158) moved project creation to its own route; fill
 * and submit the dedicated form, then wait for the project to be listed.
 */
async function createProject(page: Page, projectName: string) {
  await page.goto('/projects/create')
  await expect(page.getByLabel('Project Name')).toBeVisible()
  await page.getByLabel('Project Name').fill(projectName)
  const created = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/projects' && response.request().method() === 'POST')
  // Exact lowercase-p label: the sidebar item is "Create Project" (capital P).
  await page.getByRole('button', { name: 'Create project', exact: true }).click()
  const projectResponse = await created
  expect(projectResponse.status()).toBe(201)
  const { data: project } = await projectResponse.json()
  await expect(page.getByText(projectName)).toBeVisible()
  return project
}

test.describe('Media Upload and Management', () => {
  test('upload video → appears in list → delete removes it', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Test User', email)

    await createProject(page, 'Media Test Project')

    await openProject(page, 'Media Test Project')

    await page.getByLabel('Upload Video').setInputFiles('e2e/fixtures/minimal.mp4')
    await page.getByRole('button', { name: 'Upload', exact: true }).click()

    await expect(page.getByText('minimal.mp4')).toBeVisible()

    await page.getByRole('button', { name: `Delete minimal.mp4` }).click()
    await page.getByRole('button', { name: `Confirm delete minimal.mp4` }).click()
    await expect(page.getByText('No media assets yet')).toBeVisible()
  })

  test('rejects non-video file upload', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Test User', email)

    await createProject(page, 'Test Project')

    await openProject(page, 'Test Project')

    await page.getByLabel('Upload Video').setInputFiles({
      name: 'test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('fake-text-content'),
    })
    await page.getByRole('button', { name: 'Upload', exact: true }).click()

    await expect(page.getByText(/file type|validation failed/i)).toBeVisible()
  })

  test('imports via YouTube URL → appears in list', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Test User', email)

    const project = await createProject(page, 'YouTube Import Project')

    await openProject(page, 'YouTube Import Project')

    await page.getByLabel('Import from YouTube URL').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    const importResponse = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/v1/projects/' + project.id + '/media/import/youtube' && response.request().method() === 'POST')
    await page.getByRole('button', { name: 'Import', exact: true }).click()
    expect((await importResponse).status()).toBe(202)

    await expect(page.getByText('youtube-import')).toBeVisible()
  })

  test('shows client-side error for invalid YouTube URL', async ({ page }) => {
    const email = uniqueEmail()
    await registerUser(page, 'Test User', email)

    await createProject(page, 'Invalid URL Project')

    await openProject(page, 'Invalid URL Project')

    await page.getByLabel('Import from YouTube URL').fill('https://example.com/video')
    await page.getByRole('button', { name: 'Import', exact: true }).click()

    await expect(page.getByRole('alert')).toBeVisible()
    await expect(await page.getByRole('alert').innerText()).toMatch(
      /Please enter a valid YouTube URL/,
    )
    await expect(page.getByText('No media assets yet')).toBeVisible()
  })
})
