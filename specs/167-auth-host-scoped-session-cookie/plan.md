# Implementation Plan — Issue #167

## Title

fix(auth): keep the local session cookie host-scoped so login works on any local hostname

## Description

Implement the single authorized fix for issue #167: keep the local Laravel/Sanctum session cookie host-scoped, remove the Vite proxy's cookie-domain rewrite, make the proxy target configurable, remove the fixed session domain from the Playwright-managed/shared API environment, add a dedicated localhost browser-flow regression spec, add API/configuration-invariant regression tests, and delegate the required README documentation to the Orchestrator's docs subagent.

The implementation follows RED → GREEN → REFACTOR. It does not alter the authentication API contract, authorization rules, application data model, Sanctum/CORS configuration, or deployed-cookie policy.

## Problem

The local API emits `Set-Cookie: aiclip-session=…; domain=127.0.0.1`. A browser at `http://localhost:5173` rejects that cookie, so the next authenticated request returns 401 and the frontend displays “Your session has expired.” The existing Playwright suite only uses `http://127.0.0.1:5173`, the one hostname that matches the pinned domain, so it cannot detect the human-browser failure.

The fix must remove both configuration pins: the API/runtime `SESSION_DOMAIN=127.0.0.1` source and the Vite `cookieDomainRewrite: '127.0.0.1'` source. It must then prove the flow on `localhost` and preserve it on `127.0.0.1`.

## Goal

1. Establish assertion-based RED for the two forbidden configuration entries and a reproducible behavioral RED for the localhost project-creation 401.
2. Make the local session cookie host-only and keep the Vite proxy from changing cookie scope.
3. Add a configurable proxy target with the current value as the default.
4. Add one dedicated `localhost` Playwright project and one self-contained browser-flow spec.
5. Add a host-only API regression guard and two source-level configuration invariants.
6. Keep the full test suites green and document the rule in README through a delegated docs subagent.
7. Preserve issue linearity, scope discipline, English-only content, and independent Tester review.

## Design Decisions

### D-1: Test-first ordering separates valid RED from a green regression guard

The two Vitest invariants are written and run before changing the configs. The Playwright project/spec are added before removing the offending runtime/config values, allowing the old behavior to be reproduced. The Pest cookie-header test is added and run during RED but is recorded as a regression guard because the test environment already has a null session domain.

### D-2: Vite callback configuration is the smallest idiomatic target-resolution change

Use `defineConfig(({ mode }) => ...)` and `loadEnv(mode, process.cwd(), 'VITE_')`. Resolve one trimmed `apiProxyTarget`, fall back to `http://127.0.0.1:8000`, and share it between `/api` and `/sanctum`. Do not read `process.env` ad hoc, duplicate defaults, or add a second proxy abstraction.

### D-3: Cookie scope has one authority: Laravel

The API decides whether the session cookie has a `Domain`; the Vite proxy only forwards it. Both proxy entries retain `changeOrigin: true` because that controls the upstream `Host`/origin behavior and is unrelated to cookie-domain rewriting.

### D-4: The localhost project is isolated by exact filename matching

Use `/session-host\.spec\.ts$/` as both `testIgnore` on the three existing projects and `testMatch` on `desktop-localhost`. This prevents three additional executions while retaining the existing viewport matrix.

### D-5: README ownership is delegated explicitly

The Builder may modify `apps/**` but may not modify `README.md`. The Orchestrator delegates the README edit to a separate docs subagent and reviews that the docs-only diff stays inside the issue scope.

### D-6: Process cleanup is an Orchestrator/environment gate

`reuseExistingServer: true` can reuse a stale API process that still exports `SESSION_DOMAIN=127.0.0.1`, invalidating both RED and GREEN. The Orchestrator must free ports 8000 and 5173 before each targeted Playwright run. This is an environment operation, not a repository change and not part of the Builder's file diff.

## Acceptance Criteria

