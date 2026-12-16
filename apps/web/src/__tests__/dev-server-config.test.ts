import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Configuration invariants for the local session cookie.
 *
 * The local API must own the cookie scope: the session cookie stays
 * host-scoped (no `Domain` attribute) so it is accepted by every local
 * hostname a developer may use (`localhost` and `127.0.0.1`). Neither the
 * Vite proxy nor the Playwright-managed API may pin a fixed session domain,
 * because a pinned domain makes the browser reject the cookie and the next
 * authenticated request returns 401.
 *
 * These are source-level invariants on purpose: the defect is the presence of
 * forbidden configuration keys, not a runtime return value.
 */

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

const viteConfig = readFileSync(path.join(appRoot, 'vite.config.ts'), 'utf8')
const playwrightConfig = readFileSync(path.join(appRoot, 'playwright.config.ts'), 'utf8')

describe('local dev server configuration', () => {
  it('does not rewrite cookie domains in the Vite proxy', () => {
    expect(
      viteConfig,
      'apps/web/vite.config.ts must not contain "cookieDomainRewrite": the proxy must forward the host-only session cookie unchanged so it stays scoped to the host that issued it.',
    ).not.toContain('cookieDomainRewrite')
  })

  it('does not impose a fixed session domain on the Playwright-managed API', () => {
    expect(
      playwrightConfig,
      'apps/web/playwright.config.ts must not set "SESSION_DOMAIN": the local session cookie must remain host-scoped (null/unset) so browsers accept it on both localhost and 127.0.0.1.',
    ).not.toMatch(/\bSESSION_DOMAIN\s*:/)
  })
})
