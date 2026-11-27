---
name: implement-feature
description: "Implements camera rental repository features across the Express API, React admin, or Next.js public UI with scoped acceptance criteria and verification."
---
# Implement a feature

Paths below are relative to the repository root.

1. Read AGENTS.md, docs/project-overview.md, docs/architecture.md, and relevant docs/feature-map.md entries. Read applicable rules and scoped Next.js guidance. Inspect actual route/client/component/test code before planning.
2. State observable acceptance criteria, affected applications, permissions, data changes, and relevant verification. Ask only for requirements that materially block correct behavior; identify assumptions explicitly.
3. Make the smallest coherent change using existing boundaries. Include regression coverage for business logic and access control; inspect schema.sql and utils/db.js together for database changes. Do not run migrations against the configured application database.
4. Follow verify-change using docs/verification.md. Resolve introduced failures without hiding existing failures. For a UI change exercise the affected browser flow when available.
5. Update feature-map for delivered functionality and architecture documentation for real decisions. Report changed behavior, evidence, unresolved requirements, and operational risks. Stop at a reviewable working-tree change unless further actions are authorized.
