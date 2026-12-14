# Specification — Issue #165: Docker PostgreSQL Persistence

## Title

fix(docker): make PostgreSQL data survive container stop and environment recreation

## Description

Local development has three verified defects around PostgreSQL in Docker (all reproduced on 2026-12-14): the database lives in a Docker named volume under `/var/lib/docker` that is discarded when the CloudShell environment is recreated; port 5432 is contested between the host native PostgreSQL 16 and the Docker `postgres` service (with the local `restore-env.sh` helper starting the native server, causing the application to silently write to an empty database); and `docker-compose.yml` declares no `restart:` policy. This issue relocates PostgreSQL data to a persistent path under `$HOME`, makes Docker the single source of truth for port 5432, adds restart policies, migrates the existing data (22 tables + 1 QA user) without loss, and documents the persistence rules in `README.md`.

## Problem

1. **Data loss on environment recreation.** The `aiclip_pgdata` named volume lives in `/var/lib/docker`, a host bind-mount tied to the sandbox environment and discarded on environment recreation. Evidence: a full `initdb` ran on 2026-12-14 10:59 (container logs), all volumes were created at 10:59, and no destructive command (`docker compose down -v`, `docker volume prune`, `docker rm`) appears anywhere in `~/.bash_history`. Users and projects disappear after the environment cycle.
2. **Port 5432 double-ownership.** The host native PostgreSQL 16 (service `postgresql`, `enabled` at boot, data dir `/var/lib/postgresql/16/main` contains no `aiclip` role/database, log 0 bytes since Dec 6) competes with Docker `aiclip-postgres` bound to `0.0.0.0:5432`. The local helper `apps/web/node_modules/.aiclip-qa/restore-env.sh` (untracked, gitignored) runs `sudo service postgresql start` in step 2 whenever `pg_isready -h 127.0.0.1 -p 5432` fails — so with the container stopped, the native empty server wins, the app writes to a fresh empty database (saved credentials appear to vanish), and the subsequent `docker compose up -d postgres` fails with a port conflict.
3. **No restart policy.** `docker-compose.yml` declares no `restart:` key; `docker inspect` shows `RestartPolicy=no`, so containers do not come back automatically after a Docker daemon restart.

Verified constraint: CI does NOT consume `docker-compose.yml` (grep of `.github/workflows/` finds no `docker compose`/`docker-compose` reference), so migrating the volume to a bind mount is CI-safe.

## Goal

1. Add `restart: unless-stopped` to the `postgres` and `minio` services in `docker-compose.yml`.
2. Replace the `pgdata` named volume with a host bind mount whose data lives under `$HOME` and therefore survives both `docker compose down` and environment recreation.
3. Migrate the existing volume contents (`/var/lib/docker/volumes/aiclip_pgdata/_data`) to the new location with correct ownership (postgres uid/gid 70 of the alpine image), preserving all 22 tables and the 1 QA user.
4. Eliminate port-5432 double ownership: the native PostgreSQL server is stopped and disabled on this machine, and `restore-env.sh` step 2 starts the Docker service instead.
5. Document the persistence rules in `README.md` (`docker compose down` never `-v`; `POSTGRES_PASSWORD` only applied on first initialization; data directory location; Docker is the single source of truth; native server must stay stopped).
6. Validate the fix with the deterministic scenarios P1–P5 defined in this issue.

## Design Decisions

### D-1: Bind-mount mechanism (chosen)

`docker-compose.yml` mounts PostgreSQL data with an environment-variable override and a `$HOME`-based default — no `.env` file is created or committed:

```yaml
services:
  postgres:
    # ...
    restart: unless-stopped
    volumes:
      - "${AICLIP_DATA_DIR:-$HOME/.aiclip/pgdata}:/var/lib/postgresql/data"
```

Justification:

- **Compose does not expand `~`**, but `$HOME` is a normal environment variable that Compose interpolates, and Compose recursively substitutes variables inside `${VAR:-default}` defaults (compose-go `template.withDefaultWhenAbsence` calls `Substitute(defaultValue, mapping)`), so the default resolves to the absolute path `/home/goulartoliveiracarloseduardo/.aiclip/pgdata` on this machine with zero configuration.
- **Survives environment recreation:** `$HOME` (`/home/goulartoliveiracarloseduardo`) persists across CloudShell environment recreations, while `/var/lib/docker` (current named-volume location) does not — this is the verified root cause of the data loss.
- **Repo-external:** the data directory is outside the Git working tree, so it can never be accidentally committed and survives re-cloning the repository.
- **Overridable:** `AICLIP_DATA_DIR` lets another host or a future CI job relocate the data without editing the compose file; the override is optional and not required anywhere.
- **Rejected alternative (repo-root-relative `../.aiclip-data`):** it resolves relative to the compose file location, so it would land beside the repository rather than under `$HOME` (violating the explicit user decision "Sim, em $HOME"), it couples data location to clone location, and it drops a dot-directory next to the project. The `$HOME` default meets the same persistence goal deterministically.

