# Specification — Issue #167: Host-Scoped Local Session Cookie

## Title

fix(auth): keep the local session cookie host-scoped so login works on any local hostname

## Description

Local development authenticates through Laravel Sanctum's stateful SPA session-cookie flow. The local API currently emits the `aiclip-session` cookie with `Domain=127.0.0.1`, so a browser that opens the Vite application at `http://localhost:5173` rejects the cookie. The frontend can display an authenticated shell after registration, but the browser has no usable session; the next authenticated request therefore returns `401 Unauthenticated`, which the project UI surfaces as **“Your session has expired”**. Creating a project is the first action that exposes the failure.

This issue removes the fixed local session domain, removes the Vite proxy's second cookie-domain pin, makes the proxy target configurable, adds a dedicated `localhost` Playwright project and human-flow regression spec, adds API and configuration-invariant regression tests, and documents the host-scoped local-cookie rule. The change does not alter the authentication API contract or authorization behavior.

## Problem

### P-1: The session cookie is pinned to `127.0.0.1`

The reproduced response on 2026-12-14 was:

```text
Set-Cookie: aiclip-session=…; path=/; domain=127.0.0.1; httponly; samesite=lax
```

A browser at `http://localhost:5173` rejects that cookie because `127.0.0.1` is not a parent domain of `localhost`. The verified flow was:

| Browser origin | Register | Cookie stored | `POST /api/v1/projects` |
|---|---:|---:|---:|
| `http://127.0.0.1:5173` | 201 | yes | 201 Created |
| `http://localhost:5173` | 201 | no | 401 Unauthenticated |

The frontend maps the 401 to `session-expired` and displays “Your session has expired” in `apps/web/src/features/auth/hooks/index.tsx:37`. This is a false session-expiration state: registration succeeded, but the browser discarded the session cookie before the next request.

### P-2: Two repository/runtime sources pin the cookie domain

Both contributing sources must be removed:

1. **API/runtime source.** The local Laravel process runs with `SESSION_DOMAIN=127.0.0.1`. The value was mirrored by the untracked, gitignored QA helper `apps/web/node_modules/.aiclip-qa/restore-env.sh` and was also imposed by `apps/web/playwright.config.ts`. Laravel then serializes the configured domain into the `Set-Cookie` response.
2. **Proxy source.** `apps/web/vite.config.ts` hardcodes `cookieDomainRewrite: '127.0.0.1'` on both `/api` and `/sanctum`, creating a second place where the domain can be pinned.

The Vite implementation was verified in the installed Vite source: `rewriteCookieProperty` only replaces an existing `domain=` attribute and never injects one. Consequently, a host-only API cookie (no `Domain` attribute) passes through the proxy untouched and binds to the hostname used by the browser. The current Vite rewrite is not the original source of the observed `Domain` attribute, but it is a redundant and unsafe second pin: it must not be allowed to rewrite a correctly host-scoped response if a future API/deployment configuration emits a domain.

### P-3: The automated suite only exercises the matching hostname

`apps/web/playwright.config.ts` uses `http://127.0.0.1:5173` as its base URL. That is the only tested hostname matching the pinned cookie domain, so the existing 42-test suite (126 executions across three viewports) cannot see the browser-level rejection at `localhost`. The missing path is the normal human-browser path.

### P-4: The local default is not self-explanatory or guarded

`apps/api/.env.example` already contains `SESSION_DOMAIN=null`, but it has no warning explaining why a fixed value is unsafe locally. No test prevents `cookieDomainRewrite` or a Playwright `SESSION_DOMAIN` entry from being reintroduced. A successful-login API response also has no explicit regression assertion that its session `Set-Cookie` header omits `Domain`.

## Goal

1. Keep the local Laravel session cookie host-scoped by leaving `SESSION_DOMAIN` null/unset, and explain that rule in `apps/api/.env.example`.
2. Remove `cookieDomainRewrite` from both Vite proxy entries.
3. Make the Vite proxy target configurable through `VITE_API_PROXY_TARGET`, defaulting to the current `http://127.0.0.1:8000`, while retaining `changeOrigin: true`.
4. Stop the Playwright-managed/shared API from imposing `SESSION_DOMAIN=127.0.0.1`, while preserving `SESSION_DRIVER=cookie` and every other existing web-server setting.
5. Add exactly one dedicated `http://localhost:5173` Playwright project for a new end-to-end register → create-project spec; the existing three viewport projects must not run that spec.
6. Prove the browser flow succeeds on both `localhost` and `127.0.0.1` with no session-expired state or unexpected API failure.
7. Add a Pest regression guard for a host-only login cookie and a Vitest configuration-invariant suite that provides assertion-based RED for the two configuration defects.
8. Document the equivalent local origins and the host-scoped-cookie rule in `README.md` through an Orchestrator-delegated docs subagent.
9. Keep all existing Pest, Vitest, and Playwright coverage green, with no authentication API, authorization, schema, or production-deployment changes.

