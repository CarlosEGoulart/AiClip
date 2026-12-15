# Test Plan — Issue #167

## Title

fix(auth): keep the local session cookie host-scoped so login works on any local hostname

## Description

This plan verifies the local host-scoped session-cookie fix at three levels:

1. **Configuration invariants (Vitest):** valid assertion-based RED for the forbidden `cookieDomainRewrite` and Playwright `SESSION_DOMAIN` entries.
2. **Browser behavior (Playwright):** valid behavioral RED for the `localhost` register → create-project flow, followed by GREEN after the fix.
3. **API regression guard (Pest):** a successful login response must issue the session cookie without a `Domain` attribute; this is explicitly green from the start and is not RED evidence.

The complete existing Pest, Vitest, and Playwright suites remain mandatory. The new localhost spec runs exactly once, so the Playwright suite grows by one execution rather than three.

## Problem

The local API currently emits `Domain=127.0.0.1` on the session cookie. The browser at `http://localhost:5173` rejects it, so project creation returns 401 and the frontend displays “Your session has expired.” The existing Playwright base URL is `http://127.0.0.1:5173`, which matches the pinned domain and hides the defect.

A valid test plan must therefore:

- distinguish the two pre-fix configuration defects from the runtime symptom;
- avoid calling the API regression guard RED when it is green in the current test environment;
- reproduce the browser 401 under the old pinned runtime rather than merely re-reading the already reproduced diagnosis;
- prove that the unchanged `127.0.0.1` origin still works;
- prevent the new test from multiplying across the three existing viewport projects.

## Goal

1. Demonstrate RED #1: `vite.config.ts` contains `cookieDomainRewrite`.
2. Demonstrate RED #2: `playwright.config.ts` sets `SESSION_DOMAIN`.
3. Demonstrate RED #3: with the pre-fix pinned runtime, the new `localhost` spec receives 401 on project creation and observes the session-expired state.
4. Record the API no-`Domain` assertion as a green-from-the-start regression guard.
5. Demonstrate GREEN for all targeted checks and the full suites.
6. Validate console, page-error, and network cleanliness for the human browser flow.
7. Keep test execution deterministic and the final diff within issue #167.

## Design Decisions

### D-1: Separate the three RED carriers

The two Vitest cases and the Playwright case fail for different, explicit reasons. The API case is a guard. This prevents a green test or an environment failure from being mislabeled as TDD RED.

### D-2: Read the session cookie from raw response headers

Laravel can expose a parsed cookie object, but the requirement is specifically about the wire-level `Set-Cookie` header. The Pest test therefore reads all `set-cookie` response headers, selects the one whose name matches `config('session.cookie')`, and inspects that raw header string for a `domain=` attribute. It never prints the encrypted cookie value.

### D-3: Use source-level configuration invariants

The defect is the presence of forbidden configuration keys, not a runtime return value from a helper function. The Vitest test reads the two TypeScript config files directly and asserts on their contents. This gives independent, fast RED cases without importing or executing the Vite/Playwright configs.

### D-4: Isolate the new browser spec by exact filename

The same anchored regular expression is used as `testIgnore` on `mobile`, `tablet`, and `desktop`, and as `testMatch` on `desktop-localhost`. The new spec therefore executes once at `http://localhost:5173`.

### D-5: Require fresh local servers for behavioral RED/GREEN

Playwright uses `reuseExistingServer: true`. A stale API process with `SESSION_DOMAIN=127.0.0.1` or a stale Vite process with the old config can invalidate the result. The Orchestrator must free ports 8000 and 5173 before each targeted run. Port/database/startup failures are environment failures, not RED.

### D-6: Keep the E2E spec self-contained

The shared `registerUser` helper and shared cleanliness collectors are imported. The current repository keeps `uniqueEmail`, `createProjectViaUi`, and `cleanupProject` as local patterns in other specs rather than shared exports; the new spec contains minimal local equivalents instead of refactoring unrelated specs.

### D-7: Test the real UI and real proxy path

The browser flow uses the Vite proxy and browser cookie jar. It does not transfer cookies through `page.request`, call the API directly, mock authentication, or assert only a response header.

## Acceptance Criteria

