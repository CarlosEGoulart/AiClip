# Test Plan — Issue #163

## Overview

Documentation-only governance issue: sync `docs/project-state.md` with merged/closed GitHub state (Issue #158 / PR #162 recorded; PR #141 / issue #123 marked merged/closed; Current Milestone and Next Architectural Goal corrected). No application code or UI changes exist in this issue, so application unit/API, E2E, Playwright, visual, and accessibility interaction are N/A (reason: documentation-only governance change, no application or interface). Tests are deterministic content checks over `docs/project-state.md` plus the existing governance suite. No network is required for the content checks; `gh` is used only to re-verify the GitHub records listed under Dependencies.

## Test Scenarios

### D1: Known Limitations no longer claims PR #141 is mergeable

**Input:** `docs/project-state.md`, Known Limitations section (CI RESOLVED paragraph).
**Expected:**
- Contains `PR #141 merged and issue #123 closed (2026-11-15).`
- Does NOT contain `Ready for merge via scripts/merge_gate.py` or any "ready for merge" / "mergeable" framing for PR #141.

### D2: Completed Capabilities records Issue #158 / PR #162 with verification evidence

**Input:** `docs/project-state.md`, Completed Capabilities section.
**Expected:**
- Contains a `Frontend Layout Redesign (Issue #158 / PR #162, merged and closed)` entry.
- Entry includes verification evidence: `Vitest 495/495`, `Playwright 126/126` at `390x844/768x1024/1440x900`, `Pest 2022 passed / 20 skipped / 0 failed`, `tsc 0`, `lint 0 errors`.
- Entry records the backend byte-identical-to-master fact with commit `ee02d65`.

### D3: Current Milestone records M14 and #158/#162 as merged/closed

**Input:** `docs/project-state.md`, Current Milestone section.
**Expected:**
- States `M14 — Production Hardening (Issue #123): merged via PR #141 and closed.`
- States `Frontend Layout Redesign (Issue #158): merged via PR #162 (2026-12-11) ... issue closed`.
- Does NOT contain `Tester-approved, PR #141 CI green and mergeable` or the stale redundant M9 paragraph framed as pending milestone state.

### D4: Next Architectural Goal states no active issue

**Input:** `docs/project-state.md`, Next Architectural Goal section.
**Expected:**
- Begins with `No active issue.` and states the next implementation issue requires explicit authorization.
- Lists candidate slices (M8 model-backed provider/deletion/batch/editing, M7 approval-driven actions/editor integrations/publishing hooks, M6.2+ batch rendering/extra render profiles) as not active.
- Does NOT contain `Merge PR #141 via scripts/merge_gate.py and close issue #123`.

### D5: No statement contradicted by merged/closed GitHub state

**Input:** Full `docs/project-state.md`.
**Expected:** No occurrence of stale/contradictory framing: `ready for merge`, `CI green and mergeable`, `Merge PR #141`, `close issue #123` as a future action, or issue #123/#158 described as open. All issue/PR references agree with: issue #123 CLOSED, PR #141 MERGED 2026-11-15, PR #162 MERGED 2026-12-11, issue #158 CLOSED.

### D6: Scope discipline — docs-only change

**Input:** `git diff master...HEAD --stat` (branch `@carlosegoulart/163/docs/project-state-sync`).
**Expected:** Only `docs/project-state.md` (+32/−20) plus the `specs/163-docs-project-state-sync/` SDD bundle are changed. No application code, test, or configuration file is modified.

### D7: English-only content and AGENTS.md §27 structure preserved

**Input:** `docs/project-state.md` and all new `specs/163-docs-project-state-sync/` files.
**Expected:** All content in English; no Portuguese artifacts (AGENTS.md §19). The document retains exactly the six AGENTS.md §27 sections: Current Architecture, Completed Capabilities, Important Decisions, Known Limitations, Current Milestone, Next Architectural Goal.

### D8: Governance suite and SDD bundle validation pass

**Input:** Full `tests/governance/` suite including `validate_sdd_bundle` and `pr-enforcement` on PR #164.
**Expected:** All governance tests pass; `validate_sdd_bundle` finds `specs/163-docs-project-state-sync/` with non-empty `spec.md`, `plan.md`, `test-plan.md`, `evidence.md`; `evidence.md` contains exactly `Decision: APPROVE` (not REJECT) and either `### RED`/`### GREEN`/`### REFACTOR` headings or a line matching `TDD: N/A — <reason>`; PR #164 checks are green.

## Acceptance Criteria Coverage

| AC | Covered by |
|----|------------|
| No statement contradicted by merged/closed GitHub state | D1, D3, D4, D5 |
| Issue #158 / PR #162 recorded with verification evidence | D2 |
| Next Architectural Goal states no active issue | D4 |
| Docs-only change: no code, tests, or configuration modified | D6 |
| CI green | D8 |
| English-only repository content preserved | D7 |

## Application E2E / Playwright

**N/A** — documentation-only governance change, no application or interface.

## Test Execution

```bash
# Governance suite (includes validate_sdd_bundle and pr-enforcement unit tests)
python -m unittest discover -s tests/governance -p 'test_*.py' -v

# PR CI status for the issue branch
gh pr checks 164

# Scope verification
git diff master...HEAD --stat

# GitHub record re-verification (Dependencies)
gh issue view 123 --json state
gh pr view 141 --json state,mergedAt
gh pr view 162 --json state,mergedAt
gh issue view 158 --json state
```

Plus deterministic content checks D1–D7 executed against `docs/project-state.md` and the diff.

## Document Reason

This issue is a documentation-only governance sync of `docs/project-state.md`; there is no application behavior, API, or interface to exercise, so application unit/API, E2E, Playwright, visual, and accessibility testing are N/A. Verification is limited to deterministic content checks against GitHub state and the existing governance test suite, which validates the SDD bundle and PR enforcement for this issue.
