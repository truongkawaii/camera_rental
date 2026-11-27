FROM node:22-alpine
WORKDIR /workspace/backend
COPY backend/package*.json ./
RUN npm ci
WORKDIR /workspace/frontend
COPY frontend/package*.json ./
RUN npm ci --legacy-peer-deps
WORKDIR /workspace/user-fontend
COPY user-fontend/package*.json ./
RUN npm ci
WORKDIR /workspace
COPY backend/app.js backend/server.js backend/schema.sql ./backend/
COPY backend/routes ./backend/routes
COPY backend/services ./backend/services
COPY backend/middleware ./backend/middleware
COPY backend/utils ./backend/utils
COPY backend/test ./backend/test
COPY frontend/src ./frontend/src
COPY frontend/public ./frontend/public
COPY frontend/index.html frontend/*.js ./frontend/
COPY user-fontend/src ./user-fontend/src
COPY user-fontend/public ./user-fontend/public
COPY user-fontend/*.ts user-fontend/*.mjs user-fontend/tsconfig.json user-fontend/AGENTS.md ./user-fontend/
COPY verification ./verification
ENV NEXT_TELEMETRY_DISABLED=1 DB_AUTO_INIT=false NODE_ENV=test JWT_SECRET=isolated-verification-only
ENTRYPOINT ["node", "verification/run.mjs"]