## Design Decisions

### D-1: Local session cookie is host-only; `SESSION_DOMAIN=null` remains explicit

`apps/api/config/session.php` already resolves the domain as `env('SESSION_DOMAIN')`. With no value, Laravel omits the `Domain` attribute and the browser binds the cookie to the exact host that issued it. `apps/api/.env.example` will retain `SESSION_DOMAIN=null` and add an English warning, for example:

```dotenv
# Keep the local session cookie host-scoped so it works for both localhost and 127.0.0.1.
# A fixed domain makes browsers reject the cookie when another local hostname is used.
SESSION_DOMAIN=null
```

The real `apps/api/.env` is not read, modified, or committed. Production/deployment configuration remains environment-driven and is outside this issue.

### D-2: Vite must not rewrite cookie domains

`cookieDomainRewrite` will be removed from both `/api` and `/sanctum`. The proxy will pass the API's `Set-Cookie` header through without changing its domain.

This is justified even though Vite does not inject a missing `Domain`: the rewrite is a second authority over cookie scope and could reintroduce a hostname mismatch if the API ever emits a domain. A host-only response is the required contract; the proxy must not override it.

### D-3: Resolve the proxy target with Vite `loadEnv`

`apps/web/vite.config.ts` will change from an object-form `defineConfig` to the callback form so the Vite mode is available:

```ts
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const DEFAULT_API_PROXY_TARGET = 'http://127.0.0.1:8000'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiProxyTarget = env.VITE_API_PROXY_TARGET?.trim() || DEFAULT_API_PROXY_TARGET

  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
        '/sanctum': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
```

`loadEnv(mode, process.cwd(), 'VITE_')` is the idiomatic Vite resolution: it reads the applicable `apps/web/.env*` files and matching `VITE_` process variables. The result is deterministic:

- a non-empty `VITE_API_PROXY_TARGET` is used for both proxy entries;
- an absent or blank value falls back to the literal `http://127.0.0.1:8000`;
- `changeOrigin` remains `true`;
- no cookie-domain rewrite is present.

### D-4: Playwright must not impose a session domain and must pass its proxy target explicitly

In `apps/web/playwright.config.ts`, the API web-server environment will remove only:

```ts
SESSION_DOMAIN: '127.0.0.1',
```

`APP_ENV=testing`, `QUEUE_CONNECTION=sync`, `MEDIA_DISK=local`, `SESSION_DRIVER=cookie`, and `SESSION_LOTTERY=0` remain unchanged. The Vite web-server environment will retain `VITE_API_BASE_URL: ''` and add `VITE_API_PROXY_TARGET: API_HOST`, making the target explicit without changing the current API origin.

The process launching Playwright must not export `SESSION_DOMAIN`; otherwise an ambient shell variable could reintroduce the same defect despite removal of the repository key.

### D-5: One dedicated localhost project; no 3× suite growth

The Playwright configuration will use one shared filename matcher:

```ts
const SESSION_HOST_SPEC = /session-host\.spec\.ts$/
```

The existing `mobile`, `tablet`, and `desktop` projects will each set `testIgnore: SESSION_HOST_SPEC`. A new project will be:

```ts
{
  name: 'desktop-localhost',
  testMatch: SESSION_HOST_SPEC,
  use: {
    browserName: 'chromium',
    viewport: { width: 1440, height: 900 },
    baseURL: 'http://localhost:5173',
  },
}
```

Result: the new spec executes exactly once, while the existing 42-test suite continues to execute three times (126 existing executions). The full Playwright result grows by one, not three.

### D-6: The new E2E spec exercises the real browser flow

`apps/web/e2e/session-host.spec.ts` will be self-contained and deterministic:

