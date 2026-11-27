---
trigger: always_on
description: "Require honest verification evidence for every change."
---
# Verification requirements

Use [verification commands and coverage](../../docs/verification.md). Run relevant regression tests for changed behavior, and run the full gate before declaring the change verified. For bug fixes, reproduce the failure and add a regression covering the actual fault where feasible. For reviews, report actionable findings with file/line evidence and describe tests run; do not imply unexecuted checks passed.

Never remove, skip, weaken, or disable failing tests to obtain a green result. Distinguish the existing optional integration-test skip in the ordinary suite from a successful integration run. Run the isolated integration command for SQL, photobooth, or authorization changes affecting its flow. Missing coverage is a limitation, not a passing check.

For UI changes, also verify the affected flow in a browser when available. Builds do not establish runtime correctness. Record exact commands, exit codes, failures, and blocked checks. Keep verification isolated from configured application databases and external services.
