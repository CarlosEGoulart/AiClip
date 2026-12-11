import { expect, type Page } from '@playwright/test'

/**
 * Shared, UI-based authentication helper for E2E specs.
 *
 * Registers users entirely through the browser UI.
 *
 * Instead this helper:
 *   1. Loads the app and waits for hydration (`networkidle`)
 *   2. If already authenticated (logout button visible), skip registration
 *   3. Otherwise, waits for login/register heading and registers via browser UI
 *   4. Clicks "Create Account"
 *   5. Waits for the "Log out" button in the sidebar as the proven-authenticated gate
 *
 * The session cookie is set by Laravel on the real register response through
 * the browser's own cookie jar, so the browser context stays consistent.
 */
export async function registerUser(
  page: Page,
  name: string,
  email: string,
): Promise<void> {
  // Proven-authenticated gate: the logout button lives in the sidebar footer.
  // On compact viewports the sidebar is a closed drawer — wait for the header
  // toggle (proof the shell mounted), open it, and require the logout button
  // to be inside the viewport so later test clicks hit it.
  const gateOnAuthenticatedShell = async (): Promise<void> => {
    const isCompact = (page.viewportSize()?.width ?? 1440) <= 1024
    if (isCompact) {
      const toggle = page.getByRole('button', { name: 'Open navigation' })
      await expect(toggle).toBeVisible({ timeout: 15000 })
      await toggle.click()
    }
    const logoutButton = page.getByRole('button', { name: /log out/i }).first()
    await expect(logoutButton).toBeVisible({ timeout: 15000 })
    if (isCompact) {
      await expect(logoutButton).toBeInViewport()
    }
  }

  // 1. Navigate to app and wait for hydration
  await page.goto('/login')
  await page.waitForLoadState('networkidle')

  // If already authenticated (e.g. previous test in same worker left a
  // valid session), skip registration.
  const alreadySignedIn = await page
    .getByRole('button', { name: /log out/i })
    .first()
    .isVisible()
    .catch(() => false)
  if (alreadySignedIn) {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await gateOnAuthenticatedShell()
    return
  }

  // 2. Wait for login or register heading
  await expect(
    page.getByRole('heading', { name: 'Sign in to your workspace' }).or(
      page.getByRole('heading', { name: 'Create your workspace' }),
    ),
  ).toBeVisible({ timeout: 15000 })

  // 3. If on login view, switch to register view
  const loginHeading = page.getByRole('heading', { name: 'Sign in to your workspace' })
  const registerHeading = page.getByRole('heading', { name: 'Create your workspace' })
  if (await loginHeading.isVisible()) {
    await page.getByRole('button', { name: 'Create one' }).click()
    await expect(registerHeading).toBeVisible()
  }

  // 4. Fill register form via browser UI
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('password123')
  await page.getByLabel('Confirm Password', { exact: true }).fill('password123')

  // 5. Submit
  await page.getByRole('button', { name: 'Create Account' }).click()

  // 6. Gate on the authenticated shell.
  await gateOnAuthenticatedShell()
}

/**
 * Opens the navigation drawer on compact viewports so footer controls
 * (identity block, Log out) and sidebar items are on screen. No-op at
 * desktop widths or when the drawer is already open. Waits for the header
 * toggle because right after a navigation the shell may still be booting.
 */
export async function openNavigationIfCompact(page: Page): Promise<void> {
  const width = page.viewportSize()?.width ?? 1440
  if (width > 1024) return
  if ((await page.locator('.sidebar--open').count()) > 0) return
  const toggle = page.getByRole('button', { name: 'Open navigation' })
  await expect(toggle).toBeVisible({ timeout: 15000 })
  await toggle.click()
  await expect(page.locator('.sidebar--open')).toBeVisible()
}
