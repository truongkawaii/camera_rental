# Project overview

Observed from source and lockfiles on 2026-11-13. This is a camera rental operations system with a separate photobooth business module and a public equipment storefront.

| Application | Source | Stack | Responsibility |
| --- | --- | --- | --- |
| API | `backend/` | CommonJS Node, Express 4, pg, JWT, bcryptjs, Cloudinary, sharp | Authorization, operational data, accounting and uploads |
| Admin | `frontend/` | React 18, Vite 5, React Router 6, Tailwind 3, Axios | Staff operations, reporting and photobooth workflows |
| Public | `user-fontend/` | Next.js 16.2.7, React 19.2.4, strict TypeScript, Tailwind 4 | Marketing page and popular-equipment display |

The misspelled `user-fontend` directory is the existing path. Each application owns its package.json and package-lock.json; there is no workspace package manager or shared runtime package. Normal development and verification use Docker, without installing dependencies on the host.

Root docker-compose.yml defines PostgreSQL 16, API, Nginx admin, Next.js UI, and pgAdmin. Default local endpoints are admin :3000, public :3001, API :5000 and database 127.0.0.1:5433. Values may be overridden. Production also has deploy/ configuration and a self-hosted deployment workflow; do not run it during verification.

Start local development with `docker compose up --build` only after reviewing local configuration: API startup can initialize and migrate its selected database. For verification use the separate [isolated commands](verification.md).

Read [architecture](architecture.md), [existing feature map](feature-map.md), and [audit and validation report](engineering-audit.md). The existing [photobooth plan](photobooth-plan.md) is planning material; implementation claims must be checked against source.
