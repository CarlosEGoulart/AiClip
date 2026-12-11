import { expect, test } from '@playwright/test'
import { registerUser } from './helpers/auth'

/*
 * Continuation of issue #158: app-screen title semantics, readable supporting
 * text, and a drawn navigation icon instead of an emoji.
 */

function parseRgb(value: string): [number, number, number] {
  const match = value.match(/rgba?\(([^)]+)\)/)
  if (!match) throw new Error(`Unsupported color value: ${value}`)
  const parts = match[1].split(',').map((part) => parseFloat(part.trim()))
  return [parts[0], parts[1], parts[2]]
}

function luminance([r, g, b]: [number, number, number]): number {
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function contrast(a: string, b: string): number {
  const la = luminance(parseRgb(a))
  const lb = luminance(parseRgb(b))
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

test.describe('App screen polish (issue #158 continuation)', () => {
  test('dashboard names the screen with an h1', async ({ page }) => {
    await registerUser(page, 'Title Viewer', `title-${Date.now()}@test.example.com`)
    await page.goto('/projects')
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/projects/i)
  })

  test('publishes names the screen with an h1', async ({ page }) => {
    await registerUser(page, 'Publish Viewer', `publish-${Date.now()}@test.example.com`)
    await page.goto('/publishes')
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/publishes/i)
  })

  test('social h1 is app-screen sized and follows the system header', async ({ page }) => {
    await registerUser(page, 'Social Viewer', `social-${Date.now()}@test.example.com`)
    await page.goto('/connections')
    const heading = page.getByRole('heading', { level: 1 })
    await expect(heading).toBeVisible()
    const size = await heading.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    expect(size, 'h1 font size in px').toBeLessThanOrEqual(32)

    // The unified system header (issue #158) carries the divider rule instead
    // of a supporting paragraph; the heading itself must stay legible (>=4.5:1).
    const header = page.locator('.dashboard-header')
    await expect(header).toBeVisible()
    const divider = await header.evaluate((el) => getComputedStyle(el).borderBottomWidth)
    expect(divider, 'system header divider').toBe('1px')

    const measured = await page.evaluate(() => {
      const h1 = document.querySelector('h1.dashboard-title') as HTMLElement | null
      if (!h1) throw new Error('Missing dashboard title')
      let node: HTMLElement | null = h1
      let background = ''
      while (node) {
        const candidate = getComputedStyle(node).backgroundColor
        if (candidate && candidate !== 'rgba(0, 0, 0, 0)' && candidate !== 'transparent') {
          background = candidate
          break
        }
        node = node.parentElement
      }
      return { color: getComputedStyle(h1).color, background }
    })
    expect(contrast(measured.color, measured.background), `${measured.color} on ${measured.background}`).toBeGreaterThanOrEqual(4.5)
  })

  test('navigation toggle is a drawn icon, not an emoji', async ({ page }) => {
    await page.context().clearCookies()
    await page.goto('/login')
    const toggle = page.locator('.app-menu')
    // The shell renders on authenticated routes; register to reach it.
    if (await toggle.count() === 0) {
      await registerUser(page, 'Icon Viewer', `icon-${Date.now()}@test.example.com`)
    }
    const markup = await toggle.evaluate((el) => el.innerHTML)
    expect(markup).toContain('<svg')
    expect(markup).not.toContain('☰')
  })
})
