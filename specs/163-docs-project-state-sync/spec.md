# Specification — Issue #163: Sync Project State with Issue #158 Closure

## Title

Sync `docs/project-state.md` with the Closure of Issue #158 and Current GitHub State

## Description

`docs/project-state.md` is the authoritative, concise state document that bootstraps future agent contexts (AGENTS.md §27). It must contain only current facts: current architecture, completed capabilities, important decisions, known limitations, current milestone, and next architectural goal. This issue reconciles that document with the merged/closed GitHub records: the Frontend Layout Redesign (Issue #158 / PR #162, merged and closed on 2026-12-11) is entirely absent, PR #141 is still described as mergeable though it was merged on 2026-11-15, issue #123 is still described as open though it was closed, and the Next Architectural Goal still instructs the reader to "Merge PR #141". All content remains in English, and only `docs/project-state.md` is modified.

## Problem

`docs/project-state.md` is stale and contradicts the authoritative GitHub state:

- PR #141 is described as "CI green — all checks passed ... Ready for merge via `scripts/merge_gate.py`" in Known Limitations, and as "Tester-approved, PR #141 CI green and mergeable" in Current Milestone, although PR #141 was merged on 2026-11-15.
- Issue #123 (M14 Production Hardening) is described as implemented but not closed, although it was closed together with PR #141 on 2026-11-15.
- Completed Capabilities has no record of the Frontend Layout Redesign (Issue #158 / PR #162), merged and closed on 2026-12-11, even though it materially changed every React screen.
- Current Milestone does not mention Issue #158 / PR #162 as closed.
- Next Architectural Goal still opens with "Merge PR #141 via `scripts/merge_gate.py` and close issue #123", which is finished work presented as the next goal.

These contradictions mislead future agent contexts, which must trust this document without re-deriving full project history.

## Goal

Update `docs/project-state.md` so that every statement agrees with merged/closed GitHub records:

1. Record the Frontend Layout Redesign (Issue #158 / PR #162, merged and closed 2026-12-11) in Completed Capabilities, including its verification evidence (tsc/lint clean, Vitest 495/495, Playwright 126/126 at three viewports, Pest 2022 passed / 20 skipped / 0 failed, backend byte-identical to master after `ee02d65`).
2. Correct the Known Limitations entry: PR #141 merged and issue #123 closed (2026-11-15).
3. Update Current Milestone to state that M14 (Issue #123 / PR #141) and the Frontend Layout Redesign (Issue #158 / PR #162) are merged/closed.
4. Reset Next Architectural Goal to "No active issue", listing the remaining candidate slices (M8 model-backed provider/deletion/batch/editing, M7 approval-driven actions/editor integrations/publishing hooks, M6.2+ batch rendering/extra render profiles) as not active and requiring separate explicit authorization.
5. Preserve the document's six-section structure (AGENTS.md §27) and English-only content (AGENTS.md §19).

## Acceptance Criteria

- [ ] `docs/project-state.md` contains no statement contradicted by merged/closed GitHub state (in particular, no "ready for merge"/"mergeable"/"next: merge PR #141" claims and no open-issue framing for #123).
- [ ] Issue #158 and PR #162 are recorded in Completed Capabilities with verification evidence (layout system, E2E realignment, `fetchProjects()` fix, verification numbers, backend byte-identical to master after `ee02d65`).
- [ ] Current Milestone records M14 (Issue #123 / PR #141) and Issue #158 / PR #162 as merged/closed.
- [ ] Next Architectural Goal states there is no active issue and lists unauthorized candidate slices as not active.
- [ ] Docs-only change: no application code, tests, or configuration files are modified; only `docs/project-state.md` plus this SDD bundle change.
- [ ] CI green on PR #164 (governance suite and `pr-enforcement` pass).
- [ ] Repository language policy (English only) preserved; linked issues/PRs are traceable public Git metadata.

## Files to Modify/Create

### Created by Planner (this issue)

- `specs/163-docs-project-state-sync/spec.md` — this specification.
- `specs/163-docs-project-state-sync/plan.md` — implementation plan (RED/GREEN/REFACTOR).
- `specs/163-docs-project-state-sync/test-plan.md` — test plan and scenarios D1–D8.

### Modified by Builder (implementation)

- `docs/project-state.md` — the four corrections described under Goal (Completed Capabilities entry, Known Limitations entry, Current Milestone, Next Architectural Goal).

### Created by Builder/Tester during lifecycle (not Planner)

- `specs/163-docs-project-state-sync/evidence.md` — Builder writes with TDD sections (`### RED`/`### GREEN`/`### REFACTOR`) or `TDD: N/A — <reason>`, plus `Decision: APPROVE`.

### Out of Scope (not modified by this issue)

- Any application code (Laravel/React/media worker), test, or configuration change.
- `docs/roadmap.md`, `README.md`, `AGENTS.md` — not part of this sync.
- Defining, creating, or authorizing the next implementation issue (Planner does that only after explicit authorization).
- `tests/governance/**`, `scripts/merge_gate.py`, `.github/workflows/**`, `.opencode/**` — governance infrastructure owned elsewhere; Planner may not modify them.
- Evidence content production, commits, pushes, PR operations — owned by Builder/Tester/Orchestrator.

## Security Considerations

- No secrets, tokens, credentials, or `.env` contents are referenced; the document contains only public Git metadata (issue/PR numbers, commit hashes such as `ee02d65`).
- No security claims are made about unimplemented work.
- Documentation-only change; no attack surface, dependency, or configuration change is introduced.

## UX Considerations

N/A — this issue has no interface. The change affects a Markdown state document consumed by agents, not by users.

## Test Scenarios

- D1: Known Limitations no longer claims PR #141 is mergeable; it states PR #141 merged and issue #123 closed (2026-11-15).
- D2: Completed Capabilities contains a Frontend Layout Redesign entry naming Issue #158 / PR #162 as merged and closed, with verification evidence (Vitest 495/495, Playwright 126/126 at 390x844/768x1024/1440x900, Pest 2022 passed / 20 skipped / 0 failed, `ee02d65`).
- D3: Current Milestone records M14 (Issue #123 / PR #141) and Issue #158 / PR #162 as merged/closed.
- D4: Next Architectural Goal states "No active issue" and lists candidate slices as not active requiring explicit authorization; it no longer instructs merging PR #141 or closing #123.
- D5: No statement anywhere in `docs/project-state.md` is contradicted by merged/closed GitHub state (no "ready for merge", "mergeable", "open", or pending-closure framing for #141/#123/#158/#162).
- D6: Scope discipline — `git diff` for the issue touches only `docs/project-state.md` (plus this SDD bundle); no code, test, or configuration file changed.
- D7: All content in English; no Portuguese artifacts (AGENTS.md §19); document still follows the six-section structure of AGENTS.md §27.
- D8: Governance suite passes (`validate_sdd_bundle` finds a complete `specs/163-docs-project-state-sync/` bundle with no regression) and PR #164 CI is green.

## Dependencies

- GitHub records verified via `gh` (authoritative inputs, must be re-verified before final review):
  - Issue #123 — CLOSED.
  - PR #141 — MERGED 2026-11-15.
  - PR #162 — MERGED 2026-12-11 (closes #158).
  - Issue #158 — CLOSED.
- `docs/project-state.md` — the file being corrected; read fully before editing.
- Existing governance validators in `tests/governance/validators.py` (`validate_sdd_bundle`, `validate_tdd_sections`) and `tests/governance/pr_enforcement.py`.
- Existing `.github/workflows/governance.yml` / `pr-enforcement` CI check on PR #164.
- AGENTS.md §8 (issue structure), §12–§13 (TDD and testing requirements for governance-only changes), §19 (English-only), §27 (project state document contents).
- Branch `@carlosegoulart/163/docs/project-state-sync` created by the Orchestrator; directory `specs/163-docs-project-state-sync/` created by the Orchestrator.
