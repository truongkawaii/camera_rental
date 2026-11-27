---
trigger: always_on
description: "Protect customer data, credentials, financial authorization, and production resources."
---
# Security constraints

Read [security risks](../../docs/architecture.md#security-and-operational-risks) when changing authentication, authorization, uploads, database queries, or infrastructure.

Check authorization on the server, including branch/ownership constraints and read-only investor behavior. UI hiding is not access control. Parameterize SQL values and allowlist any interpolated identifiers or sort expressions. Do not log passwords, JWTs, credential URLs, customer identity documents, or sensitive payloads.

Keep credentials in ignored local configuration or platform secrets. Do not copy .env, backups, certificates, or production records into verification images. Do not call production sync, reconciliation, seed, restore, or migration scripts as verification. A successful /api/health response only proves HTTP liveness.

Flag existing insecure defaults when relevant; do not silently broaden access or weaken validation to make checks pass.