### D-2: Named volume `pgdata` — removed

The top-level `volumes:` section keeps `miniodata` only; the `pgdata` entry is deleted. Justification: retaining it would leave a second, unused data source that invites accidental reuse (two sources of truth for the same database); CI does not consume `docker-compose.yml`, so removal cannot break CI; and `docker compose down` (without `-v`) never deletes named volumes, so the old volume remains available as a rollback copy until it is manually removed after migration verification.

### D-3: Restart policy scope — `postgres` and `minio` only

`restart: unless-stopped` is added to `postgres` and `minio` (issue scope). It is deliberately NOT added to `minio-init`, which is a one-shot initialization container that exits 0; an `unless-stopped` policy on it would restart-loop a completed task.

### D-4: Native PostgreSQL remediation — stop + disable (SysV)

PID 1 on this machine is not systemd, so `systemctl` is unavailable: remediation uses `sudo service postgresql stop` and `sudo update-rc.d postgresql disable`. Docker (`aiclip-postgres`) becomes the single source of truth for port 5432.

## Acceptance Criteria

- [ ] Creating a record, running `docker compose down`, then `docker compose up -d` leaves the record present (P1).
- [ ] The Docker PostgreSQL data directory resolves under `/home/goulartoliveiracarloseduardo` (outside `/var/lib/docker`, outside the repository) per `docker compose config`.
- [ ] `docker compose up -d postgres` succeeds with no port-5432 conflict; the native server is stopped and disabled, and no local helper starts it (P2, P3).
- [ ] `docker inspect` shows `RestartPolicy=unless-stopped` on `aiclip-postgres` and `aiclip-minio` (P4).
- [ ] Existing data migrated losslessly: 22 tables and the 1 QA user present in the relocated database after migration.
- [ ] Full Pest, Vitest, and Playwright suites pass against the relocated database (P5).
- [ ] `README.md` documents the persistence rules (never `docker compose down -v`; `POSTGRES_PASSWORD` only applied on first initialization; data directory location; Docker single source of truth; native server stays stopped).
- [ ] Deterministic validation scenarios P1–P5 pass; CI stays green; governance suite passes.
- [ ] Repository language policy (English only) preserved.

## Files to Modify/Create

### Created by Planner (this issue)

- `specs/165-docker-postgres-persistence/spec.md` — this specification.
- `specs/165-docker-postgres-persistence/plan.md` — implementation plan (RED/GREEN/REFACTOR).
- `specs/165-docker-postgres-persistence/test-plan.md` — test plan and scenarios P1–P5.

### Modified by Builder (repository files)

- `docker-compose.yml` — add `restart: unless-stopped` to `postgres` and `minio`; replace `pgdata:/var/lib/postgresql/data` with `"${AICLIP_DATA_DIR:-$HOME/.aiclip/pgdata}:/var/lib/postgresql/data"`; remove the `pgdata` entry from the top-level `volumes:` section (keep `miniodata`).
- `README.md` — extend the "Local Development" section with the persistence rules.

### Modified by Builder (local machine, not committed)

- `apps/web/node_modules/.aiclip-qa/restore-env.sh` (untracked, gitignored) — step 2 becomes `docker compose up -d --wait postgres`; `sudo service postgresql start` is removed. Recorded in evidence, never committed.
- Native PostgreSQL service — `sudo service postgresql stop` and `sudo update-rc.d postgresql disable` (SysV; PID 1 is not systemd).
- Data migration — populate `$HOME/.aiclip/pgdata` from `/var/lib/docker/volumes/aiclip_pgdata/_data` with ownership 70:70; optional removal of the old `aiclip_pgdata` named volume only after verification.

### Created by Builder/Tester (not Planner)

- `specs/165-docker-postgres-persistence/evidence.md` — Builder writes with TDD sections (RED/GREEN/REFACTOR shell-scenario evidence, or the explicit `TDD: N/A — infrastructure configuration validated by deterministic shell scenarios` justification) and the `Decision:` line.

