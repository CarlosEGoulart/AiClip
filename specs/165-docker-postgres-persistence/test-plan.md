# Test Plan — Issue #165

## Overview

Infrastructure-configuration issue: `docker-compose.yml` persistence/restart changes, a data migration, a local helper update, and README documentation. No unit-test framework covers Docker Compose configuration, so the test vehicle is a set of **deterministic shell scenarios** executed on the local machine, plus the existing application suites (P5) and the governance suite.

- TDD evidence string available for `evidence.md`: `TDD: N/A — infrastructure configuration validated by deterministic shell scenarios`.
- RED is still defined and must be demonstrated: each scenario is executed against the CURRENT (pre-change) state where applicable and fails for the missing behavior; GREEN is the same scenario passing after the change (plan.md Phase 1/Phase 2).
- Application unit/API tests, E2E, Playwright, visual, and accessibility checks are not authored here (no application/UI change), but P5 re-runs the existing full suites because the database backing the application changes location.

## Test Scenarios

### P1: Data survives `docker compose down` / `up`

**Input:** relocated database at `$HOME/.aiclip/pgdata`, running `aiclip-postgres`.
**Steps:**
1. Baseline: `docker compose exec postgres psql -U aiclip -d aiclip -c '\dt' | grep -c '^ public'` → 22; `SELECT count(*) FROM users` → 1.
2. `docker compose exec postgres psql -U aiclip -d aiclip -c "CREATE TABLE persistence_probe (id int PRIMARY KEY, note text NOT NULL); INSERT INTO persistence_probe VALUES (1,'p1');"`.
3. `docker compose down` (WITHOUT `-v`).
4. `docker compose up -d --wait postgres`.
5. `SELECT note FROM persistence_probe WHERE id = 1` → `p1`.
6. `DROP TABLE persistence_probe;` → table count returns to 22; users count still 1.
**Expected:** probe row present after restart; 22 tables + 1 QA user intact; exit code 0 at every step.

### P2: `restore-env.sh` starts Docker, not native PostgreSQL

**Input:** `docker compose stop postgres`; helper `apps/web/node_modules/.aiclip-qa/restore-env.sh`.
**Steps:**
1. `docker compose stop postgres`.
2. Run the helper from the repository root.
3. `docker inspect aiclip-postgres --format '{{.State.Running}}'` → `true`.
4. Native server state: `service postgresql status` → not running; no `postgres -D /var/lib/postgresql` process (`pgrep -f 'postgres -D /var/lib/postgresql'` empty).
**Expected:** the helper brings up the Docker service via `docker compose up -d --wait postgres`; the native server is never started.

### P3: No port-5432 conflict

**Input:** native PostgreSQL stopped and disabled; Docker compose project.
**Steps:**
1. `sudo service postgresql status` → stopped; `update-rc.d postgresql show` (or `grep -n postgresql /etc/rc*.d/*`) → disabled at boot.
2. `docker compose up -d postgres` → exit code 0, no `port is already allocated` error.
3. `ss -ltnp | grep ':5432 '` → exactly one listener, owned by `docker-proxy`/the container.
4. Negative control recorded once: with the native server manually started while Docker owns 5432, the native server fails to bind (confirms single ownership); restore state afterwards (stop native again).
**Expected:** compose succeeds regardless of native-server state because the native server is stopped, disabled, and no helper starts it.

### P4: Restart policy present

**Input:** running containers created from the edited `docker-compose.yml`.
**Steps:**
1. `docker inspect aiclip-postgres --format '{{.HostConfig.RestartPolicy.Name}}'` → `unless-stopped`.
2. `docker inspect aiclip-minio --format '{{.HostConfig.RestartPolicy.Name}}'` → `unless-stopped`.
3. `docker compose config` shows `restart: unless-stopped` only on `postgres` and `minio` (not `minio-init`).
**Expected:** both values `unless-stopped`; `minio-init` has no restart policy.

### P5: Full suites green against the relocated database

**Input:** application configured against the Docker PostgreSQL at its relocated data dir (`apps/api/.env` unchanged: `DB_HOST=127.0.0.1`, `DB_PORT=5432`, `DB_DATABASE=aiclip`).
**Steps:**
1. Backend: `cd apps/api && php artisan test --compact` (Pest) → pass.
2. Frontend: `cd apps/web && npm test` (Vitest) → pass.
3. E2E: `cd apps/web && npm run test:e2e` (Playwright) → pass.
**Expected:** all suites green; no 4xx/5xx surprises, no console errors from Playwright runs.

## Static Supporting Checks

### S1: Compose config resolves the bind mount

**Input:** `docker compose config`.
**Expected:** `postgres` volume entry has `type: bind`, `source: /home/goulartoliveiracarloseduardo/.aiclip/pgdata`, `target: /var/lib/postgresql/data`; no named volume `pgdata` anywhere in the rendered config; `miniodata` retained for `minio`.

