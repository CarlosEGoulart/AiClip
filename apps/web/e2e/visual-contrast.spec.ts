import { expect, test } from '@playwright/test'

/*
 * Regression coverage for issue #158: feature token files must not leak
 * global :root variables that make headings near-invisible on light surfaces.
 * A heading must keep a WCAG AA text/background contrast ratio (>= 4.5).
 */

function parseRgb(value: string): [number, number, number] {
  const match = value.match(/rgba?\(([^)]+)\)/)
  if (!match) throw new Error(`Unsupported color value: ${value}`)
  const parts = match[1].split(',').map((part) => parseFloat(part.trim()))
  return [parts[0], parts[1], parts[2]]
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(parseRgb(a))
  const lb = relativeLuminance(parseRgb(b))
  const lighter = Math.max(la, lb)
  const darker = Math.min(la, lb)
  return (lighter + 0.05) / (darker + 0.05)
}

async function headingContrast(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const heading = document.querySelector('h1') as HTMLElement | null
    if (!heading) throw new Error('No h1 on page')
    // Walk to the nearest ancestor that actually paints a background.
    let node: HTMLElement | null = heading
    let background = ''
    while (node) {
      const candidate = getComputedStyle(node).backgroundColor
      if (candidate && candidate !== 'rgba(0, 0, 0, 0)' && candidate !== 'transparent') {
        background = candidate
        break
      }
      node = node.parentElement
    }
    return { color: getComputedStyle(heading).color, background }
  })
}

test.describe('Visual contrast regression (issue #158)', () => {
  test('hero h1 is legible against the page background', async ({ page }) => {
    await page.context().clearCookies()
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const { color, background } = await headingContrast(page)
    expect(contrastRatio(color, background), `h1 ${color} on ${background}`).toBeGreaterThanOrEqual(4.5)
  })

  test('login h1 is legible against the page background', async ({ page }) => {
    await page.context().clearCookies()
    await page.goto('/login')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const { color, background } = await headingContrast(page)
    expect(contrastRatio(color, background), `h1 ${color} on ${background}`).toBeGreaterThanOrEqual(4.5)
  })
})