- [ ] RED #1 fails specifically because `vite.config.ts` contains `cookieDomainRewrite`.
- [ ] RED #2 fails specifically because `playwright.config.ts` contains a `SESSION_DOMAIN:` entry.
- [ ] RED #3 fails specifically because `POST /api/v1/projects` returns 401 at `http://localhost:5173` under the pre-fix pinned runtime, with the expected session-expired UI state.
- [ ] The API host-only-cookie test is green before the fix and explicitly labeled a regression guard.
- [ ] After the fix, the targeted Vitest, Pest, and Playwright checks all pass.
- [ ] P1 passes on `localhost`; P2 remains green on `127.0.0.1`.
- [ ] The successful login `Set-Cookie` header has no `Domain` attribute and `config('session.domain')` is null.
- [ ] The full suite results are green with zero failures, and all mandatory static/governance checks pass.
- [ ] The Playwright project listing proves the new spec runs once, not three times.
- [ ] No required test is skipped, weakened, disabled, or replaced by a mock.

## Files to Modify/Create

### Test files created by Builder

- `apps/web/src/__tests__/LocalSessionCookieConfig.test.ts` — two configuration-invariant cases.
- `apps/api/tests/Feature/Auth/HostOnlySessionCookieTest.php` — one successful-login host-only-cookie regression guard.
- `apps/web/e2e/session-host.spec.ts` — one localhost register → create-project → cleanup browser flow.

### Test-support configuration modified by Builder

- `apps/web/playwright.config.ts` — adds the dedicated project/matcher arrangement and removes the fixed session domain.
- `apps/web/vite.config.ts` — removes cookie-domain rewriting and resolves the configurable target.

### Documentation/configuration under verification

- `apps/api/.env.example` — explicit null domain and warning.
- `README.md` — delegated documentation content.

### Planner-owned bundle

- `specs/167-auth-host-scoped-session-cookie/spec.md`
- `specs/167-auth-host-scoped-session-cookie/plan.md`
- `specs/167-auth-host-scoped-session-cookie/test-plan.md`

### Not created by Planner

- `specs/167-auth-host-scoped-session-cookie/evidence.md` — Tester-owned.

## Out of Scope

- Giving Playwright its own API/ports or changing the shared local port topology.
- Running the local API under `APP_ENV=local` with database session/queue drivers.
- Cleaning the stale `laravel_session` `encryptCookies` exception.
- Cleaning the local development database or adding a QA seed user.
- Any authentication API contract or authorization change.
- Changing Sanctum stateful-domain/CORS configuration or production cookie policy.
- Adding new visual design, accessibility behavior, or unrelated UI assertions.
- Mocking the API, browser cookie jar, Vite proxy, or project endpoint in the new behavioral test.
- Presenting the green API regression guard as RED.
- Refactoring unrelated existing E2E helper duplication.

## Security Considerations

- The test observes cookie attributes, not cookie values; no session identifier may be printed or committed.
- The fix narrows cookie scope to the issuing host and leaves `HttpOnly`/`SameSite=Lax` intact.
- The E2E test uses a unique synthetic email under `test.example.com` and a synthetic password; it contains no real user data.
- The API proxy target is an origin only. No credential or secret enters the test, logs, screenshots, or README.
- No real `.env` is read. The only environment file under test is the committed `apps/api/.env.example`.
- The cleanliness collector treats unexpected 4xx/5xx responses as failures; it exempts only the expected initial `GET /api/v1/auth/me` 401, not the project-creation 401 that is the defect.

## UX Considerations

- P1 must exercise the user-visible path: register, remain authenticated, create a project, and see the project without a session-expired message.
- The new origin test runs at `1440x900`; the existing suite retains the complete 390x844, 768x1024, and 1440x900 matrix on `127.0.0.1`.
- There is no visual or copy change. Visual-review approval is N/A because no rendered UI changes; independent running-application interaction, console inspection, network inspection, and error-state inspection remain mandatory because authentication behavior is affected.
- Accessibility fundamentals are N/A for a new assertion because no controls/semantics change; the existing accessibility-bearing Playwright suite must remain green.

## Test Scenarios

### P1: Register and create a project through the `localhost` origin

**Preconditions:**

- PostgreSQL and the local Laravel API are available.
- Ports 8000 and 5173 are free, or Playwright starts fresh servers after the Orchestrator stops stale listeners.
- The launching environment does not export `SESSION_DOMAIN`.
- The project is `desktop-localhost`, with `baseURL: 'http://localhost:5173'`.

**Steps:**

1. Start the cleanliness collectors.
2. Navigate through the shared `registerUser` helper with a unique email.
3. Assert the current page origin is exactly `http://localhost:5173`.
4. Assert the authenticated shell is present.
5. Navigate to `/projects/create`, fill the unique project name, and submit.
6. Capture the matching `POST /api/v1/projects` response.
7. Assert the response status is exactly 201.
8. Assert the response body contains `data.id` and the expected `data.name`.
9. Assert the project is visible on the projects page.
10. Assert `page.getByText('Your session has expired', { exact: true })` has count zero.
11. Delete the project and assert the matching DELETE response is 204 and the project is no longer visible.
12. Run `expectClean`.

