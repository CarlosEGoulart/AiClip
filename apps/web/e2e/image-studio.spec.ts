import { test, expect, type APIResponse, type Page, type Response } from '@playwright/test'
import { trackCleanliness, expectClean } from './track-cleanliness'
import { registerUser, openNavigationIfCompact } from './helpers/auth'

function uniqueEmail() {
  return `e2e-image-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.example.com`
}

type ImageStudioFocusTarget = { key: string; selector: string }

const IMAGE_STUDIO_FOCUS_TARGETS: ImageStudioFocusTarget[] = [
  { key: 'image-studio-nav', selector: '.nav-item[aria-label="Image Studio"]' },
  { key: 'prompt', selector: '#image-prompt' },
  { key: 'style-preset', selector: '#image-style-preset' },
  { key: 'dimensions', selector: '#image-dimensions' },
  { key: 'generate', selector: '.image-studio button[type="submit"]' },
  { key: 'download', selector: '.image-gallery-download' },
]

async function switchToRegister(page: Page) {
  // The guest landing at "/" is the marketing hero; auth forms live at
  // "/login" (redesign of issue #158).
  await page.goto('/login')
  const registerHeading = page.getByRole('heading', { name: 'Create your workspace' })
  if (await registerHeading.isVisible().catch(() => false)) return
  await page.getByRole('button', { name: 'Create one' }).click()
  await expect(registerHeading).toBeVisible()
}

async function createProjectViaUi(page: Page, projectName: string): Promise<number> {
  // The redesign (issue #158) moved project creation to its own route.
  await page.goto('/projects/create')
  await expect(page.getByLabel('Project Name')).toBeVisible()
  await page.getByLabel('Project Name').fill(projectName)
  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/projects' &&
      response.request().method() === 'POST',
  );
  // Exact lowercase-p label: the sidebar item is "Create Project" (capital P).
  await page.getByRole('button', { name: 'Create project', exact: true }).click()
  const projectResponse = await created
  expect(projectResponse.status()).toBe(201)
  const body = await projectResponse.json()
  expect(body.data).toBeDefined()
  await expect(page.getByText(projectName)).toBeVisible()
  return body.data.id as number
}

async function openProject(page: Page, projectName: string) {
  await page.getByRole('button', { name: `Open ${projectName}` }).click()
  await expect(page.getByRole('button', { name: 'Back to projects' })).toBeVisible()
  // The media page opens first and names the screen with the project title.
  await expect(page.getByRole('heading', { level: 1, name: projectName })).toBeVisible()
}

