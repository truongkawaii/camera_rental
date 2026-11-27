---
trigger: glob
globs: "backend/**/*.js, frontend/**/*.js, frontend/**/*.jsx, user-fontend/**/*.ts, user-fontend/**/*.tsx, verification/*.mjs"
description: "Follow each application's existing module, UI, and API conventions."
---
# Coding standards

Backend uses CommonJS and async Express handlers with parameterized PostgreSQL queries. Admin uses ES modules, React functional components, Tailwind 3, and the shared frontend/src/api/client.js Axios client. Public UI uses TypeScript, Next.js App Router, and Tailwind 4. Keep these toolchains independent.

Follow neighboring formatting and naming; avoid unrelated rewrites. Validate request inputs on the server and propagate errors using existing response/error patterns. Release checked-out PostgreSQL clients in finally blocks and use one client for a transaction.

Preserve Vietnamese UI copy and existing date/currency formatters. Handle loading, empty, permission-denied, and error states for changed UI flows. Never put server secrets in browser bundles or public environment variables.