**Expected after fix:** all assertions pass; no console error, page error, or unexpected failed response is observed.

**Expected before fix:** step 7 receives 401 instead of 201, the project is not created, and the page shows “Your session has expired.” This is RED #3.

### P2: The same flow remains successful through `127.0.0.1`

**Coverage:** the existing `apps/web/e2e/projects.spec.ts` “user can create a project after login” flow runs in `mobile`, `tablet`, and `desktop`, whose base URL remains `http://127.0.0.1:5173`.

**Steps:**

1. Run the existing project spec or the full Playwright suite.
2. Locate the test “user can create a project after login” under each existing project.
3. Confirm each execution receives 201 and sees the created project.

**Expected:** all three existing-project executions remain green. No dedicated second localhost-style spec is added; that would duplicate coverage.

### P3: Successful login issues a host-only session cookie

**File:** `apps/api/tests/Feature/Auth/HostOnlySessionCookieTest.php`.

**Steps:**

1. Create a user through `User::factory()` with a known synthetic email/password.
2. Call `POST /api/v1/auth/login` with valid credentials.
3. Assert the response is HTTP 200.
4. Read the raw response headers with `$response->headers->all('set-cookie')`.
5. Select the header beginning with `config('session.cookie').'='` (the real local name is `aiclip-session`).
6. Assert the selected header exists.
7. Assert the header does not match a `Domain` attribute.
8. Assert `config('session.domain')` is null.

**Exact assertion shape:**

```php
$response->assertOk();

$sessionCookieName = config('session.cookie');
$sessionCookieHeader = collect($response->headers->all('set-cookie'))
    ->first(fn (string $header): bool => str_starts_with($header, $sessionCookieName.'='));

expect($sessionCookieHeader)->not->toBeNull();
expect($sessionCookieHeader)->not->toMatch('/(?:^|;\s*)domain\s*=/i');
expect(config('session.domain'))->toBeNull();
```

**Expected:** green before and after the fix. It is a regression guard, not RED, because `apps/api/phpunit.xml` does not define `SESSION_DOMAIN` and the test session domain is already null.

### P4: Vite proxy has no cookie-domain rewrite

**File:** `apps/web/src/__tests__/LocalSessionCookieConfig.test.ts`.

**File-reading approach:**

```ts
import { readFileSync } from 'node:fs'

const viteConfig = readFileSync(
  new URL('../../vite.config.ts', import.meta.url),
  'utf8',
)
```

Using `import.meta.url` makes the path independent of the shell's current directory. The test lives at `apps/web/src/__tests__/`, so `../../vite.config.ts` resolves to `apps/web/vite.config.ts`.

**Assertion:**

```ts
expect(viteConfig).not.toContain('cookieDomainRewrite')
```

**Expected before fix:** RED because the property appears on both proxy entries.

**Expected after fix:** GREEN.

**Supporting static checks:** both `/api` and `/sanctum` use the resolved `VITE_API_PROXY_TARGET`, fall back to `http://127.0.0.1:8000`, retain `changeOrigin: true`, and contain no alternate cookie-domain rewrite spelling.

### P5: Playwright does not impose a fixed session domain

**Same Vitest file.**

**File-reading approach:**

```ts
const playwrightConfig = readFileSync(
  new URL('../../playwright.config.ts', import.meta.url),
  'utf8',
)
```

**Assertion:**

```ts
expect(playwrightConfig).not.toMatch(/\bSESSION_DOMAIN\s*:/)
```

**Expected before fix:** RED because the API web-server env contains `SESSION_DOMAIN: '127.0.0.1'`.

**Expected after fix:** GREEN.

**Supporting static checks:** `SESSION_DRIVER: 'cookie'` and the other existing API web-server values remain; the Vite web-server env includes `VITE_API_PROXY_TARGET: API_HOST`.

### P6: Full suites and static checks remain green

Run the complete matrix in the Verification section.

**Expected:**

- no failures or unexpected skips;
- all existing tests remain green;
- the new tests are executed, not skipped;
- TypeScript, lint, formatting, and governance checks succeed;
- the final diff is scope-compliant.

## RED / GREEN Mapping