async function openImageStudioTab(page: Page): Promise<Response> {
  const imagesSeen = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/images' && response.request().method() === 'GET')
  // Image Studio moved from a project tab to the sidebar navigation.
  await openNavigationIfCompact(page)
  await page.getByRole('button', { name: 'Image Studio', exact: true }).click()
  const response = await imagesSeen
  expect(response.status()).toBe(200)

  const body = await response.json()
  expect(Object.keys(body.data).sort()).toEqual(['data', 'links', 'meta'])
  expect(body.data.data).toEqual([])
  expect(body.data.meta.total).toBe(0)

  await expect(page.getByText('No images yet')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Image Studio', exact: true })).toBeVisible()

  return response
}

const PROMPT = 'A serene mountain lake at sunrise'

async function runGenerateFlow(page: Page) {
  await page.getByLabel('Prompt').fill(PROMPT)
  await page.getByLabel('Style preset').selectOption('cinematic')
  await page.getByLabel('Dimensions').selectOption('vertical')

  const generateSeen = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/images/generate' && response.request().method() === 'POST')
  const refetchSeen = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/images' && response.request().method() === 'GET')
  await page.getByRole('button', { name: 'Generate' }).click()

  const generateResponse = await generateSeen
  expect(generateResponse.status()).toBe(202)
  const generateBody = await generateResponse.json()
  expect(generateBody.data.status).toBe('pending')
  expect(generateBody.data.download_url).toBeNull()
  expect(Object.keys(generateBody.data).sort()).toEqual(['created_at', 'download_url', 'height', 'id', 'mime_type', 'parameters', 'project_id', 'prompt', 'size_bytes', 'status', 'updated_at', 'width'])
  expect(JSON.stringify(generateBody)).not.toContain('storage_disk')
  expect(JSON.stringify(generateBody)).not.toContain('storage_key')
  expect(JSON.stringify(generateBody)).not.toContain('user_id')
  expect(JSON.stringify(generateBody)).not.toContain('bucket')

  const pendingBadge = page.getByText('Pending')
  if (await pendingBadge.isVisible()) {
    await expect(pendingBadge).toHaveClass(/bg-gray-100/)
  }

  const refetchResponse = await refetchSeen
  expect(refetchResponse.status()).toBe(200)
  const refetchBody = await refetchResponse.json()
  expect(Object.keys(refetchBody.data).sort()).toEqual(['data', 'links', 'meta'])
  expect(JSON.stringify(refetchBody)).not.toContain('storage_disk')
  expect(JSON.stringify(refetchBody)).not.toContain('storage_key')
  expect(JSON.stringify(refetchBody)).not.toContain('user_id')
  expect(JSON.stringify(refetchBody)).not.toContain('bucket')

  await expect(page.getByText('Generated')).toBeVisible({ timeout: 10000 })
  await expect(page.getByText('Generated')).toHaveClass(/bg-green-100/)
  await expect(page.getByText('Pending')).toHaveCount(0)
  await expect(page.getByText('Generating…')).toHaveCount(0)
  await expect(page.getByText('1080 × 1920')).toBeVisible()
  await expect(page.getByText(/KB/)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Generated images' }).getByText(PROMPT)).toBeVisible()
  // Scope to the gallery: the sidebar navigation also renders list items.
  await expect(
    page.getByRole('list', { name: 'Generated images' }).getByRole('listitem'),
  ).toHaveCount(1)

  const generatedItem = refetchBody.data.data[0]
  expect(typeof generatedItem.download_url).toBe('string')
  expect(generatedItem.download_url).toContain(`images/${generatedItem.id}/download`)
  expect(generatedItem.download_url).toContain('signature=')
  expect(generatedItem.download_url).toContain('expires=')

  const preview = page.getByRole('img', { name: /^Generated image:/ })
  await expect(preview).toBeVisible()
  // The bitmap decodes after the element paints: poll instead of reading
  // naturalWidth once, which races on slower viewports.
  await expect
    .poll(() => preview.evaluate((element: HTMLImageElement) => element.naturalWidth), {
      timeout: 10000,
    })
    .toBeGreaterThan(0)

  const downloadLink = page.getByRole('link', { name: 'Download image' })
  await expect(downloadLink).toHaveAttribute('href', /api\/v1\/images\/\d+\/download/)
  await expect(downloadLink).toHaveAttribute('href', /signature=/)
  await expect(downloadLink).toHaveAttribute('href', /expires=/)
}

async function cleanupProject(page: Page, projectName: string) {
  await page.getByRole('button', { name: 'Back to projects' }).click()
  await expect(page.getByRole('button', { name: `Open ${projectName}` })).toBeVisible()
  await page.getByRole('button', { name: `Delete ${projectName}` }).click()
  await page.getByRole('button', { name: `Confirm delete ${projectName}` }).click()
  await expect(page.getByText(/No projects yet/)).toBeVisible({ timeout: 10000 })
}

async function waitForAuthReady(page: Page) {
  // The guest landing at "/" is the marketing hero; auth forms live at
  // "/login" (redesign of issue #158).
  await page.goto('/login')
  await expect(
    page.getByRole('heading', { name: 'Sign in to your workspace' }).or(page.getByRole('heading', { name: 'Create your workspace' })),
  ).toBeVisible({ timeout: 15000 })
}

test.describe('Image Studio (embedded)', () => {
  test('TC-E2E-01 generate-image flow: 202 pending, refetch to generated, whitelist', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    const email = uniqueEmail()
    await waitForAuthReady(page)
    await registerUser(page, 'Image Creator', email)

    const projectName = 'Image Studio Project'
    await createProjectViaUi(page, projectName)
    await openProject(page, projectName)
    await openImageStudioTab(page)

    await runGenerateFlow(page)

    await cleanupProject(page, projectName)
    await expectClean(page, cleanliness)
  })

  test('TC-E2E-02 responsive layout, touch targets, and focus at the configured viewport', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    const email = uniqueEmail()
    await waitForAuthReady(page)
    await registerUser(page, 'Image Explorer', email)

    const projectName = 'Responsive Studio Project'
    await createProjectViaUi(page, projectName)
    await openProject(page, projectName)
    await openImageStudioTab(page)

    await runGenerateFlow(page)

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth)

    const layout = await page.evaluate(() => {
      const grid = document.querySelector('.image-studio-layout')
      if (!grid) return null
      const [form, gallery] = Array.from(grid.children) as HTMLElement[]
      const formBox = form.getBoundingClientRect()
      const galleryBox = gallery.getBoundingClientRect()
      return {
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
        formTop: formBox.top,
        galleryTop: galleryBox.top,
        formLeft: formBox.left,
        galleryLeft: galleryBox.left,
        formBottom: formBox.bottom,
        galleryBottom: galleryBox.bottom,
      }
    })
    expect(layout).not.toBeNull()
    const viewportWidth = page.viewportSize()?.width ?? 0
    if (viewportWidth < 1024) {
      expect(layout?.columns, 'layout grid column count').toBe(1)
      expect(layout!.formTop, 'form above gallery in single column').toBeLessThan(layout!.galleryTop)
    } else {
      expect(layout?.columns, 'layout grid column count').toBe(2)
      expect(layout!.formLeft, 'form left of gallery side-by-side').toBeLessThan(layout!.galleryLeft)
    }

    const clipped = await page.evaluate(() => {
      const viewportWidth = window.innerWidth
      const elements = [
        document.querySelector('.image-studio header'),
        document.querySelector('#image-prompt'),
        document.querySelector('#image-style-preset'),
        document.querySelector('#image-dimensions'),
        document.querySelector('.image-studio button[type="submit"]'),
        document.querySelector('.image-studio [role="list"]'),
        document.querySelector('.image-gallery-card-preview'),
      ]
      return elements.filter((element) => {
        if (!element) return true
        const box = element.getBoundingClientRect()
        return box.left < -0.5 || box.right > viewportWidth + 0.5
      }).length
    })
    expect(clipped, 'elements clipped by the viewport').toBe(0)

    const touchTargets = await page.evaluate(() => {
      const height = (selector: string) =>
        document.querySelector(selector)?.getBoundingClientRect().height ?? 0
      return {
        prompt: height('#image-prompt'),
        'style-preset': height('#image-style-preset'),
        dimensions: height('#image-dimensions'),
        generate: height('.image-studio button[type="submit"]'),
        download: height('.image-gallery-download'),
        'back-to-projects': height('button[aria-label="Back to projects"]'),
      }
    })
    for (const [control, height] of Object.entries(touchTargets)) {
      if (height === 0) continue // element not present in this viewport
      expect(height, `${control} touch-target height`).toBeGreaterThanOrEqual(44)
    }

    // Sidebar navigation (redesign removed the project tabs).
    await openNavigationIfCompact(page)
    await page.getByRole('button', { name: 'Image Studio', exact: true }).click()
    const focusVisible: Record<string, boolean> = {}
    const recordFocusedTarget = () =>
      page.evaluate((targets: FocusTarget[]) => {
        const element = document.activeElement
        if (!element) return null
        const match = targets.find((target) => document.querySelector(target.selector) === element)
        if (!match) return null
        const style = getComputedStyle(element)
        return {
          key: match.key,
          visible:
            (parseFloat(style.outlineWidth) > 0 && style.outlineStyle !== 'none') ||
            style.boxShadow !== 'none',
        }
      }, IMAGE_STUDIO_FOCUS_TARGETS)

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    let hit = await recordFocusedTarget()
    if (hit) focusVisible[hit.key] = hit.visible

    for (
      let i = 0;
      i < 30 && Object.keys(focusVisible).length < IMAGE_STUDIO_FOCUS_TARGETS.length;
      i++
    ) {
      await page.keyboard.press('Tab')
      hit = await recordFocusedTarget()
      if (hit) focusVisible[hit.key] = hit.visible
    }

    expect(Object.keys(focusVisible), 'reached focus targets').toHaveLength(
      IMAGE_STUDIO_FOCUS_TARGETS.length,
    )
    for (const target of IMAGE_STUDIO_FOCUS_TARGETS) {
      expect(focusVisible[target.key], `${target.key} visible focus indicator`).toBe(true)
    }

    await cleanupProject(page, projectName)
    await expectClean(page, cleanliness)
  })
})