- [ ] Valid RED is recorded for `cookieDomainRewrite` in `vite.config.ts`.
- [ ] Valid RED is recorded for `SESSION_DOMAIN` in `playwright.config.ts`.
- [ ] Valid behavioral RED is recorded for the localhost spec: expected project creation 201, actual 401/session-expired state under the pre-fix pinned runtime.
- [ ] The API host-only-cookie test is explicitly labeled green-from-the-start regression guard.
- [ ] `apps/api/.env.example`, `apps/web/vite.config.ts`, and `apps/web/playwright.config.ts` match the specification.
- [ ] The localhost E2E spec and all three targeted test layers pass after the fix.
- [ ] Full Pest, Vitest, and Playwright suites, TypeScript, lint, formatting, and governance checks pass with zero failures.
- [ ] The delegated README update documents the host-scoped local-cookie rule and equivalent origins.
- [ ] No real `.env`, auth contract, authorization rule, stale `laravel_session` cleanup, local database cleanup, or unrelated source changes are included.

## Files to Modify/Create

### Builder-owned implementation/test files

- `apps/api/.env.example`
- `apps/web/vite.config.ts`
- `apps/web/playwright.config.ts`
- `apps/web/e2e/session-host.spec.ts`
- `apps/api/tests/Feature/Auth/HostOnlySessionCookieTest.php`
- `apps/web/src/__tests__/LocalSessionCookieConfig.test.ts`

### Docs-subagent-owned file

- `README.md`

### Planner-owned bundle

- `specs/167-auth-host-scoped-session-cookie/spec.md`
- `specs/167-auth-host-scoped-session-cookie/plan.md`
- `specs/167-auth-host-scoped-session-cookie/test-plan.md`

### Not created by Planner

- `specs/167-auth-host-scoped-session-cookie/evidence.md` — Tester-owned verification record.

## Out of Scope

- Giving Playwright its own API/ports or changing the shared `127.0.0.1:8000` / `127.0.0.1:5173` topology.
- Running the local API under `APP_ENV=local` with database session/queue drivers.
- Removing or renaming the stale `laravel_session` `encryptCookies` exception.
- Cleaning the local development database or seeding a QA user.
- Any authentication API contract or authorization change.
- Changing Sanctum stateful domains, CORS origins, cookie name, `Secure`, `HttpOnly`, or `SameSite` policy.
- Refactoring unrelated existing E2E helpers/specs.
- Committing the untracked QA helper or reading/modifying a real `.env`.
- Planner edits to production code, application tests, README, or lifecycle artifacts other than this three-file bundle.

## Security Considerations

- The fix removes cookie scope rather than broadening it: a host-only cookie is sent only to the issuing exact hostname.
- `HttpOnly`, `SameSite=Lax`, session encryption settings, CSRF protection, and Sanctum stateful validation remain unchanged.
- `VITE_API_PROXY_TARGET` is an origin, not a secret. No credentials, cookie values, tokens, or real environment contents enter source, logs, screenshots, or evidence.
- The API test must report only cookie presence/attributes, never the encrypted session-cookie value.
- The docs subagent must not read or publish the real `.env`.

## UX Considerations

- The developer-facing flow succeeds regardless of whether `localhost` or `127.0.0.1` is used; registration is no longer followed by a false session-expired dead end.
- No interface, copy, layout, responsive behavior, or accessibility semantics change.
- The new browser spec runs at desktop width on the `localhost` origin while the existing suite retains all three required viewports on `127.0.0.1`.
- README prevents setup instructions from reintroducing a fixed local session domain.

## Test Scenarios

- **P1:** `localhost` register → create project → 201, project visible, no session-expired state.
- **P2:** `127.0.0.1` register → create project → 201 (existing suite remains green).
- **P3:** successful login's raw session `Set-Cookie` header has no `Domain`; `config('session.domain')` is null.
- **P4:** `vite.config.ts` has no `cookieDomainRewrite`.
- **P5:** `playwright.config.ts` has no `SESSION_DOMAIN` entry.
- **P6:** full Pest/Vitest/Playwright plus TypeScript, lint, formatting, and governance are green.

## Dependencies

- Active issue: GitHub issue #167, open, with no concurrent implementation issue.
- Branch: `@carlosegoulart/167/fix/auth-host-scoped-session-cookie`.
- Local stack: PostgreSQL, Laravel API, Vite, and Playwright Chromium on the existing ports.
- Phase 0 environment change: the untracked QA helper no longer sets `SESSION_DOMAIN` and uses `fuser -k 8000/tcp` to stop the API. It remains untracked/gitignored.
- Orchestrator operation: free ports 8000 and 5173 before targeted RED/GREEN Playwright runs and ensure the launching shell does not export `SESSION_DOMAIN`.
- Orchestrator delegation: assign `README.md` to a docs subagent; the Builder must not edit it.
- Test prerequisites: the existing database, migrations, and deterministic local storage configuration used by the current suites.