| Carrier | Pre-fix result | Why it is valid (or not) | Post-fix result |
|---|---|---|---|
| RED #1 — Vitest: Vite has no `cookieDomainRewrite` | FAIL: source contains the forbidden property | Assertion fails because required behavior/config invariant is missing | PASS |
| RED #2 — Vitest: Playwright has no `SESSION_DOMAIN` | FAIL: source contains `SESSION_DOMAIN:` | Assertion fails because required behavior/config invariant is missing | PASS |
| RED #3 — Playwright localhost project creation | FAIL: expected 201, actual 401; UI shows session expiration | Behavioral failure under a healthy local stack and valid fixture; not a startup/dependency failure | PASS: 201 and no session-expired state |
| Pest host-only login cookie | PASS before fix | **Regression guard, explicitly not RED**; test env already has null domain | PASS |
| P1 localhost flow | FAIL under old pinned runtime | Covered by RED #3 | PASS |
| P2 `127.0.0.1` flow | PASS before fix | Existing coverage | PASS |
| P3 no `Domain` attribute | PASS before fix | Regression guard | PASS |
| P4/P5 config invariants | FAIL before fix | Covered by RED #1/#2 | PASS |
| P6 full matrix | Existing baseline green | Regression check | PASS with zero failures |

## Detailed RED Reproduction

### RED #1 and #2 — configuration invariants

1. Add the two Vitest cases without changing either config.
2. Run:

   ```bash
   cd apps/web
   npx vitest run src/__tests__/LocalSessionCookieConfig.test.ts
   ```

3. Record both assertion failures, including the offending source text in the failure diff.
4. Confirm exit status is non-zero and the test runner itself initialized successfully.

### RED #3 — behavioral localhost flow

1. Add `session-host.spec.ts` and the `desktop-localhost` project/matcher arrangement while retaining the pre-fix `SESSION_DOMAIN` and `cookieDomainRewrite`.
2. Orchestrator environment gate:
   - stop any process listening on 8000 and 5173 so stale servers cannot be reused;
   - ensure the launching shell does not export `SESSION_DOMAIN`;
   - keep PostgreSQL available.
3. Run:

   ```bash
   cd apps/web
   npx playwright test session-host.spec.ts --project=desktop-localhost
   ```

4. Confirm:
   - the test reaches registration and project submission;
   - the actual project response is 401;
   - the expected response is 201;
   - the session-expired text is present;
   - no environment/startup error occurred.
5. After the fix, repeat the port cleanup and run the identical command. It must pass.

### Regression guard — API cookie header

1. Add the Pest case.
2. Run it against the pre-fix repository.
3. Record it as PASS/green-from-the-start.
4. Do not count it as RED and do not alter the test environment to manufacture a failure.

## Acceptance Criteria Coverage

| Acceptance criterion | Coverage |
|---|---|
| Local `SESSION_DOMAIN=null` is explicit and explained | Static review of `apps/api/.env.example` + P6 |
| No Vite `cookieDomainRewrite` | RED #1, P4, P6 |
| Configurable Vite target with current default and `changeOrigin` | Static/config review + full Playwright traffic through proxy |
| No Playwright `SESSION_DOMAIN`; other env retained | RED #2, P5, P6 |
| One localhost project; existing projects ignore new spec | `playwright test --list` + project counts |
| Localhost register/create succeeds with no expiration state | P1, RED #3, GREEN run |
| `127.0.0.1` flow remains successful | P2 |
| Login session cookie has no `Domain`; config domain null | P3 |
| API regression guard exists | P3 |
| Configuration invariant tests exist | P4, P5 |
| README documents equivalent origins/host scoping | Delegated docs diff review |
| Full suites/static/governance green | P6 |
| Scope, English-only, no secrets | Diff review, governance, security review |

## Playwright Project Arrangement Verification

After adding the dedicated project, run:

```bash
cd apps/web
npx playwright test --list
```

Verify:

- every pre-existing spec appears under `mobile`, `tablet`, and `desktop`;
- `session-host.spec.ts` appears only under `desktop-localhost`;
- the pre-existing suite remains 42 tests × 3 projects = 126 executions;
- the new spec contributes one execution;
- the full expected Playwright total is 127, not 129.

## Full-Suite Baseline and Expected Counts

The supplied pre-change baseline is:

- Pest: 2040 tests total / 2020 passed / 20 skipped / 0 failed, with `APP_DEBUG=false`;
- Vitest: 495/495;
- existing Playwright: 126/126 (42 × 3);
- governance: 233/233.

