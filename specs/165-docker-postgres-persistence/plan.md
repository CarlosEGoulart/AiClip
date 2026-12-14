# Implementation Plan — Issue #165

## Objective

Make PostgreSQL data survive `docker compose down` and CloudShell environment recreation by bind-mounting it from `${AICLIP_DATA_DIR:-$HOME/.aiclip/pgdata}`; add `restart: unless-stopped` to `postgres` and `minio`; eliminate port-5432 double ownership (native server stopped/disabled, `restore-env.sh` starts Docker); migrate the existing 22 tables + 1 QA user without loss; document persistence rules in `README.md`. Follow TDD RED/GREEN/REFACTOR using deterministic shell scenarios as the test vehicle (no unit-test framework covers Compose configuration).

## Phase 1: RED — Run deterministic shell scenarios against the current state

Execute and record the failing scenarios BEFORE editing `docker-compose.yml`. RED evidence must show failures caused by the missing behavior, not by environment breakage.

### Step 1: RED static checks

- **R1 (restart policy — FAIL expected):** `docker inspect aiclip-postgres --format '{{.HostConfig.RestartPolicy.Name}}'` → empty/`no`, not `unless-stopped`; same for `aiclip-minio`. Expected `unless-stopped` → RED.
- **R2 (volume location — FAIL expected):** `docker compose config` shows `type: volume` with source `pgdata`, which resolves under `/var/lib/docker/volumes/aiclip_pgdata/_data`. Expected a `type: bind` source resolving to `/home/goulartoliveiracarloseduardo/.aiclip/pgdata` → RED.
- **R3 (helper starts native — FAIL expected):** `grep -n 'service postgresql start' apps/web/node_modules/.aiclip-qa/restore-env.sh` finds the native-start line. Expected no match and a `docker compose up -d --wait postgres` line → RED.
- **R4 (native competition — FAIL expected while native is enabled):** `grep -n postgresql /etc/rc?.d/*` or `update-rc.d postgresql show` indicates the native service enabled at boot. Expected disabled → RED.

### Step 2: RED runtime checks (honest scope)

- **P1 pre-change:** inserting a row and running `down`/`up` passes today (the named volume survives `down`/`up`); the defect is the volume LOCATION, which cannot be reproduced without destroying the environment — the RED evidence for it is the verified incident (full `initdb` at 2026-12-14 10:59, no destructive commands in `~/.bash_history`). Record this honestly in `evidence.md`.
- **P3 pre-change:** with the native server running, `docker compose up -d postgres` fails with `port is already allocated` (or the app writes to the empty native DB) → RED.

Record all outputs (commands + actual vs. expected) for `evidence.md`.

## Phase 2: GREEN — Implement the fix

### Step 3: Edit `docker-compose.yml`

- `postgres`: add `restart: unless-stopped`; replace the volume entry with `- "${AICLIP_DATA_DIR:-$HOME/.aiclip/pgdata}:/var/lib/postgresql/data"` (quoted — the value contains a colon).
- `minio`: add `restart: unless-stopped` (keep `miniodata:/data` unchanged).
- `minio-init`: no restart policy (one-shot container; would restart-loop).
- Top-level `volumes:`: remove `pgdata`, keep `miniodata`.
- Do not touch ports, environment variables, healthchecks, or images.

### Step 4: Migrate data to the new location

1. `docker compose stop postgres` (stop writing before copying; leave `minio` running).
2. `mkdir -p "$HOME/.aiclip/pgdata"` — the bind source MUST exist before first `up` (Compose would otherwise create it root-owned and postgres uid 70 could not write).
3. Copy without host-sudo and without host uid assumptions:
   ```sh
   docker run --rm -v aiclip_pgdata:/src:ro -v "$HOME/.aiclip/pgdata":/dst alpine sh -c 'cp -a /src/. /dst/'
   ```
4. Fix ownership to postgres uid/gid 70 (alpine image):
   ```sh
   docker run --rm -v "$HOME/.aiclip/pgdata":/dst alpine chown -R 70:70 /dst
   ```
5. `docker compose up -d --wait postgres` — existing `PG_VERSION` means the image skips `initdb`, so `POSTGRES_PASSWORD` is not re-applied (data and credentials preserved).

### Step 5: Verify migrated data

- `docker compose exec postgres psql -U aiclip -d aiclip -c "\dt" | grep -c '^ public'` → 22.
- `docker compose exec postgres psql -U aiclip -d aiclip -tAc 'SELECT count(*) FROM users'` → 1 (QA user).

### Step 6: Remediate port 5432 double ownership (local machine, not committed)

