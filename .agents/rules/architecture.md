---
trigger: always_on
description: "Preserve the three application boundaries and database ownership."
---
# Architecture constraints

Use [architecture](../../docs/architecture.md) as the source of current boundaries. Keep PostgreSQL and Cloudinary access in the Express backend. Frontends communicate through HTTP, never import backend runtime modules or secrets.

Extend existing route, middleware, service, and client patterns. Existing routes contain SQL and business logic; do not invent a mandatory controller/repository layer. Extract reusable business logic into backend/services when the change warrants it.

Preserve role, active-role, branch, ownership, and photobooth access semantics. Keep photobooth finance separate from camera rental accounting. Preserve commission snapshots, payroll locks, and Vietnam month/date behavior; validate changes with the relevant regression tests.

Treat schema/startup initialization changes as data-affecting work. Inspect both backend/schema.sql and backend/utils/db.js and explain compatibility and rollback implications before changing them. Record new architectural decisions in docs/architecture.md with rationale and status.