## Phase Plan

### Phase 0: Preconditions and ownership confirmation

1. Confirm the checked-out branch is `@carlosegoulart/167/fix/auth-host-scoped-session-cookie` and issue #167 is the only active issue.
2. Confirm the Phase 0 QA-helper change remains local/untracked and that no real `.env` is inspected or changed.
3. Confirm the Orchestrator will own port cleanup and README delegation.
4. Record the current source state: both Vite entries contain `cookieDomainRewrite: '127.0.0.1'`, and the Playwright API web-server env contains `SESSION_DOMAIN: '127.0.0.1'`.

### Phase 1: RED — write tests and prove the missing behavior

#### Step 1.1: Add the Vitest configuration invariants (valid RED #1 and #2)

Create `apps/web/src/__tests__/LocalSessionCookieConfig.test.ts` with two independent cases. Read files relative to the test module so the test does not depend on the shell's current directory:

```ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const viteConfig = readFileSync(
  new URL('../../vite.config.ts', import.meta.url),
  'utf8',
)
const playwrightConfig = readFileSync(
  new URL('../../playwright.config.ts', import.meta.url),
  'utf8',
)

describe('local session cookie configuration', () => {
  it('does not rewrite cookie domains in the Vite proxy', () => {
    expect(viteConfig).not.toContain('cookieDomainRewrite')
  })

  it('does not impose a fixed session domain in Playwright', () => {
    expect(playwrightConfig).not.toMatch(/\bSESSION_DOMAIN\s*:/)
  })
})
```

Run:

```bash
cd apps/web
npx vitest run src/__tests__/LocalSessionCookieConfig.test.ts
```

Expected RED:

- case 1 fails because the source contains `cookieDomainRewrite` (twice);
- case 2 fails because the source contains `SESSION_DOMAIN:`.

Both failures must be assertion failures. Missing dependencies, syntax errors, or an unavailable filesystem are not valid RED.

#### Step 1.2: Add the API host-only-cookie regression guard (green before fix)

Create `apps/api/tests/Feature/Auth/HostOnlySessionCookieTest.php`. Use one Pest case that creates a user, performs a successful login, locates the session cookie in the raw response headers, and checks both the header and Laravel config:

```php
$response = $this->postJson('/api/v1/auth/login', [
    'email' => 'test@example.com',
    'password' => 'password123',
]);

$response->assertOk();

$sessionCookieName = config('session.cookie');
$sessionCookieHeader = collect($response->headers->all('set-cookie'))
    ->first(fn (string $header): bool => str_starts_with($header, $sessionCookieName.'='));

expect($sessionCookieHeader)->not->toBeNull()
    ->and($sessionCookieHeader)->not->toMatch('/;\s*domain=/i')
    ->and(config('session.domain'))->toBeNull();
```

Use the existing Pest conventions (`TestCase`, `RefreshDatabase`, `User::factory()`) and do not log the cookie value. Run:

```bash
cd apps/api
php artisan test --compact tests/Feature/Auth/HostOnlySessionCookieTest.php
```

Expected result: GREEN from the start because `apps/api/phpunit.xml` defines no `SESSION_DOMAIN` and the test session domain is already null. Record this as a **regression guard**, never as RED.

#### Step 1.3: Add the localhost browser-flow spec and Playwright project (valid behavioral RED #3)

Create `apps/web/e2e/session-host.spec.ts` as a single deterministic test:

1. Start `trackCleanliness(page)` before authentication.
2. Generate a unique email and project name.
3. Import and call the shared `registerUser(page, 'Localhost Session User', email)` helper.
4. Assert `new URL(page.url()).origin` is `http://localhost:5173`.
5. Use a spec-local `createProjectViaUi` helper, based on `apps/web/e2e/image-studio.spec.ts`, that:
   - navigates to `/projects/create`;
   - waits for the “Create project” heading and “Project Name” label;
   - starts a `page.waitForResponse` predicate before clicking submit;
   - requires the matching `POST /api/v1/projects` response to be `201`;
   - asserts `body.data.id` and `body.data.name` are present/correct;
   - waits for the project to be visible.
