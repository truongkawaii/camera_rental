# Verification

Run from the repository root with Docker Engine/Desktop running. No host npm installation is needed. Initial builds require registry access. The dedicated Dockerfile uses locked `npm ci`; admin retains its existing legacy-peer-deps resolution. The image contains only allowlisted application source and dependencies, never .env, backups or production data. Containers write build artifacts internally and are removed after each run.

| Command | Scope |
| --- | --- |
| `sh scripts/verify.sh all` | Typecheck, both lint configurations, ordinary backend tests, both UI production builds; nonzero if any group fails |
| `sh scripts/verify.sh typecheck` | Next.js route type generation then strict `tsc --noEmit` |
| `sh scripts/verify.sh lint` | Baseline JS/JSX correctness for backend/admin/verification; existing Next.js ESLint configuration for public UI |
| `sh scripts/verify.sh test` | Existing backend node:test suite, including mocked API regressions |
| `sh scripts/verify.sh integration` | Photobooth and rental cancellation PostgreSQL integration suites against a new temporary PostgreSQL 16 instance |
| `sh scripts/verify.sh build` | Vite and Next.js builds |

Each command builds/reuses camera-rental-verification. Normal checks use `--network none`, DB_AUTO_INIT=false and a test-only JWT secret. Integration creates a uniquely named PostgreSQL container with tmpfs storage, no host ports, port 55439 inside its network namespace, and executes schema.sql with ON_ERROR_STOP. The test container shares only that namespace. Cleanup removes that temporary database container, including anonymous volumes, on exit. No Compose project or existing database volume is used.

The ordinary suite has two optional DB test skips (photobooth and rental cancellation) when PB_TEST_DATABASE_URL is absent. A pass with that skip is not an integration pass. `integration` requires its URL and never silently skips for missing configuration. `all` intentionally excludes integration; run both commands for full existing coverage.

Limitations: backend/admin are JavaScript without semantic typechecking; lint is baseline correctness rather than a full stylistic or security audit. Backend has no compile/build stage; tests exercise module loading. There are no automated admin/public browser tests. Production Dockerfile image construction and deployment smoke tests remain separate checks. A successful build does not prove database readiness, login, image upload, or storefront API connectivity.

## Antigravity discovery

Open the repository root as the workspace. In the Antigravity Customizations panel confirm root AGENTS.md, four rules, and implement-feature/verify-change skills. In CLI `/skills` lists skills; `/skills reload` refreshes them. Run verify-change on a small change and inspect its reported commands. Also inspect personal/global customizations for conflicting instructions. Root guidance explicitly routes Next.js work to user-fontend/AGENTS.md because nested rules may not be discovered from a root workspace.

Configuration follows official [rules](https://antigravity.google/docs/rules/), [skills](https://antigravity.google/docs/skills), and [discovery](https://antigravity.google/docs/customization-discovery/) documentation. Rules use supported trigger values and skills use name/description YAML metadata. Static checks do not establish actual runtime discovery. See [recorded results](engineering-audit.md) for what was actually verified.

## Rental cancellation verification

`sh scripts/verify.sh integration` runs the photobooth test and rentalCancellationIntegration.test.js sequentially to prevent shared disposable-database fixture races. The cancellation suite initializes the existing runtime schema as well as testing idempotent cancellation DDL, because rental_items and other runtime migrations are not all present in schema.sql. Initialization occurs only after asserting the dedicated local test host, port and database name.

Cancellation coverage includes mandatory/length-checked reasons, unchanged status/payment/reservation before approval, allowed roles and assigned-order access, investor/unknown-role denial, admin-only review and queue, rejection/resubmission, direct admin cancellation without reason, legacy PATCH/PUT bypass prevention, active-role switching, duplicate/concurrent requests, stale/concurrent decisions, completed-order handling, and rollback of cancellation/history when audit insertion fails.

2026-11-27 validation: ordinary backend suite passed (18 passed, 2 optional DB skips); separate PostgreSQL integration passed (9 tests including nested cases, 0 skipped). Full gate: Next.js typecheck passed; baseline lint passed with 8 existing warnings and public lint passed with 11 existing warnings; backend tests passed; public build passed. Admin JavaScript compiled, but the production PWA build still failed on the existing Workbox 2 MiB precache limit (current bundle about 2.4 MB), so the all gate remains nonzero. No build/test limit was weakened. Browser runtime discovery returned "No browser is available" and an empty browser list, so interactive/visual UI acceptance remains unverified. Temporary PostgreSQL containers were confirmed removed. No production schema or records were changed. These results do not supersede the historical engineering-audit.md snapshot from 2026-11-13.

## Production release verification (2026-11-27)

Release `cancellation-20261127T161806Z` resolved the existing admin PWA build failure by splitting application and dependency bundles using Rollup manualChunks. Each JavaScript bundle is below Workbox's unchanged 2 MiB limit; service worker precache generation passed. `sh scripts/verify.sh all` now exits 0: Next.js typecheck, both lint configurations (19 existing warnings), 18 ordinary backend tests (2 explicit optional integration skips), and both production UI builds passed.

Production-compatible images were also built/tested with the existing Node 20 runtime. PostgreSQL 17 integration passed (9 tests, 0 skips), and a fresh full production backup was actually restored into a separate container without network/host ports. A startup smoke test with an unreachable database confirmed both automatic schema initialization paths were disabled. Migration verified all 45 existing tables/189,850 rows unchanged within the transaction, then added only cancellation approval schema. Database container startup time remained 2026-07-18T04:10:55Z.

After deployment, read-only checks passed through production HTTPS: API health, new frontend assets and service worker, authenticated rental list and admin queue (200), anonymous queue denial (401), and denial when an admin account selects the staff role (403). No rental cancellation or other write was performed as a production smoke test. Temporary restore/test containers were removed. Interactive browser acceptance remains unverified because no browser was connected.
