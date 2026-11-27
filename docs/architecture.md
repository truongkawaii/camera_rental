# Architecture

## Observed structure

Admin browser → shared Axios client (`frontend/src/api/client.js`) → Express routes (`backend/app.js`, `backend/routes/`) → PostgreSQL (`backend/utils/db.js`). The admin AuthContext manages browser authentication state; the client sends a bearer token and optional X-Active-Role.

Public Next.js App Router (`user-fontend/src/app/page.tsx`) renders component sections. ProductSection fetches popular equipment on the server using API_URL/NEXT_PUBLIC_API_URL configuration and handles unavailable data. There is no demonstrated public checkout or booking persistence. Keep credentials in server-only variables.

Backend route files own request validation, authorization and much SQL/business logic. Shared commission/revenue/access calculations live in backend/services; middleware owns JWT/role/blacklist/photobooth access checks, logging and central errors. There is no enforced controller/repository layer. backend/utils/imageService.js and database image helpers support image processing/Cloudinary persistence.

PostgreSQL is shared by camera and photobooth modules; photobooth tables use pb_ prefixes and dedicated route groups. Three photobooth routers share `/api/photobooth`: inspect mount order when adding endpoints. Preserve separate accounting flows.

## Data lifecycle and operational invariants

backend/schema.sql is startup SQL, not a versioned migration history. backend/utils/db.js also contains initialization and compatibility changes and auto-initializes unless DB_AUTO_INIT=false. backend/server.js independently executes schema.sql on startup and logs migration failures without aborting startup. DB_AUTO_INIT=false alone does not make server.js safe against a real database.

Commission snapshots, sales tiers and locked payroll behavior span rental routes, payroll routes and commissionService. Regression tests specify current and previous Vietnam month handling. Many entities use audit and soft-delete fields; inspect each table/query rather than assuming uniform behavior.

## Decisions for maintenance

- Preserve the three existing applications and HTTP API boundary; no speculative shared framework or service split.
- Extend existing service helpers when business logic is reused; avoid unrelated route-layer rewrites.
- Verify in separate containers with no application configuration, mounted data or external network during checks. Existing production Dockerfiles remain unchanged.
- New data changes must account for both startup paths; a versioned migration strategy remains a decision requiring requirements and rollout design.

These are maintenance constraints grounded in current implementation, not claims of automated import-boundary enforcement. ESLint provides baseline correctness and Next.js rules; architecture review remains necessary.

## Security and operational risks

JWT verification has a fallback secret, and Compose has development credential defaults. Explicit production secret validation is needed. CORS accepts broad IP/localhost origins. PostgreSQL SSL configuration can disable certificate verification. The API accepts large JSON payloads; upload/resource limits require a separate review.

Customer records, identity images and financial data require server-side role, branch, ownership and photobooth access checks. Investors have read-only middleware restrictions; active role changes affect authorization. Browser tokens are in localStorage, so XSS prevention matters.

The self-hosted deploy workflow automatically deploys pushes to main/master without verification and performs destructive checkout/image cleanup operations on its server. This setup does not modify or execute that workflow. Define production verification gates, secret rotation, backup retention, restore checks and migration policy before calling the environment production-ready.

## Rental cancellation approval (2026-11-27)

Non-admin rental cancellation is a request, not a new rental status. `rental_cancellation_requests` retains each request's reason, requester, original rental status, timestamps, decision, reviewer and optional review note. A partial unique index allows only one pending request per rental. Pending requests leave rental status, price, payment values and equipment reservations unchanged. Admin approval applies the cancellation; rejection leaves the rental unchanged and permits a new request. Prior decisions remain in history.

Permissions use the existing active-role helper: camera_manager may request, saler may request only for their assigned sale order (user_id), and driver only for their assigned handover (handover_user_id). Investor remains read-only. Admin can cancel directly without a reason, or approve/reject pending requests. An admin account switched to a staff role follows staff restrictions. Admin direct cancellation also resolves a pending request as approved, preserving its original reason and requester.

Rental cancellation service locks the rental before locking its pending request. Approval changes, history and activity log insertion share one transaction; audit failure rolls back cancellation. Request IDs prevent stale review dialogs from approving a replacement request. Generic rental PUT, normal status PATCH and admin DELETE also lock the rental. Non-admin PUT/PATCH cannot reopen an already cancelled order, including stale submissions that waited behind an admin approval. Non-admin PUT cannot transition to cancelled; dedicated POST and legacy status PATCH require a reason and create a pending request. Admin PUT cancellation remains supported and records its decision in the same transaction. Completed-order cancellations retain event timestamps and reuse existing sales-tier recalculation behavior.

The admin queue is global, paginated (20 per page), and admin-only. Rental lists/details include the latest cancellation request; authorized operators can inspect the latest 100 history entries per rental. Access checks run on the backend, irrespective of hidden UI actions. No new roles or investor write permissions were introduced.

Schema creation is additive and idempotent in both schema.sql and utils/db.js via utils/rentalCancellationSchema.js. No existing rental data is backfilled or reclassified. For rollout, back up the database and apply the reviewed additive DDL explicitly. Production release cancellation-20261127T161806Z was deployed on 2026-11-27 after successful backup restoration and PostgreSQL 17 integration tests. Roll back application code if necessary and retain the history table for audit; dropping it loses evidence. Older backend code does not enforce approval, so do not mix old and new API instances during rollout.

Controlled production releases set both DB_AUTO_INIT=false (utils/db.js) and DB_SCHEMA_AUTO_MIGRATE=false (server.js). The server flag skips schema.sql while preserving the default behavior for existing development setups. Do not start a controlled release without both flags: startup initialization includes existing backfills and compatibility changes unrelated to the release. The cancellation rollout explicitly created only its table/indexes and verified all 45 existing public tables (189,850 rows) by before/after content hashes within the migration transaction; database and backup containers were not recreated.