- use a unique email and unique project name;
- import the shared `registerUser` helper from `./helpers/auth`;
- use the shared `trackCleanliness`/`expectClean` helpers from `./track-cleanliness`;
- keep spec-local `uniqueEmail`, `createProjectViaUi`, and `cleanupProject` helpers based on the established E2E patterns. These three helpers currently exist as local implementations in other specs rather than shared exports; duplicating the small, proven pattern in this isolated regression spec avoids an unrelated refactor of existing specs;
- assert the browser origin is `http://localhost:5173`;
- register a user and wait for the authenticated shell;
- create a project through the real UI and wait for the `POST /api/v1/projects` response;
- assert that response is exactly `201 Created`, the response contains the created project, the project is visible, and no “Your session has expired” text is present;
- delete the created project and assert the delete response is `204 No Content` and the project disappears;
- call `expectClean`, so the pre-fix `401` project response and unexpected console/page errors fail the test.

### D-7: The API test is a regression guard, not RED evidence

A new Pest feature test will create a user, call `POST /api/v1/auth/login`, assert HTTP 200, find the session cookie in the raw `Set-Cookie` response headers, assert that its header has no `domain=` attribute, and assert `config('session.domain')` is null.

The PHP test environment already forces `SESSION_DRIVER=array` and defines no `SESSION_DOMAIN`, so this test is expected to be green before the fix. It is explicitly labeled a **regression guard** and must not be presented as RED. Its purpose is to detect a future reintroduction of a pinned domain.

### D-8: The Vitest configuration invariants are the valid RED carriers

`apps/web/src/__tests__/LocalSessionCookieConfig.test.ts` will read the two configuration files directly from disk using `node:fs` and `import.meta.url`, then contain two independent assertions:

1. `vite.config.ts` does not contain `cookieDomainRewrite` — currently RED.
2. `playwright.config.ts` has no `SESSION_DOMAIN:` environment entry — currently RED.

Two separate Vitest cases ensure both failures are observable. The test does not import and execute the configs; source-level invariants are intentional because the defect is the presence of forbidden configuration keys.

### D-9: README work is delegated

`README.md` is outside the Builder's edit allowlist. The Orchestrator must delegate it to a separate docs subagent, as done for issue #165. The delegated documentation must state that:

- `http://localhost:5173` and `http://127.0.0.1:5173` are equivalent local origins;
- the local session cookie is intentionally host-scoped;
- local `SESSION_DOMAIN` must remain unset/null and must never be pinned to `127.0.0.1` or `localhost`;
- a fixed local session domain causes the browser to reject the cookie, producing an immediate 401 after login and the “session has expired” dead end;
- `VITE_API_PROXY_TARGET` can select an alternate API origin and defaults to `http://127.0.0.1:8000`.

## Acceptance Criteria

- [ ] `apps/api/.env.example` explicitly retains `SESSION_DOMAIN=null` with an English explanation that a fixed local domain breaks browsers using another local hostname.
- [ ] `apps/web/vite.config.ts` contains no `cookieDomainRewrite` on `/api` or `/sanctum`.
- [ ] Both Vite proxy entries use a `VITE_API_PROXY_TARGET` value resolved through `loadEnv`, default to `http://127.0.0.1:8000`, and retain `changeOrigin: true`.
- [ ] `apps/web/playwright.config.ts` contains no `SESSION_DOMAIN` entry, retains `SESSION_DRIVER: 'cookie'` and the other existing API web-server settings, and passes `VITE_API_PROXY_TARGET: API_HOST` to Vite.
- [ ] The existing `mobile`, `tablet`, and `desktop` projects ignore `session-host.spec.ts`; the new `desktop-localhost` project matches only that spec and uses `http://localhost:5173`.
- [ ] Registering through `http://localhost:5173` and creating a project returns HTTP 201, the project is visible, and no session-expired state appears (P1).
- [ ] The equivalent flow through `http://127.0.0.1:5173` remains successful with HTTP 201 (P2).
- [ ] A successful `/api/v1/auth/login` response contains the session cookie's `Set-Cookie` header without a `Domain` attribute, and `config('session.domain')` is null (P3).
- [ ] The Vite proxy configuration contains no `cookieDomainRewrite` entry (P4).
- [ ] The Playwright web-server environment sets no fixed `SESSION_DOMAIN` (P5).
- [ ] The API regression guard, two Vitest configuration invariants, and the localhost E2E spec exist and pass.
- [ ] The delegated `README.md` update documents equivalent local URLs, host-scoped cookie behavior, and the immediate-401 consequence of a fixed local session domain.
- [ ] Full Pest, Vitest, and Playwright suites remain green with zero failures; TypeScript, lint, formatting, and governance checks pass (P6).
- [ ] No production authentication contract, authorization rule, schema, migration, or deployed-cookie policy changes are included.
- [ ] Repository content remains English-only, no secret is added, and the diff is limited to issue #167.

