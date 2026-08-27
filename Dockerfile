# syntax=docker/dockerfile:1

# ---- build: compile the backend and bundle the frontend ----
# Runs on the builder's native arch ($BUILDPLATFORM): the outputs are plain
# JS, and native tools like esbuild crash under cross-arch emulation.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
RUN npm ci
COPY . .
RUN npm run build

# ---- runtime: node + chromium (brochure PDF rendering) ----
FROM node:22-bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-liberation \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    PDF_CHROME_PATH=/usr/bin/chromium \
    FRONTEND_DIST=/app/apps/frontend/dist

WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
RUN npm ci --omit=dev
COPY --from=build /app/apps/backend/dist apps/backend/dist
COPY --from=build /app/apps/frontend/dist apps/frontend/dist

# The backend resolves data/uploads (and its .env fallback) from its cwd.
WORKDIR /app/apps/backend
EXPOSE 3001
CMD ["node", "dist/src/main.js"]
