import { expect, test, type Page } from '@playwright/test'
import { trackCleanliness, expectClean } from './track-cleanliness'
import { registerUser } from './helpers/auth'


async function openNavigationIfCompact(page: Page): Promise<void> {
  const width = page.viewportSize()?.width ?? 1440
  if (width > 1024) return
  const toggle = page.getByRole('button', { name: 'Open navigation' })
  if (await toggle.isVisible().catch(() => false)) await toggle.click()
}

function uniqueEmail() {
  return `e2e-layout-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.example.com`
}

async function createProjectViaUi(page: Page, projectName: string): Promise<number> {
  // Sidebar: Create Project item (exact text match, not the form submit button)
  await openNavigationIfCompact(page)
  await page.getByRole('button', { name: 'Create Project', exact: true }).click()
  await page.getByLabel('Project Name').fill(projectName)
  const created = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/v1/projects' && response.request().method() === 'POST',
  )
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
}

test.describe('Layout Redesign — T.1 to T.6', () => {
  test('T.1 hero page loads at /: clear title, primary action obvious', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    // Hero page is public — no auth needed. Clear any existing session first.
    await page.context().clearCookies()
    await page.goto('/')

    // Wait for auth state to resolve and hero page to render
    await expect(page.getByRole('heading', { name: 'Turn long video into short clips' })).toBeVisible({ timeout: 15000 })

    // The hero CTA buttons for unauthenticated users are "Create account" and "Sign in"
    await expect(page.getByRole('button', { name: 'Create account', exact: true })).toBeVisible({ timeout: 10000 })
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible()

    // The landing is intentionally image-free: typography and the two actions
    // carry the first screen (no decorative hero picture).
    await expect(page.locator('.hero-page img')).toHaveCount(0)

    // No blank stretches: the hero occupies the first screen
    const hero = page.getByRole('heading', { name: 'Turn long video into short clips' })
    await expect(hero).toBeInViewport()

    await expectClean(page, cleanliness)
  })

  test('T.2 project creation via sidebar: form, submission, project listed', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    const email = uniqueEmail()
    await registerUser(page, 'Project Creator', email)

    // Dashboard: project list (no hero, no inline create form)
    await expect(page.getByRole('heading', { name: 'Turn long video into short clips' })).not.toBeVisible()

    // Create project via sidebar
    const projectName = 'Layout Project'
    await createProjectViaUi(page, projectName)

    // Project appears in list and can be opened
    await expect(page.getByText(projectName)).toBeVisible()
    await openProject(page, projectName)

    await expectClean(page, cleanliness)
  })

  test('T.3 Image Studio page: form usable, focus visible, 44px touch targets', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    const email = uniqueEmail()
    await registerUser(page, 'Studio Viewer', email)

    const projectName = 'Layout Studio Project'
    await createProjectViaUi(page, projectName)
    await openProject(page, projectName)

    // Navigate to Image Studio via sidebar
    await openNavigationIfCompact(page)
    await page.getByRole('button', { name: 'Image Studio' }).click()
    await expect(page.getByRole('heading', { name: 'Image Studio', exact: true })).toBeVisible()

    // Form usable
    await expect(page.getByLabel('Prompt')).toBeVisible()
    await expect(page.getByLabel('Style preset')).toBeVisible()
    await expect(page.getByLabel('Dimensions')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Generate' })).toBeVisible()

    // No horizontal overflow
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth)

    // Touch targets ≥ 44px
    const touchTargets = await page.evaluate(() => {
      const height = (selector: string) =>
        document.querySelector(selector)?.getBoundingClientRect().height ?? 0
      return {
        prompt: height('#image-prompt'),
        'style-preset': height('#image-style-preset'),
        dimensions: height('#image-dimensions'),
        generate: height('.image-studio button[type="submit"]'),
        'back-to-projects': height('button[aria-label="Back to projects"]'),
      }
    })
    for (const [control, height] of Object.entries(touchTargets)) {
      if (height === 0) continue
      expect(height, `${control} touch-target height`).toBeGreaterThanOrEqual(44)
    }

    // Keyboard navigation: focus visible on controls
    await page.keyboard.press('Tab')
    const focused = await page.evaluate(() => !!document.activeElement && document.activeElement.matches('input, select, textarea, button, [role="tab"]'))
    expect(focused, 'keyboard focus lands on a control').toBe(true)

    await expectClean(page, cleanliness)
  })

  test('T.4 Social Connections page: page header, status, connect button', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    const email = uniqueEmail()
    await registerUser(page, 'Connections Viewer', email)

    // Navigate to Social via sidebar
    await openNavigationIfCompact(page)
    await page.getByRole('button', { name: 'Social' }).click()
    await expect(page.getByRole('heading', { name: 'Social Connections' })).toBeVisible()

    // The page follows the system pattern: a single dashboard h1 and the
    // primary connect action (no secondary page heading).
    await expect(page.locator('h1.dashboard-title')).toHaveCount(1)
    await expect(page.getByRole('button', { name: /connect account/i })).toBeVisible()

    // Keyboard navigable: Tab reaches controls with visible focus
    await page.keyboard.press('Tab')
    let focusedAny = false
    for (let i = 0; i < 12 && !focusedAny; i++) {
      await page.keyboard.press('Tab')
      focusedAny = await page.evaluate(() => !!document.activeElement && (document.activeElement as HTMLElement).matches('button, a, input, [role="tab"]'))
    }
    expect(focusedAny, 'keyboard reaches an interactive control').toBe(true)

    await expectClean(page, cleanliness)
  })

  test('T.5 mobile viewport 390x844: layout intentional, touch targets accessible', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    const email = uniqueEmail()
    await registerUser(page, 'Mobile Viewer', email)

    // Dashboard: hero not present (dashboard is project list only)
    await expect(page.getByRole('heading', { name: 'Turn long video into short clips' })).not.toBeVisible()

    // Create project via sidebar on mobile
    await createProjectViaUi(page, 'Mobile Layout Project')

    // Touch targets accessible on mobile: the sidebar Create Project button
    await openNavigationIfCompact(page)
    const createButton = page.getByRole('button', { name: 'Create Project', exact: true })
    await expect(createButton).toBeVisible()
    const box = await createButton.boundingBox()
    expect(box?.height).toBeGreaterThanOrEqual(44)
    expect(box?.width).toBeGreaterThanOrEqual(44)

    await expectClean(page, cleanliness)
  })

  test('T.6 console/network cleanliness at all viewports', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    const email = uniqueEmail()
    await registerUser(page, 'Cleanliness Viewer', email)

    // Dashboard loads without hero (project list only)
    await expect(page.getByRole('heading', { name: 'Turn long video into short clips' })).not.toBeVisible()

    // Create project and navigate through screens
    await createProjectViaUi(page, 'Cleanliness Project')
    await openProject(page, 'Cleanliness Project')

    await openNavigationIfCompact(page)
    await page.getByRole('button', { name: 'Image Studio' }).click()
    await expect(page.getByRole('heading', { name: 'Image Studio', exact: true })).toBeVisible()

    await openNavigationIfCompact(page)
    await page.getByRole('button', { name: 'Social' }).click()
    await expect(page.getByRole('heading', { name: 'Social Connections' })).toBeVisible()

    await expectClean(page, cleanliness)
  })

  test('T.7 connections cards: system header alignment, single-line actions, intact names', async ({ page }) => {
    const cleanliness = trackCleanliness(page)

    const email = uniqueEmail()
    await registerUser(page, 'Connections Layout Viewer', email)

    // The connections header must start at the same x as the Projects
    // dashboard header: /connections follows the system pattern instead of
    // inventing its own alignment.
    await page.goto('/projects')
    await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
    const projectsTitleX = await page.evaluate(() =>
      Math.round(document.querySelector('.dashboard-title')?.getBoundingClientRect().x ?? -1),
    )
    expect(projectsTitleX, 'Projects dashboard title is rendered').toBeGreaterThan(0)

    // Serve one connection per action state so every card variant is measured.
    const connection = (
      id: number,
      platform: string,
      platformLabel: string,
      displayName: string,
      status: string,
      channelUrl: string | null,
      lastError: string | null,
    ) => ({
      id,
      platform,
      platform_label: platformLabel,
      display_name: displayName,
      avatar_url: null,
      channel_url: channelUrl,
      status,
      last_error: lastError,
      created_at: '2026-12-10T10:00:00.000000Z',
      updated_at: '2026-12-10T10:00:00.000000Z',
    })

    await page.route('**/api/v1/social/connections', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            connection(1, 'youtube', 'YouTube', 'AiClip Official Channel', 'connected', 'https://youtube.com/@aiclip', null),
            connection(2, 'instagram', 'Instagram', '@aiclip.studio', 'expired', null, null),
            connection(3, 'tiktok', 'TikTok', 'AiClip Clips', 'error', null, 'Authorization was revoked'),
          ],
          links: { first: null, last: null, prev: null, next: null },
          meta: { current_page: 1, from: 1, last_page: 1, per_page: 15, to: 3, total: 3 },
        }),
      }),
    )

    await page.goto('/connections')
    await expect(page.getByRole('heading', { name: 'Social Connections' })).toBeVisible()
    await expect(page.locator('.connection-card')).toHaveCount(3)
    await expect(page.getByRole('button', { name: 'Back to projects' })).toBeVisible()

    const connectionsTitleX = await page.evaluate(() =>
      Math.round(document.querySelector('.dashboard-title')?.getBoundingClientRect().x ?? -1),
    )
    expect(connectionsTitleX, 'connections header shares the Projects x position').toBe(projectsTitleX)

    const layout = await page.evaluate(() => {
      const doc = document.documentElement

      const buttons = [...document.querySelectorAll('.card-actions .btn')].map((b) => ({
        label: b.textContent?.trim() ?? '',
        height: Math.round(b.getBoundingClientRect().height),
      }))

      // A card name must never break inside a word: group the rendered
      // characters by line box and require whitespace at every line boundary.
      const midWordBreaks: string[] = []
      document.querySelectorAll('.card-name').forEach((el) => {
        const range = document.createRange()
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        const chars: { ch: string; top: number }[] = []
        let node: Node | null = walker.nextNode()
        while (node) {
          const text = node.textContent ?? ''
          for (let i = 0; i < text.length; i++) {
            range.setStart(node, i)
            range.setEnd(node, i + 1)
            const rect = range.getBoundingClientRect()
            chars.push({ ch: text[i], top: Math.round(rect.top) })
          }
          node = walker.nextNode()
        }
        for (let i = 0; i < chars.length - 1; i++) {
          const current = chars[i]
          const next = chars[i + 1]
          if (current.top === next.top) continue
          if (!/\s/.test(current.ch) && !/\s/.test(next.ch)) {
            midWordBreaks.push(`"${el.textContent?.trim()}" splits between "${current.ch}" and "${next.ch}"`)
          }
        }
      })

      return {
        overflow: doc.scrollWidth > doc.clientWidth,
        buttons,
        midWordBreaks,
      }
    })

    expect(layout.overflow, 'no horizontal overflow').toBe(false)
    expect(layout.midWordBreaks, 'card names never break mid-word').toEqual([])
    expect(layout.buttons, 'every card exposes one action').toHaveLength(3)
    for (const btn of layout.buttons) {
      expect(btn.height, `action "${btn.label}" stays on a single line`).toBeLessThanOrEqual(50)
    }

    await expectClean(page, cleanliness)
  })
})