## Files to Modify/Create

### Created by Planner

- `specs/167-auth-host-scoped-session-cookie/spec.md` — this specification.
- `specs/167-auth-host-scoped-session-cookie/plan.md` — RED/GREEN/REFACTOR implementation and delegation plan.
- `specs/167-auth-host-scoped-session-cookie/test-plan.md` — executable test scenarios and honest TDD mapping.

### Modified/created by Builder

- `apps/api/.env.example` — retain `SESSION_DOMAIN=null` and add the English host-scoping warning.
- `apps/web/vite.config.ts` — use callback-form `defineConfig` plus `loadEnv`; remove both cookie-domain rewrites; use the configurable target.
- `apps/web/playwright.config.ts` — remove `SESSION_DOMAIN`; pass `VITE_API_PROXY_TARGET`; add the dedicated localhost project and exact ignore/match arrangement.
- `apps/web/e2e/session-host.spec.ts` — new localhost-origin register → create-project regression flow.
- `apps/api/tests/Feature/Auth/HostOnlySessionCookieTest.php` — new successful-login host-only cookie regression guard.
- `apps/web/src/__tests__/LocalSessionCookieConfig.test.ts` — new two-case configuration-invariant suite.

### Modified by an Orchestrator-delegated docs subagent

- `README.md` — document equivalent local origins, host-scoped local sessions, the fixed-domain failure mode, and the proxy-target override.

### Created later by Tester (not Planner)

- `specs/167-auth-host-scoped-session-cookie/evidence.md` — independent RED/GREEN/REFACTOR and verification evidence; not created by Planner.

### Environment-only, never committed

- `apps/web/node_modules/.aiclip-qa/restore-env.sh` — already changed in Phase 0 so it no longer sets `SESSION_DOMAIN` and terminates the API by listening port. It is untracked/gitignored and is not part of the repository diff.

## Out of Scope

- Giving Playwright its own API process origin, API port, or web port; it continues to share the current local API/web ports.
- Running the local API under `APP_ENV=local` with the database session and queue drivers.
- Renaming or reworking the stale `encryptCookies` exception entry `laravel_session`; the real cookie is `aiclip-session`, but that cleanup is a separate follow-up.
- Cleaning up the local development database, including E2E users/projects or a missing QA seed user.
- Any authentication API contract change, including request/response payloads, status codes, login/register/logout behavior, CSRF behavior, or token issuance.
- Any authorization, ownership, project, or user-data behavior change.
- Adding bearer-token localStorage/sessionStorage authentication or changing the SPA session architecture.
- Changing `SANCTUM_STATEFUL_DOMAINS`, `CORS_ALLOWED_ORIGINS`, `APP_NAME`, or the session cookie name.
- Changing production/deployment cookie-domain, HTTPS-only-cookie, `Secure`, or `SameSite` policy.
- Adding arbitrary new local hostnames to Sanctum/CORS configuration; this issue proves the already configured `localhost` and `127.0.0.1` origins.
- Refactoring unrelated existing E2E helper duplication or other Playwright specs.
- Modifying real `.env` files, governance tests, merge-gate tooling, agent configuration, CI workflows, or `docs/project-state.md` before issue closure.

## Security Considerations

- A host-only cookie has a narrower scope than a domain cookie: it is sent only to the exact host that issued it. Removing `Domain` narrows rather than widens cookie exposure.
- `HttpOnly` and `SameSite=Lax` remain unchanged. The issue does not weaken encryption, CSRF protection, password handling, session identifiers, or Sanctum stateful-domain validation.
- Removing the Vite rewrite prevents the development proxy from overriding cookie scope. The proxy target variable contains an origin only; it is not a credential and no token or secret is written to the repository.
- No real `.env` content is inspected, printed, or committed. The example file contains only the null local session-domain value and explanatory comments.
- Production deployments remain responsible for an explicit domain where required; removing the local pin does not silently broaden a production cookie.
- The regression test inspects only the session cookie's public `Set-Cookie` attributes and does not expose cookie values in logs or evidence.

## UX Considerations

