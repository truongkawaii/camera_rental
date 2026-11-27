---
name: verify-change
description: "Verifies repository changes or investigates failing checks using isolated Docker typecheck, lint, regression tests, integration tests, and builds, and reports coverage limits."
---
# Verify a change

Paths below are relative to the repository root.

1. Inspect git status and diff; preserve unrelated changes. Read docs/verification.md for maintained commands, prerequisites, and exclusions. Map changed files and acceptance criteria to relevant backend tests and affected UIs.
2. Run focused checks first (for example sh scripts/verify.sh test). Reproduce a reported bug before attributing its cause. For photobooth SQL or access changes run sh scripts/verify.sh integration; this provisions a disposable database and exercises the existing test without editing its local-only guard.
3. Run sh scripts/verify.sh all. It executes every group and returns failure if any group fails. Ordinary tests include an optional skipped DB test; disclose that skip and use the integration command to obtain real DB evidence.
4. Investigate failures by distinguishing changed-code faults, existing baseline faults, and environmental blockers. Never weaken a test or rule to hide a failure. Re-run the affected checks after fixes.
5. Verify relevant browser flows and startup against an explicitly disposable environment if runtime acceptance requires them. Never use production sync, seed/reconciliation scripts, deploy workflows, or real credentials for verification.
6. Report commands, exit results, test counts/skips, remaining failures, coverage gaps, and unverified runtime behavior. Do not call this a production readiness certification. Record reusable findings in existing docs rather than growing skill instructions for one incident.