6. Assert `page.getByText('Your session has expired', { exact: true })` has count zero.
7. Use a spec-local `cleanupProject` helper, based on the current project/image-studio cleanup patterns, that deletes the created project, requires `DELETE /api/v1/projects/{id}` → 204, and waits for the project to disappear.
8. Call `expectClean(page, cleanliness)` so an unexpected 401, console error, page error, or failed response fails the test.

Use a unique project name because the current project-delete helper patterns assume a project list with no unrelated projects.

Add the dedicated project to `apps/web/playwright.config.ts` for the RED scaffold while deliberately retaining the old `SESSION_DOMAIN` and Vite rewrite:

```ts
const SESSION_HOST_SPEC = /session-host\.spec\.ts$/
```

- Add `testIgnore: SESSION_HOST_SPEC` to `mobile`, `tablet`, and `desktop`.
- Add `desktop-localhost` with `testMatch: SESSION_HOST_SPEC`, Chromium, `1440x900`, and `baseURL: 'http://localhost:5173'`.

#### Step 1.4: Reproduce the behavioral RED

This step is environment-gated. The Orchestrator must stop any process listening on ports 8000 and 5173 so Playwright starts fresh servers; otherwise `reuseExistingServer: true` may hide the defect. The launching environment must not contain a conflicting API/Vite process.

Run only the new project:

```bash
cd apps/web
npx playwright test session-host.spec.ts --project=desktop-localhost
```

Expected RED under the pre-fix configuration:

- registration returns 201 and the frontend briefly shows its authenticated state;
- the browser rejects the `Domain=127.0.0.1` session cookie at the `localhost` origin;
- `POST /api/v1/projects` returns 401 instead of 201;
- the project page renders “Your session has expired”;
- the cleanliness collector also observes the failed response.

This is a valid behavioral RED: the application is reachable, the test fixture is valid, and the assertion fails because the required session behavior is missing. A database/startup/port failure is not valid RED.

### Phase 2: GREEN — implement the minimal authorized fix

#### Step 2.1: Make the local session-domain rule explicit

In `apps/api/.env.example`, retain:

```dotenv
SESSION_DOMAIN=null
```

and add an English comment explaining that a fixed local domain makes browsers reject the cookie when another local hostname is used. Do not modify the real `.env`.

#### Step 2.2: Remove the proxy cookie rewrite and resolve the target

In `apps/web/vite.config.ts`:

1. Import `loadEnv` from `vite`.
2. Change to `defineConfig(({ mode }) => { ... })`.
3. Resolve the target with `loadEnv(mode, process.cwd(), 'VITE_')`.
4. Use a trimmed non-empty `VITE_API_PROXY_TARGET`, otherwise `http://127.0.0.1:8000`.
5. Set that target on both `/api` and `/sanctum`.
6. Keep `changeOrigin: true`.
7. Remove both `cookieDomainRewrite` entries.

Do not add a secret, a second environment variable, or a proxy rewrite under another spelling.

#### Step 2.3: Remove the fixed Playwright session domain

In `apps/web/playwright.config.ts`:

1. Remove only `SESSION_DOMAIN: '127.0.0.1'` from the API web-server env.
2. Retain `APP_ENV`, `QUEUE_CONNECTION`, `MEDIA_DISK`, `SESSION_DRIVER: 'cookie'`, and `SESSION_LOTTERY: '0'` exactly.
3. Add `VITE_API_PROXY_TARGET: API_HOST` to the Vite web-server env.
4. Retain the exact `testIgnore`/`testMatch` arrangement from Step 1.3.

#### Step 2.4: Prove targeted GREEN

The Orchestrator again frees ports 8000 and 5173 so the new config and env are loaded. Then run:

```bash
cd apps/web
npx vitest run src/__tests__/LocalSessionCookieConfig.test.ts

cd ../api
php artisan test --compact tests/Feature/Auth/HostOnlySessionCookieTest.php

cd ../web
npx playwright test session-host.spec.ts --project=desktop-localhost
```

All three commands must pass. For the Playwright command, explicitly verify that the project-creation response is 201 and no session-expired state is visible.

#### Step 2.5: Delegate and integrate README documentation

The Orchestrator assigns a separate docs subagent the README edit. Required content:

- `http://localhost:5173` and `http://127.0.0.1:5173` are equivalent local origins;
- the local session cookie is intentionally host-scoped;
- leave `SESSION_DOMAIN` unset/null locally and never pin it to one hostname;
- a fixed local domain causes the browser to reject the cookie, so login appears to succeed and the next authenticated request immediately returns 401 / displays session expiration;
- `VITE_API_PROXY_TARGET` optionally selects another API origin and defaults to `http://127.0.0.1:8000`.

The docs subagent may change only `README.md` for this delegated task. The Orchestrator reviews the final diff.

### Phase 3: REFACTOR — quality and complete verification without behavior expansion

#### Step 3.1: Review the implementation for one source of truth

- Confirm the API is the only authority over cookie-domain scope.
- Confirm there is one `DEFAULT_API_PROXY_TARGET` and one resolved target shared by both proxy entries.
- Confirm the Playwright matcher is exact and the existing three projects each ignore the new spec.
- Confirm the E2E spec has one responsibility and no sleeps/fixed timing assumptions.
- Confirm all comments and documentation are English and concise.
- Confirm the stale `laravel_session` exception, Sanctum/CORS config, and auth controller remain untouched.

#### Step 3.2: Run targeted checks again

```bash
cd apps/web
npx vitest run src/__tests__/LocalSessionCookieConfig.test.ts
npx playwright test session-host.spec.ts --project=desktop-localhost

cd ../api
php artisan test --compact tests/Feature/Auth/HostOnlySessionCookieTest.php
vendor/bin/pint --dirty --format agent
```

Rerun Pint and the PHP test after formatting.

#### Step 3.3: Run the complete verification matrix

```bash
cd apps/api
APP_DEBUG=false php artisan test --compact

cd ../web
npm test
npx tsc --noEmit
npm run lint
npm run test:e2e

cd ../..
python3 -m unittest discover -s tests/governance -p 'test_*.py'
```

Expected verified baseline before this issue's additions: Pest 2040 total / 2020 passed / 20 skipped / 0 failed; Vitest 495/495; existing Playwright 126/126; governance 233/233. With exactly one new Pest case, two new Vitest cases, and one new Playwright case, the expected totals are 2041 (2021 passed / 20 skipped), 497/497, and 127 respectively, with zero failures. If execution discovers a different count, the Builder/Tester must reconcile it against the actual diff rather than weakening an assertion.

#### Step 3.4: Scope review

Inspect the final diff and confirm it contains only:

- the six Builder-owned `apps/**` files;
- the delegated `README.md` change;
- the three Planner bundle files and the Tester-owned evidence file when created.

No `node_modules/.aiclip-qa/restore-env.sh`, real `.env`, unrelated app source, governance file, or merge-gate change may be committed.

## Conventional Commit Suggestions

The Orchestrator, not Builder or Tester, owns staging/commits. Suggested atomic commits:

1. `test(auth): guard host-scoped local session configuration` — Refs #167 — new Vitest/Pest/E2E coverage and Playwright test-project arrangement.
2. `fix(auth): keep local session cookie host-scoped` — Refs #167 — env example, Vite proxy, and Playwright web-server configuration.
3. `docs(readme): document host-scoped local sessions` — Refs #167 — delegated README update.

Commits may be combined if the final diff is clearer, but every commit must relate only to issue #167 and use Conventional Commits.

## Verification

### Targeted issue checks

```bash
cd apps/api
php artisan test --compact tests/Feature/Auth/HostOnlySessionCookieTest.php

cd ../web
npx vitest run src/__tests__/LocalSessionCookieConfig.test.ts
npx playwright test session-host.spec.ts --project=desktop-localhost
npx playwright test --list
```

`--list` must show the existing suite three times and `session-host.spec.ts` only under `desktop-localhost`.

### Full checks

```bash
cd apps/api
APP_DEBUG=false php artisan test --compact
vendor/bin/pint --dirty --format agent

cd ../web
npm test
npx tsc --noEmit
npm run lint
npm run test:e2e

cd ../..
python3 -m unittest discover -s tests/governance -p 'test_*.py'
```

### Evidence required from Builder/Tester

- exact RED commands, exit statuses, and assertion messages for both Vitest invariants and the behavioral Playwright 401;
- explicit label that the Pest host-only-cookie test was green before the fix;
- exact GREEN/refactor commands and results;
- console/network cleanliness evidence for the localhost browser flow;
- final diff/scope review;
- independent Tester `Decision: APPROVE` or `Decision: REJECT` in `evidence.md`.
