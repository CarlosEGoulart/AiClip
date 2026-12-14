# Implementation Plan — Issue #163

## Objective

Sync `docs/project-state.md` with merged/closed GitHub state: record Issue #158 / PR #162 in Completed Capabilities with verification evidence, correct the stale PR #141 / issue #123 entries, update Current Milestone, and reset Next Architectural Goal to "No active issue" with unauthorized candidate slices listed as not active. Documentation-only; follow TDD RED/GREEN/REFACTOR with deterministic content checks (AGENTS.md §12–§13: application tests are N/A for governance-only changes).

## Phase 1: RED — Content checks that fail against the pre-change file

### Step 1: Write RED content checks first

Define deterministic checks over `docs/project-state.md` (as executable assertions or a documented checklist executed by the Builder before editing) that verify:

- The file does **not** contain the stale statements: "Ready for merge via `scripts/merge_gate.py`", "PR #141 CI green and mergeable", "Merge PR #141 via `scripts/merge_gate.py` and close issue #123".
- The file **does** contain a Completed Capabilities entry naming "Frontend Layout Redesign (Issue #158 / PR #162" as merged and closed, with verification evidence (Vitest 495/495, Playwright 126/126, Pest 2022, `ee02d65`).
- The Known Limitations entry states "PR #141 merged and issue #123 closed (2026-11-15)".
- Current Milestone records Issue #158 / PR #162 as merged via PR #162 (2026-12-11) and issue closed.
- Next Architectural Goal begins with "No active issue." and lists candidate slices as not active; it contains no instruction to merge PR #141 or close #123.
- No remaining statement contradicts the merged/closed GitHub state (D5 sweep).

These checks must fail (RED) against the pre-change `docs/project-state.md`, because the stale statements are present and the #158/#162 record is absent. RED evidence is recorded in `evidence.md` under `### RED` with the failing assertions quoted (or `TDD: N/A — <reason>` if the Builder documents the deterministic checklist as the RED artifact).

## Phase 2: GREEN — Implement the four documentation edits

### Step 2: Edit Completed Capabilities

Insert after the M9 entry and before the M9 Follow-up entry:

- "Frontend Layout Redesign (Issue #158 / PR #162, merged and closed)": unified every React screen with the Projects dashboard layout system (`.dashboard`, `.dashboard-header` divider, `.dashboard-title`, `<h1>` as first header child); `/connections` renders as `<section className="dashboard social-connections">`; hero moved to `/` and the create form to `/projects/create`; feature tabs replaced by side navigation with a compact-viewport drawer helper; obsolete E2E specs realigned; `MediaPage`/`ReviewPageContainer`/`ImageStudioPage` now call `fetchProjects()` (TDD: 3 RED tests → GREEN). Verification: tsc 0, lint 0 errors, Vitest 495/495, Playwright 126/126 at 390x844/768x1024/1440x900, Pest 2022 passed / 20 skipped / 0 failed, Tailwind class audit 0 orphans, console clean (only expected 401 `GET /auth/me`); backend files byte-identical to master after `ee02d65`.

### Step 3: Edit Known Limitations entry

Replace the two stale lines:

- Before: `PR #141 CI green — all checks passed (governance, Frontend CI, Backend CI, E2E CI). Ready for merge via scripts/merge_gate.py.`
- After: `PR #141 merged and issue #123 closed (2026-11-15).`

### Step 4: Edit Current Milestone

- Before: `M0–M9 completed. M14 — Production Hardening (Issue #123) is implemented, Tester-approved, PR #141 CI green and mergeable.` plus the redundant M9 paragraph.
- After: `M0–M9 completed. M14 — Production Hardening (Issue #123): merged via PR #141 and closed. Frontend Layout Redesign (Issue #158): merged via PR #162 (2026-12-11), Tester-approved, CI green, issue closed; React screens now share the Projects dashboard layout system.`

### Step 5: Edit Next Architectural Goal

- Before: opens with `Merge PR #141 via scripts/merge_gate.py and close issue #123. ...`
- After: `No active issue. The next implementation issue requires explicit authorization. Remaining candidate slices (not active): M8 AI Image Studio — a real model-backed image generation provider behind the ImageGenerationProvider seam, image deletion, batch generation, image editing; M7 — approval-driven downstream actions, editor integrations, publishing hooks; M6.2+ — multi-candidate batch rendering, render profiles beyond vertical_v1. All require separate explicit authorization.` Keep the trailing standalone queue-consuming Python service sentence.

### Step 6: Re-run content checks

All Phase 1 checks must now pass (GREEN). No application code is introduced.

## Phase 3: REFACTOR — Wording, consistency, and English-only pass

### Step 7: Documentation quality pass (no meaning changes)

- Confirm the six-section structure of AGENTS.md §27 is intact (Current Architecture, Completed Capabilities, Important Decisions, Known Limitations, Current Milestone, Next Architectural Goal).
- Confirm issue/PR references (#123, #141, #158, #162, `ee02d65`) are accurate and traceable.
- Confirm English-only content (AGENTS.md §19); no Portuguese artifacts.
- Confirm no unsupported completion/test/security/production-readiness claims were introduced and no other stale statement remains (D5 sweep re-run).
- Re-run all content checks and the governance suite; all must remain green.

## Expected Final State

- `docs/project-state.md` — Completed Capabilities records Issue #158 / PR #162 with verification evidence; Known Limitations states PR #141 merged and issue #123 closed (2026-11-15); Current Milestone records M14 and #158/#162 as merged/closed; Next Architectural Goal states "No active issue" with unauthorized candidate slices listed as not active; no statement contradicts GitHub state.
- `specs/163-docs-project-state-sync/{spec.md,plan.md,test-plan.md}` — this bundle, complete and non-empty.
- `specs/163-docs-project-state-sync/evidence.md` — Builder/Tester write with `### RED`/`### GREEN`/`### REFACTOR` sections (or `TDD: N/A — <reason>`) and exactly `Decision: APPROVE`.
- Governance tests pass; `validate_sdd_bundle` reports no missing files for the `specs/163-docs-project-state-sync/` directory.
- No application code, test, or configuration introduced; no secrets read or printed.

## Commits (Conventional Commits, Refs #163)

- `docs(state): record issue 158 closure and current milestone` Refs #163 — the single implementation commit (already present on branch `@carlosegoulart/163/docs/project-state-sync` as `9318423`).
- SDD bundle files (`spec.md`, `plan.md`, `test-plan.md`, `evidence.md`) are committed by the Orchestrator/Builder as part of the same issue scope, e.g. `docs(specs): add issue 163 sdd bundle` Refs #163.

## Verification

- Content checks D1–D5 pass against the final `docs/project-state.md` (RED → GREEN → REFACTOR recorded in `evidence.md`).
- Governance suite: `python -m unittest discover -s tests/governance -p 'test_*.py' -v` passes; `validate_sdd_bundle` finds `spec.md`, `plan.md`, `test-plan.md`, `evidence.md` non-empty for `specs/163-docs-project-state-sync/`.
- `pr-enforcement` on PR #164 green: `gh pr checks 164`.
- Scope verification: `git diff master...HEAD --stat` shows only `docs/project-state.md` (+32/−20) plus the SDD bundle; no code, test, or configuration file modified.
- GitHub state re-verified via `gh`: issue #123 CLOSED, PR #141 MERGED 2026-11-15, PR #162 MERGED 2026-12-11, issue #158 CLOSED.
- English-only content confirmed (AGENTS.md §19).
