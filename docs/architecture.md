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