With exactly one new Pest case, two new Vitest cases, and one new Playwright case, the expected post-change totals are:

- Pest: 2041 total / 2021 passed / 20 skipped / 0 failed;
- Vitest: 497/497;
- Playwright: 127 passed (126 existing + 1 localhost);
- governance: 233/233.

The authoritative requirement is zero failures and no regression of pre-existing tests. If an actual count differs, reconcile it with the diff and executed test list; do not weaken or skip a test to match a number.

## Application E2E / Visual / Accessibility Applicability

- **Running-application interaction:** mandatory. Authentication behavior is affected, so the Tester must execute and inspect the localhost flow rather than approve only from static tests.
- **Console:** mandatory. No unexpected console error; only the established initial `/auth/me` 401 is exempt.
- **Network/API:** mandatory. No unexpected 4xx/5xx; the project-creation response must be 201 and deletion 204.
- **Uncaught exceptions/failed resources/redirects:** inspect and require none beyond known behavior.
- **Visual review:** N/A with reason — no rendered UI, CSS, layout, typography, or responsive design changes. The new flow still uses the existing interface at 1440x900.
- **Responsive review:** the existing three viewport projects remain mandatory and green; the origin-specific regression is viewport-independent and runs once at desktop size.
- **Accessibility fundamentals:** no new interactive element or semantics; existing accessibility suites remain green. The Tester still verifies the flow remains keyboard-usable and focus behavior is unchanged.

## Dependencies

- GitHub issue #167 and the checked-out issue branch.
- Existing local PostgreSQL/API/Vite/Chromium stack.
- Phase 0 QA-helper environment change: no `SESSION_DOMAIN`; helper remains untracked/gitignored.
- **Orchestrator operation before RED #3 and GREEN:** stop listeners on ports 8000/5173 so Playwright starts the current configuration; this is required because `reuseExistingServer: true` is enabled.
- **Orchestrator operation before GREEN:** ensure the ambient shell does not export `SESSION_DOMAIN`.
- **Orchestrator delegation:** README must be handled by a docs subagent because Builder cannot edit it.
- Independent Tester execution and `evidence.md` ownership.

## Phase Plan

### RED

1. Create the two Vitest invariant cases and record their independent assertion failures.
2. Create the API host-only-cookie case and record it as a green-from-the-start regression guard.
3. Create the localhost E2E spec and dedicated project while retaining the old pins; free stale servers and record the behavioral 401/session-expired RED.

### GREEN

1. Update the API env example, Vite config, and Playwright config exactly as specified.
2. Free stale servers and rerun the identical targeted commands; all pass.
3. Run the full suite matrix and delegated README review.

### REFACTOR

1. Review matcher exactness, one target/default source, one cookie-scope authority, helper locality, and comment clarity.
2. Rerun targeted checks, formatting, and every full-suite/static command.
3. Review the final diff against the authorized file list and reject any unrelated/secret/helper change.

Suggested Conventional Commits (Orchestrator-only):

- `test(auth): guard host-scoped local session configuration` — Refs #167
- `fix(auth): keep local session cookie host-scoped` — Refs #167
- `docs(readme): document host-scoped local sessions` — Refs #167

## Verification Commands

### Targeted RED/GREEN

```bash
cd apps/web
npx vitest run src/__tests__/LocalSessionCookieConfig.test.ts
npx playwright test session-host.spec.ts --project=desktop-localhost
npx playwright test --list

cd ../api
php artisan test --compact tests/Feature/Auth/HostOnlySessionCookieTest.php
```

### Backend

```bash
cd apps/api
APP_DEBUG=false php artisan test --compact
vendor/bin/pint --dirty --format agent
php artisan test --compact tests/Feature/Auth/HostOnlySessionCookieTest.php
```

### Frontend

```bash
cd apps/web
npm test
npx tsc --noEmit
npm run lint
npm run test:e2e
```

### Governance

```bash
python3 -m unittest discover -s tests/governance -p 'test_*.py'
```

### Final scope checks

```bash
git status --short
git diff -- apps/api/.env.example apps/web/vite.config.ts apps/web/playwright.config.ts apps/web/e2e/session-host.spec.ts apps/api/tests/Feature/Auth/HostOnlySessionCookieTest.php apps/web/src/__tests__/LocalSessionCookieConfig.test.ts README.md specs/167-auth-host-scoped-session-cookie
```

Expected: only the authorized issue files are changed; no real `.env`, `apps/web/node_modules/.aiclip-qa/restore-env.sh`, governance file, merge-gate script, or unrelated application file appears in the diff.
