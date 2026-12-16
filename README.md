# AiClip — AI Content Studio

AiClip is an AI-assisted creator platform that transforms long-form video into short-form clips, generates images from text prompts, and publishes approved content to social platforms. The platform reduces the time and effort required for content repurposing by automating clip discovery, visual asset generation, and multi-platform publishing.

## Development Status

| Milestone | Status |
|-----------|--------|
| M0 — Engineering Governance | Completed |
| M1 — Application Foundation | Completed |
| M2 — Media Storage | Completed |
| M3 — Asynchronous Media Processing | Completed |
| M4 — Video Understanding | Completed |
| M5 — AI Clip Recommendation | Completed (Issue #64, PR #66) |
| M6 — Vertical Clip Rendering | M6.1 Complete (Issue #69, PR #73); M6.2 Slices 3A–3E Complete (Issues #81, #81B, #87, #89, #101) |
| M7 — Clip Review Experience | Slice 1 Complete (Issue #106, PR #107); Slice 2 Complete (Issue #110, PR #111) |
| M8 — AI Image Studio | Slice 1 Complete (Issue #113, PR #114); Slice 2 Complete (Issue #115, PR #116) |
| M9 — Social Connection Framework | Completed (Issue #118, PR #130) |
| M14 — Production Hardening | CI Green / Mergeable (Issue #123, PR #141) — not yet merged or closed |

M1 delivered: Laravel/React/PostgreSQL foundation, health vertical slice, foundation stabilization, Sanctum SPA authentication, and authenticated project management. M2 delivered: project-scoped video upload with S3-compatible storage (MinIO for development, AWS S3 in production).

M3 delivered queued processing, FFprobe probing, and FFmpeg audio extraction.
M4 delivered transcription, scene detection, and deterministic candidate metadata
(`scene_timing_baseline` v1.0.0); Issue #58 was merged in PR #59 and closed.
Timing-based scores and ranks are not AI recommendations or semantic relevance.
Issue #60 is closed as completed following the merge of PR #61; M4's
corrective concurrency/validation closeout is complete, not an M5 implementation.

M5's first slice (Issue #64) added model-backed semantic clip ranking
(`rank_clips` v1.0.0) plus an EXDEV temp-file fix and pinned MinIO images. It
shipped in the mainline via the merge of PR #66, and Issue #64 is closed as
completed. PR #65 was superseded without merge, closed unmerged, and remains as
history; both Issue #64 branches are preserved. No recommendation UI or public
recommendation API exists yet.

## Architecture

```text
React 19 (apps/web)          Laravel 13 API (apps/api)
├── TypeScript                ├── PHP 8.3
├── Vite 8                   ├── PostgreSQL 16
├── Vitest 5                 ├── Pest
├── React Testing Library    ├── Laravel Sanctum SPA
└── Playwright E2E           └── Laravel Queues

Python Media Worker (services/worker; CLI subprocess)
├── FFmpeg / FFprobe
├── Transcription
├── Scene detection
├── Deterministic clip candidate analysis
├── Semantic clip ranking
└── Vertical clip rendering (ffmpeg_vertical_baseline v1.0.0)
```

Laravel is the authoritative application backend. Heavy ML/media processing runs outside PHP HTTP request processes. The React frontend communicates with the API via REST through a Vite dev proxy (local) or same-origin routing (production).

Current execution: Laravel `ProcessMediaAsset` queue job → `ProcessMediaAction`
→ Python CLI subprocess → strict result validation → Laravel PostgreSQL
persistence. Python does not consume Laravel queue jobs or write application
rows directly. A standalone queue-consuming Python worker is a future target,
not the current topology. M6.1 baseline vertical clip rendering is implemented
via dedicated `RenderMediaClip` queue job invoking `ffmpeg_vertical_baseline`
v1.0.0 profile `vertical_v1`, producing persisted `DerivedAsset` records with
`type=clip_rendered`.

M6.2 Slices 3A–3E add caption flow integration and end-to-end testing: `RenderMediaClip` job fetches completed transcripts, projects segments to clip-local coordinates via `CaptionProjection`, generates SRT via `SrtGenerator`, stores caption files via `StorageKeyBuilder::captionFile()`, and includes `caption_file` in the worker contract (`media_processing_v1.json`) when projection yields content. Caption files are optional and omitted when no transcript exists, transcript status is not completed, or projection yields no in-range segments. Slice 3E adds end-to-end integration testing of the complete caption flow pipeline with real infrastructure (MinIO, FFmpeg, Python worker, FFprobe), validating 7 E2E scenarios including happy path, missing transcript, pending transcript, empty projection, malformed segments, idempotency, and transcript change detection.

M8 Slice 1 delivers the AI Image Studio foundation (Issue #113, PR #114): an
`ImageGenerationProvider` abstraction with a deterministic fake provider
(CI-safe, no model download), an `Image` model with a pending/generated/failed
lifecycle, a `GenerateImage` queue job following the existing worker topology
(heavy inference never inside HTTP request processes), the
`POST /api/v1/images/generate` / `GET /api/v1/images` /
`GET /api/v1/images/{image}` API with a strict resource whitelist, and the
React `ImageStudio` feature with the Image Studio tab in ProjectMediaSection.

M8 Slice 2 adds signed image download URLs and gallery previews (Issue #115,
PR #116): a dual-gate `GET /api/v1/images/{image}/download` endpoint outside
`auth:sanctum` mirroring the clip-review video pattern (invalid/expired/
tampered signatures 403 before any ownership check; unsigned requests fall
back to ownership 401/404; non-owners always 404; artifact guard; sanitized
500), a 12-field `ImageResource` whitelist including the signed `download_url`,
gallery image previews with real byte-chain verification and a fallback state
when a preview cannot load, and a Playwright cleanliness predicate refined to
exempt only first-party `127.0.0.1:8000` storage hosts while keeping external
`amazonaws`/`bucket`/`:9000` tokens fatal. A real model-backed provider,
image deletion, batch generation, and image editing remain future M8 slices.

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Backend | Laravel 13, PHP 8.3, PostgreSQL 16 |
| Frontend | React 19, TypeScript, Vite 8 |
| Testing | Pest (backend), Vitest (frontend), Playwright (E2E) |
| Infrastructure | Docker Compose, GitHub Actions |
| Agent System | OpenCode with Planner/Builder/Tester/Orchestrator |

## Repository Structure

```text
AGENTS.md                     Agent governance rules (normative)
README.md                     This file
apps/api/                     Laravel API (health route, Pest suite)
apps/web/                     React frontend (health page, Vitest + Playwright)
docker-compose.yml            Local PostgreSQL 16 service
docs/                         Product, architecture, roadmap, decisions, project state
specs/                        Per-issue spec.md, plan.md, test-plan.md, evidence.md
tests/governance/             Governance contract tests
.opencode/agents/             Agent role definitions (Planner, Builder, Tester, Orchestrator)
```

## Development Method

All development follows:

- **Spec-Driven Development** — every issue has a specification, plan, and test plan
- **Test-Driven Development** — RED → GREEN → REFACTOR cycle is mandatory
- **GitHub Flow** — feature branches, pull requests, CI validation, merge
- **Conventional Commits** — `<type>(<scope>): <subject>` format
- **Strict Issue Linearity** — one active implementation issue at a time
- **Independent Testing** — Tester reviews Builder work independently

## Agent System

Four specialized agents with isolated responsibilities:

```text
Orchestrator — lifecycle control, Git/GitHub operations
├── Planner — defines what to build (specs, plans)
├── Builder — implements the active issue (TDD)
└── Tester — independent quality gate (approve/reject)
```

Agent definitions live in `.opencode/agents/`. The root `AGENTS.md` is the normative authority; agent configs must not contradict it.

## Branch Naming

```text
@carlosegoulart/{issue}/{type}/{description}
```

Types: `feat`, `fix`, `chore`, `refactor`, `docs`, `test`.

## Conventional Commits

```text
<type>(<scope>): <subject>
```

Types: `feat`, `fix`, `chore`, `refactor`, `docs`, `test`, `perf`, `ci`.

## Testing Policy

| Layer | Tool | Command |
|-------|------|---------|
| Backend | Pest | `php artisan test --compact` |
| Frontend | Vitest | `npm test` |
| E2E | Playwright | `npm run test:e2e` |
| Lint | oxlint | `npm run lint` |
| Governance | Python unittest | `python -m unittest discover -s tests/governance` |

Playwright is mandatory for user-facing workflows. Required viewports: 390x844, 768x1024, 1440x900.

## Design Skills

Two external design skills are documented but not installed:

- `design-taste-frontend` — UI taste guidance (when UI work begins)
- `web-design-guidelines` — Vercel design review (when UI work begins)

Load skills only when relevant. Do not inject every skill into every context.

## Language Policy

All repository content is in English. Portuguese is forbidden inside repository artifacts.

## Local Development

Start PostgreSQL:

```sh
docker compose up -d --wait postgres
```

Backend (apps/api):

```sh
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --force
php artisan test --compact
php artisan serve --host=127.0.0.1 --port=8000
```

Frontend (apps/web):

```sh
npm ci
npm test
npm run lint
npm run build
npm run dev
```

Open http://127.0.0.1:5173 for the health page.

E2E (no prestarted apps needed):

```sh
cd apps/web
npx playwright install --with-deps chromium
npm run test:e2e
```

### Database persistence

PostgreSQL data is stored in `$HOME/.aiclip/pgdata`, a host directory that survives container removal and environment recreation. To override the location, set the `AICLIP_DATA_DIR` environment variable before running `docker compose up`.

Handle volumes carefully:

- `docker compose down` preserves the data.
- `docker compose down -v` and `docker volume prune` destroy it. Never use them locally.

`POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` in `docker-compose.yml` are applied only the first time the data directory is initialized. Changing them later has no effect on an existing database; change the credentials inside PostgreSQL instead.

The Docker `postgres` container is the single source of truth for port 5432. The native host PostgreSQL server must remain stopped (`sudo service postgresql stop`) — a running native server blocks the container from binding 5432 and silently serves an empty database.

### Local session cookie

`http://localhost:5173` and `http://127.0.0.1:5173` are equivalent local origins. Both work, and the app behaves identically on either one.

The local session cookie is host-scoped on purpose. Keep `SESSION_DOMAIN=null` in `apps/api/.env` and never pin a fixed session domain locally. A pinned domain makes the browser reject the cookie on a different local hostname, so the next authenticated request fails with HTTP 401 immediately after login and the UI reports "Your session has expired".

The dev proxy target can be changed without editing source through the `VITE_API_PROXY_TARGET` environment variable. Its default is `http://127.0.0.1:8000`.

## Documentation Index

| File | Purpose |
|------|---------|
| `AGENTS.md` | Normative agent governance rules |
| `docs/project-state.md` | Current architecture, capabilities, decisions |
| `docs/prd.md` | Product requirements document |
| `docs/architecture.md` | System architecture and design |
| `docs/roadmap.md` | Milestone plan |
| `docs/bootstrap.md` | Orchestrator startup guide |
| `docs/adr/` | Architecture decision records |

## Definition of Done

An issue is done when all applicable items are satisfied:

- Issue exists with specification
- Branch naming is valid
- TDD cycle demonstrated (RED, GREEN, REFACTOR)
- Unit tests pass
- Integration tests pass
- E2E tests pass (when applicable)
- Playwright validation passes (when applicable)
- Tester approved
- CI green
- PR merged
- Issue closed

## Future Work / Next Architectural Goals

The following capabilities are planned but **not implemented**. Each requires separate explicit authorization before work may begin:

- **M6 remaining slices** — multi-candidate batch rendering, render profiles beyond `vertical_v1` (Issue #69 follow-ups)
- **M7 remaining slices** — approval-driven downstream actions, editor integrations, publishing hooks (Issue #110 follow-ups)
- **M8 remaining slices** — real model-backed image generation provider, image deletion, batch generation, image editing (Issue #113/#115 follow-ups)
- **M10 — YouTube Publishing** — social publishing integration (Issue #119)
- **M11 — Instagram Publishing** — social publishing integration (Issue #135)
- **M12 — TikTok Publishing** — social publishing integration (Issue #121)
- **M14 — Production Hardening** (Issue #123, PR #141) — CI green and mergeable, pending merge and issue closure

No future milestone is marked as implemented or production-ready without explicit evidence.
