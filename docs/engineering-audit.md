# Engineering audit and validation

Audit date: 2026-11-13. Source-based observations; no production access, deployment, commits or pushes performed.

## Repository analysis

Three independent application packages exist: Express/CommonJS API, React/Vite admin, and Next.js/TypeScript public UI. Existing node:test files cover commission calculation, payroll overrides, rental commission permissions/handover, cost branch access, photobooth operations and schedules. Several tests mock database methods. One photobooth integration test uses actual PostgreSQL and is optional in the ordinary suite. Root test.js is a small role-filter demonstration, not a regression suite.

Architecture uses route-owned SQL plus selected shared services, middleware authorization, a shared admin Axios client, and a server-rendered public equipment fetch. No controller/repository framework or browser test framework was inferred. Schema initialization exists in two startup paths. See [architecture](architecture.md) and [feature map](feature-map.md).

README had stale npm script examples and incorrect PostgreSQL version/host port; those were corrected. Existing user-fontend/AGENTS.md was retained and referenced explicitly from root guidance. The pre-existing deletion of .agents/rules/camera-rental.md was preserved. Existing deployment configuration and production Dockerfiles were not changed.

## Final guidance structure

```text
AGENTS.md
.agents/
  rules/
    architecture.md       always_on
    coding-standards.md   glob
    testing.md            always_on
    security.md           always_on
  skills/
    implement-feature/SKILL.md
    verify-change/SKILL.md
user-fontend/AGENTS.md    existing, retained
```

No legacy workflows or subagents were added. Dedicated fix-bug/code-review skills are deferred: current implement/verify skills and testing rules cover reproduction, regression evidence and review reporting; expand only when actual repeated tasks demonstrate a distinct workflow.

## Created or modified files

- Root AGENTS.md and the six rules/skills files listed above.
- docs/project-overview.md, docs/architecture.md, docs/feature-map.md, docs/verification.md and this audit report.
- scripts/verify.sh: isolated Docker verification and disposable integration database lifecycle.
- verification/Dockerfile and verification/Dockerfile.dockerignore: locked dependency installs and allowlisted build context/source copies.
- verification/run.mjs: verification groups with aggregate nonzero exit on failure.
- verification/eslint.config.mjs: baseline backend/admin JS/JSX correctness, using the existing public app ESLint and hooks plugin installation; it does not enable a new React hooks policy for the admin.
- user-fontend/package.json: adds `typecheck` (`next typegen && tsc --noEmit`); dependencies and lockfiles unchanged.
- .github/workflows/verify.yml: pull-request/manual verification on a hosted runner; read-only repository permission, no deployment. Actual GitHub execution is unverified. This does not gate the existing deployment job or configure branch protection.
- README.md: corrected commands/version/port and links to maintained engineering docs.

## Executed verification

| Check | Result |
| --- | --- |
| `sh scripts/verify.sh all` | Exit 1: existing admin PWA build failure; other groups completed |
| Next.js typecheck | Passed, including route type generation |
| Baseline backend/admin/verification ESLint | Passed, 0 errors, 8 unused-disable warnings |
| Existing public ESLint | Passed, 0 errors, 11 image-element warnings |
| Backend tests | 18 total, 17 passed, 0 failed, 1 pre-existing optional integration skip |
| Admin production build | Failed at Workbox precache generation: emitted JS bundle roughly 2.38 MB exceeds 2 MiB default |
| Public Next.js production build | Passed, compiled and generated routes |
| `sh scripts/verify.sh integration` | Exit 0: 1 passed, 0 skipped, actual PostgreSQL 16 with schema.sql applied using ON_ERROR_STOP |
| Temporary DB cleanup | Confirmed no camera-rental-verification-db containers remain |
| Shell syntax and whitespace | `sh -n scripts/verify.sh` and `git diff --check` passed |
| Rule and skill metadata | Parsed using existing js-yaml installation; four valid rule triggers/descriptions, glob string, rule size below 24 KB; both skill names match folders with descriptions |
| Local Markdown references | Checked targets in new guidance/docs and README |

The first harness run exposed missing tsconfig.json copying and missing registration for an existing react-hooks suppression comment. Those harness defects were corrected and the full gate rerun; the admin application/configuration was unchanged. No failing test, build check or lint rule was disabled to obtain a pass.

Installation audit summaries reported 7 backend vulnerabilities (including 1 critical), 19 admin vulnerabilities, and 18 public app vulnerabilities (including 1 critical). These are npm installation reports, not a reachability/security assessment; no blanket audit fix was applied.

## Unverified or incomplete requirements

Antigravity applications are installed, but neither agy nor antigravity is on PATH. The local app inspection attempt returned "Computer Use permissions are not granted". Actual Customizations discovery, global-rule conflicts, and autonomous skill activation were therefore not verified. Follow the [discovery instructions](verification.md#antigravity-discovery). Static compatibility was checked against official [rules](https://antigravity.google/docs/rules/), [skills](https://antigravity.google/docs/skills), and [discovery](https://antigravity.google/docs/customization-discovery/) documentation.

The bundled skill validator could not run because host Python lacks PyYAML; the existing Node js-yaml parser was used instead. No host dependency installation was performed.

Full browser acceptance (login, equipment/rental screens, public catalog connectivity, uploads, PWA offline/update behavior), production image construction, and real startup/migration readiness remain unverified. Real HTTP/database photobooth regression coverage passed, but this does not establish all application behavior. Backend/admin have no semantic typecheck, and neither UI has an automated browser suite. Verification uses Node 22; backend/admin production Dockerfiles still use Node 20, so exact runtime parity is not established.

There is no comprehensive product acceptance specification, documented full role/branch matrix, versioned migration/rollback policy, or approved CI/deployment/branch-protection policy. Existing secret defaults, startup schema mutation and ungated self-hosted deployments prevent a production-readiness claim. Architecture rules guide agents; they do not constitute full mechanical dependency-boundary enforcement.

## Recommended next implementation steps

1. Resolve the existing admin bundle/precache failure through measured route/dependency splitting and verify offline/update behavior; retain the Workbox failure until addressed deliberately.
2. Triage dependency advisories and remove production credential fallbacks with explicit deployment configuration and compatibility checks.
3. Confirm Antigravity discovery and skill invocation in its Customizations panel; review global instructions for conflicts.
4. Define role/branch acceptance cases and add targeted browser/API regressions for critical rental, payroll and public catalog flows.
5. Agree on migration ownership, startup failure behavior, rollback/backup checks and runtime parity; then design gated deployment and branch protection separately with approval.
