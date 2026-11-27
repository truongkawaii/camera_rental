# Camera rental engineering

Read [project overview](docs/project-overview.md), [architecture](docs/architecture.md), and the relevant entry in [feature map](docs/feature-map.md) before changing behavior. Read scoped guidance in [user-fontend/AGENTS.md](user-fontend/AGENTS.md) for any Next.js work, including when the workspace is opened at the repository root.

Use Docker for dependencies and verification. The maintained commands and coverage limits are in [verification](docs/verification.md). Choose the `implement-feature` or `verify-change` skill when relevant. Rules in [.agents/rules](.agents/rules) define architecture, coding, testing, and security constraints.

Preserve existing user changes. Do not commit, push, deploy, modify production data, run database synchronization, or run destructive database commands without explicit approval. Existing automation or another skill does not grant that approval. Do not create legacy workflows or unnecessary subagents.

Report evidence: changed behavior, commands and exit results, failures/skips, and anything unverified. Keep reusable discoveries in the existing documentation; distinguish observed behavior from proposals and unresolved requirements.