1. `sudo service postgresql stop` — PID 1 is not systemd, so SysV commands are used (no `systemctl`).
2. `sudo update-rc.d postgresql disable` — prevent boot re-enable.
3. Verify native stays down: with the Docker container stopped, `pg_isready -h 127.0.0.1 -p 5432` must fail; with the container up, only `docker-proxy` listens on 5432 (`ss -ltnp | grep 5432`).

### Step 7: Update the local helper `restore-env.sh`

File: `apps/web/node_modules/.aiclip-qa/restore-env.sh` (untracked, gitignored — local change only, recorded in `evidence.md`, never committed).

- Step 2: replace the `pg_isready`-conditional `sudo service postgresql start` logic with `docker compose up -d --wait postgres` (run from the repository root).
- Remove any remaining `service postgresql start` reference.

### Step 8: Document persistence rules in `README.md`

Extend the "Local Development" section with a "Database persistence" block stating:

- `docker compose down` (never `-v`) preserves data; `docker compose down -v` and `docker volume prune` destroy it and must not be used.
- Data directory: `$HOME/.aiclip/pgdata` (override: `AICLIP_DATA_DIR`), outside the repository and outside `/var/lib/docker`.
- `POSTGRES_PASSWORD` (and `POSTGRES_USER`/`POSTGRES_DB`) are applied only on first initialization; changing them later does not rotate existing credentials — reset requires wiping the data directory.
- Docker is the single source of truth for PostgreSQL on port 5432; the host native PostgreSQL server must stay stopped and disabled; `restore-env.sh` starts the Docker service.

### Step 9: Re-run all scenarios (GREEN)

All RED checks (R1–R4) and scenarios P1–P5 plus the static checks in `test-plan.md` must now pass. P1 procedure: insert a probe row into a scratch table → `docker compose down` → `docker compose up -d --wait postgres` → probe row present → drop scratch table → table count back to 22.

### Step 10: Optional post-verification cleanup

Only after Steps 5 and 9 pass: `docker volume rm aiclip_pgdata` (the data has been migrated and verified; the volume is no longer referenced by the compose file). Record the command and output in `evidence.md`. If any verification failed, KEEP the old volume as rollback.

## Phase 3: REFACTOR — Quality without behavior change

### Step 11: Refactor and re-verify

- Re-read `docker-compose.yml` for consistent quoting/indentation and minimal comments (English only).
- Re-read the README persistence block for accuracy against the final compose file.
- Re-run all scenarios (P1–P5, R1–R4, static checks) and the governance suite: `python -m unittest discover -s tests/governance -p 'test_*.py' -v` — all green.
- Confirm no unrelated files changed (git diff limited to `docker-compose.yml`, `README.md`).

## Expected Final State

- `docker-compose.yml` — `restart: unless-stopped` on `postgres` and `minio`; bind mount `"${AICLIP_DATA_DIR:-$HOME/.aiclip/pgdata}:/var/lib/postgresql/data"`; top-level `volumes:` contains `miniodata` only; ports/env/healthchecks unchanged.
- `$HOME/.aiclip/pgdata` — contains the migrated database (22 tables, 1 QA user), owned 70:70.
- Native PostgreSQL — stopped and disabled; `restore-env.sh` starts Docker instead.
- `README.md` — persistence rules documented.
- `specs/165-docker-postgres-persistence/evidence.md` — Builder writes with RED/GREEN/REFACTOR shell-scenario sections (or the explicit `TDD: N/A — infrastructure configuration validated by deterministic shell scenarios` justification) and a `Decision:` line.
- CI green; governance suite green; no application code introduced; no secrets read or printed.

## Commits (Conventional Commits, Refs #165)

- `fix(docker): bind postgres data to home-directory bind mount` Refs #165 — compose volume change + `pgdata` volume removal + data migration notes.
- `fix(docker): add unless-stopped restart policy to postgres and minio` Refs #165 — restart keys (may be folded into the previous commit if the diff is atomic).
- `docs(readme): document docker persistence rules` Refs #165.

No commit may include `restore-env.sh` (untracked/gitignored by design) or any `.env` content.

## Verification

- RED recorded: R1–R4 fail and P3 fails against the pre-change state (with P1 honestly noted as location-based).
- GREEN recorded: R1–R4 pass; P1–P5 pass; migration verified (22 tables, 1 QA user).
- `docker compose config` resolves the bind source to `/home/goulartoliveiracarloseduardo/.aiclip/pgdata`.
- Governance suite passes; `validate_sdd_bundle` accepts the `specs/165-docker-postgres-persistence` bundle (evidence.md added later by Builder/Tester).
- English-only content confirmed (AGENTS.md §19); Conventional Commits; no unrelated changes in the diff.