### S2: Data directory location and ownership

**Input:** `$HOME/.aiclip/pgdata`.
**Expected:** directory exists outside the repository and outside `/var/lib/docker`; contains `PG_VERSION`/`base/`; files owned by uid/gid 70 (`docker run --rm -v "$HOME/.aiclip/pgdata":/dst alpine ls -ln /dst | head`); `git status` shows no new tracked files (data dir is not inside the repo).

### S3: CI independence

**Input:** `.github/workflows/`.
**Expected:** `grep -riE 'docker[ -]compose' .github/workflows/` returns no matches — no workflow consumes `docker-compose.yml`, confirming the bind-mount change cannot break CI.

### S4: Helper grep

**Input:** `apps/web/node_modules/.aiclip-qa/restore-env.sh`.
**Expected:** contains `docker compose up -d --wait postgres`; contains NO `service postgresql start`.

### S5: README persistence documentation

**Input:** `README.md` "Local Development" section.
**Expected:** documents (a) `docker compose down` without `-v` preserves data and `-v`/`prune` destroy it, (b) data directory `$HOME/.aiclip/pgdata` / `AICLIP_DATA_DIR`, (c) `POSTGRES_PASSWORD` applied only on first initialization, (d) Docker as single source of truth and native server stays stopped.

### S6: Governance and language

**Input:** `python -m unittest discover -s tests/governance -p 'test_*.py' -v` and the changed files.
**Expected:** governance suite passes (SDD bundle `specs/165-docker-postgres-persistence/{spec.md,plan.md,test-plan.md}` non-empty; `evidence.md` added later by Builder/Tester); all content in English (AGENTS.md §19).

## RED / GREEN Mapping

| Check | RED (pre-change, expected failure) | GREEN (post-change) |
|-------|-----------------------------------|---------------------|
| R1 | RestartPolicy empty/`no` on both containers | P4 passes |
| R2 | `type: volume`, source under `/var/lib/docker` | S1 passes |
| R3 | helper contains `service postgresql start` | S4 passes |
| R4 | native service enabled at boot | P3 steps 1–3 pass |
| P3 | compose up fails with native running / app writes to empty DB | P3 passes |
| P1 | passes pre-change for the wrong reason (named volume survives `down`/`up`); location defect proven by incident evidence (full `initdb` 2026-12-14 10:59) | P1 passes against `$HOME/.aiclip/pgdata` |

## Acceptance Criteria Coverage

| AC | Covered by |
|----|------------|
| Record survives `down`/`up` | P1 |
| Data dir under `/home/goulartoliveiracarloseduardo`, outside repo and `/var/lib/docker` | S1, S2 |
| `docker compose up -d postgres` no port conflict; native stopped/disabled; helper starts Docker | P2, P3, S4 |
| `RestartPolicy=unless-stopped` on postgres and minio | P4 |
| 22 tables + 1 QA user migrated losslessly | P1 baseline, plan Step 5 |
| Full Pest/Vitest/Playwright suites green | P5 |
| README documents persistence rules | S5 |
| Deterministic validation passes; CI stays green | P1–P5, S1–S6, S3 |
| English-only preserved | S6 |

## Application E2E / Playwright

No new application scenarios are authored (no application or UI change). P5 re-runs the existing Playwright suite because the database backing the application was relocated; Tester must still interact with the running application (P5) rather than approve on configuration checks alone. Visual review is N/A (no interface change), with reason recorded in evidence.

## Test Execution

```bash
# Static (any time)
docker compose config
docker inspect aiclip-postgres --format '{{.HostConfig.RestartPolicy.Name}}'
docker inspect aiclip-minio   --format '{{.HostConfig.RestartPolicy.Name}}'
grep -riE 'docker[ -]compose' .github/workflows/ || true   # expect no matches
grep -n 'service postgresql start' apps/web/node_modules/.aiclip-qa/restore-env.sh || true  # expect no match

# Runtime P1–P4 (local machine)
docker compose up -d --wait postgres
# ... P1 probe insert/down/up/query, P2 helper run, P3 port checks, P4 inspect ...

# P5
cd apps/api && php artisan test --compact
cd apps/web && npm test
cd apps/web && npm run test:e2e

# Governance
python -m unittest discover -s tests/governance -p 'test_*.py' -v
```

## Document Reason

This issue changes infrastructure configuration only (Compose file, data location, local helper, documentation); no unit-test framework covers Docker Compose behavior, so deterministic shell scenarios are the honest test vehicle (`TDD: N/A — infrastructure configuration validated by deterministic shell scenarios`), with RED/GREEN demonstrated by running those scenarios before and after the change. Application suites are re-run (P5) because the database location changed; no new E2E or visual scenarios apply because no application or UI behavior changes.