### Out of Scope for Planner (not modified by Planner)

- `tests/governance/**` — owned by the governance test suite; Planner may not modify.
- `scripts/merge_gate.py` — must not be modified; remains authoritative for merge.
- `.github/workflows/**` — CI wiring handled outside Planner permissions; no workflow change is required (CI does not consume `docker-compose.yml`).
- `.opencode/**` — agent permissions not modified by this issue.
- `docs/project-state.md` — authoritative source; updated by Orchestrator after issue closure.
- `AGENTS.md` — normative authority; not modified by this issue.
- `apps/api/.env` — application configuration untouched; credentials unchanged.

## Out of Scope

- Merging PR #164 (`docs(state): sync project state with issue #158 closure (Closes #163)`) — deferred by explicit user instruction until this issue closes.
- Application code, schema, or migration changes (Laravel/React/media worker behavior is unchanged).
- MinIO data relocation — the `miniodata` named volume is retained as-is (only `restart: unless-stopped` is added); revisit only if a future issue proves it necessary.
- Rotating `POSTGRES_USER`/`POSTGRES_PASSWORD` or any credential change.
- Removing or uninstalling the host native PostgreSQL package (only stopped and disabled).
- Deleting the old `aiclip_pgdata` named volume before migration verification completes.
- Any `docker compose down -v` or `docker volume prune` execution against live data.

## Security Considerations

- No secrets committed: `~/.aiclip/pgdata` (the actual path `$HOME/.aiclip/pgdata`) stays outside the repository and is never added to Git; no `.env` file is created for the `AICLIP_DATA_DIR` default.
- No real `.env` contents are read, printed, or referenced in any committed artifact; the compose file continues to reference only the existing local development credentials already present in the repository.
- Existing credentials unchanged: the migration copies data as-is, so `POSTGRES_USER`/`POSTGRES_PASSWORD` (`aiclip`/`secret`, local dev only) keep working; `POSTGRES_PASSWORD` is documented as applied only on first initialization.
- The database data directory contains development data only; it is protected by living outside the repository and under the user's home directory.
- The `restore-env.sh` helper is untracked and gitignored; it contains no secrets and its modification cannot leak into a commit.

## UX Considerations

- Local setup becomes deterministic: one PostgreSQL source of truth (the Docker `postgres` service), documented persistence behavior, no silent writes to an empty native database.
- Developers no longer see users/projects "vanish" after restarting the environment or running the helper script.
- README documents the exact data location and the destructive command to avoid (`docker compose down -v`).
- No UI changes; no interface behavior changes.

## Test Scenarios

- P1: insert row → `docker compose down` → `docker compose up -d` → row present.
- P2: stop Docker PostgreSQL → run `restore-env.sh` → Docker service (not native) is started.
- P3: `docker compose up -d postgres` succeeds with no port-5432 conflict after remediation (native server stopped and disabled, no helper starts it).
- P4: `docker inspect` shows `RestartPolicy=unless-stopped` on `postgres` and `minio`.
- P5: full Pest/Vitest/Playwright suites green against the relocated database.

(Static supporting checks — compose config resolution, workflow grep, helper grep — are specified in `test-plan.md`.)

## Dependencies

- Repository files: `docker-compose.yml`, `README.md`.
- Local environment only: `apps/web/node_modules/.aiclip-qa/restore-env.sh` (untracked/gitignored), native `postgresql` SysV service, Docker daemon, existing named volume `aiclip_pgdata` as migration source.
- Verified facts relied upon: CI does not consume `docker-compose.yml`; compose project name `aiclip`; postgres alpine image uid/gid 70; current database has 22 tables and 1 QA user.
- Compose interpolation behavior (compose-go): `$HOME` resolves inside `${VAR:-default}` defaults.
- User-authorized deviation: this issue opens while issue #163 / PR #164 awaits merge; recorded in evidence.
- Governance: root `AGENTS.md` (TDD, English-only, Conventional Commits); CI gate `pr-enforcement` requires `specs/165-docker-postgres-persistence/{spec.md,plan.md,test-plan.md,evidence.md}` non-empty — `evidence.md` is produced later by Builder/Tester.
- Branch `@carlosegoulart/165/fix/docker-postgres-persistence` already created by Orchestrator.
- Directory `specs/165-docker-postgres-persistence/` already created by Orchestrator.
