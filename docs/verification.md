# Verification

Run from the repository root with Docker Engine/Desktop running. No host npm installation is needed. Initial builds require registry access. The dedicated Dockerfile uses locked `npm ci`; admin retains its existing legacy-peer-deps resolution. The image contains only allowlisted application source and dependencies, never .env, backups or production data. Containers write build artifacts internally and are removed after each run.

| Command | Scope |
| --- | --- |
| `sh scripts/verify.sh all` | Typecheck, both lint configurations, ordinary backend tests, both UI production builds; nonzero if any group fails |
| `sh scripts/verify.sh typecheck` | Next.js route type generation then strict `tsc --noEmit` |
| `sh scripts/verify.sh lint` | Baseline JS/JSX correctness for backend/admin/verification; existing Next.js ESLint configuration for public UI |
| `sh scripts/verify.sh test` | Existing backend node:test suite, including mocked API regressions |
| `sh scripts/verify.sh integration` | Existing photobooth PostgreSQL integration test against a new temporary PostgreSQL 16 instance |
| `sh scripts/verify.sh build` | Vite and Next.js builds |

Each command builds/reuses camera-rental-verification. Normal checks use `--network none`, DB_AUTO_INIT=false and a test-only JWT secret. Integration creates a uniquely named PostgreSQL container with tmpfs storage, no host ports, port 55439 inside its network namespace, and executes schema.sql with ON_ERROR_STOP. The test container shares only that namespace. Cleanup removes that temporary database container, including anonymous volumes, on exit. No Compose project or existing database volume is used.

The ordinary suite has one pre-existing optional DB test skip when PB_TEST_DATABASE_URL is absent. A pass with that skip is not an integration pass. `integration` requires its URL and never silently skips for missing configuration. `all` intentionally excludes integration; run both commands for full existing coverage.

Limitations: backend/admin are JavaScript without semantic typechecking; lint is baseline correctness rather than a full stylistic or security audit. Backend has no compile/build stage; tests exercise module loading. There are no automated admin/public browser tests. Production Dockerfile image construction and deployment smoke tests remain separate checks. A successful build does not prove database readiness, login, image upload, or storefront API connectivity.

## Antigravity discovery

Open the repository root as the workspace. In the Antigravity Customizations panel confirm root AGENTS.md, four rules, and implement-feature/verify-change skills. In CLI `/skills` lists skills; `/skills reload` refreshes them. Run verify-change on a small change and inspect its reported commands. Also inspect personal/global customizations for conflicting instructions. Root guidance explicitly routes Next.js work to user-fontend/AGENTS.md because nested rules may not be discovered from a root workspace.

Configuration follows official [rules](https://antigravity.google/docs/rules/), [skills](https://antigravity.google/docs/skills), and [discovery](https://antigravity.google/docs/customization-discovery/) documentation. Rules use supported trigger values and skills use name/description YAML metadata. Static checks do not establish actual runtime discovery. See [recorded results](engineering-audit.md) for what was actually verified.