- A developer can use either `http://localhost:5173` or `http://127.0.0.1:5173` and remain signed in. The successful registration no longer leads to a misleading “Your session has expired” state on the first project action.
- The failure is now covered through the browser path that developers actually use, rather than only through a hostname that happened to match the pinned cookie.
- There is no visual redesign, copy change, loading-state change, or new user-facing control. Existing error behavior remains available for genuine expired/invalid sessions.
- The new dedicated E2E project runs at `1440x900`; the unchanged responsive suite still covers `390x844`, `768x1024`, and `1440x900` on `127.0.0.1`.
- README guidance prevents future setup steps from reintroducing the same dead end.

## Test Scenarios

- **P1 — localhost human flow:** through `http://localhost:5173`, register a unique user, create a unique project through the UI, observe `POST /api/v1/projects` → 201, see the project, and see no session-expired state.
- **P2 — IPv4-loopback human flow:** through `http://127.0.0.1:5173`, register and create a project; observe 201 and no regression of the previously working origin.
- **P3 — host-only login cookie:** a successful `/api/v1/auth/login` response contains `aiclip-session=…` without a `Domain` attribute, and `config('session.domain')` is null.
- **P4 — Vite invariant:** `vite.config.ts` contains no `cookieDomainRewrite`; both proxy targets resolve from `VITE_API_PROXY_TARGET` with the current default and retain `changeOrigin: true`.
- **P5 — Playwright invariant:** the Playwright API web-server environment contains no `SESSION_DOMAIN` entry.
- **P6 — full regression:** all Pest, Vitest, and Playwright suites remain green, along with TypeScript, lint, formatting, and governance checks.

TDD carriers are detailed in `test-plan.md`: two valid Vitest REDs, one reproducible behavioral Playwright RED, one explicitly green-from-the-start Pest regression guard, and the GREEN/REFACTOR reruns.

## Dependencies

- GitHub issue #167 is open and is the single active implementation issue.
- Branch `@carlosegoulart/167/fix/auth-host-scoped-session-cookie` is checked out.
- Repository context: `docs/project-state.md`, issue #167, the current API/session configuration, Vite/Playwright configs, existing auth/project E2E helpers and specs, and existing Pest/Vitest patterns.
- Local services: PostgreSQL on `127.0.0.1:5432`, Laravel API on `127.0.0.1:8000`, Vite on `127.0.0.1:5173`, and installed Playwright Chromium.
- Environment prerequisite: the untracked QA helper no longer exports `SESSION_DOMAIN`; the shell launching Playwright must also not export it.
- Human/Orchestrator-gated operation for RED #3 and GREEN: free ports 8000 and 5173 before the targeted Playwright run so `reuseExistingServer: true` cannot reuse a process with stale environment/configuration. This is environment control only, not a repository change.
- Orchestrator delegation required: a separate docs subagent must own the `README.md` edit because the Builder's allowlist denies `README.md`.
- Governance: root `AGENTS.md` requires TDD, English-only artifacts, Conventional Commits, independent Tester review, and no placeholder completion.
- The bundle directory is `specs/167-auth-host-scoped-session-cookie/`; no `evidence.md` is created by Planner.

## Phase Plan

### RED

1. Add the two-case Vitest configuration-invariant test and run it against the unchanged configs; both cases must fail for the forbidden keys.
2. Add the localhost E2E spec and its Playwright project while deliberately retaining the pre-fix `SESSION_DOMAIN` and `cookieDomainRewrite`; with fresh local servers, the targeted spec must fail because project creation returns 401 and the UI shows session expiration.
3. Add and run the Pest host-only-cookie test, recording it honestly as a green-from-the-start regression guard rather than RED.

### GREEN

1. Update `apps/api/.env.example`, `apps/web/vite.config.ts`, and `apps/web/playwright.config.ts` exactly as specified.
2. Restart/fresh-start the local servers and rerun the targeted Vitest, Pest, and Playwright checks; all pass.
3. Run the full suites and static checks; all remain green.
4. Have the Orchestrator's docs subagent update `README.md` and review the resulting diff.

### REFACTOR

1. Re-read the final config/spec files for one source of truth, minimal duplication, exact matcher behavior, and English-only comments.
2. Rerun all targeted checks, the full suites, formatting, TypeScript, lint, and governance.
3. Verify the diff contains only the authorized files and that no real `.env`, helper script, secret, or unrelated change is staged.

Suggested Conventional Commits (Orchestrator-only lifecycle operations):

- `test(auth): guard host-scoped local session configuration` — Refs #167
- `fix(auth): keep local session cookie host-scoped` — Refs #167
- `docs(readme): document host-scoped local sessions` — Refs #167

Verification commands are enumerated in `plan.md` and `test-plan.md`.
