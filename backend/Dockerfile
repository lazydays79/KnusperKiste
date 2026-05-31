# syntax=docker/dockerfile:1.7
#
# Three-stage build for the Knusperkiste backend.
#
#   1. build   — install all deps + compile TypeScript
#   2. deps    — fresh production-only install with hoisted linker
#                (flat node_modules, no `.pnpm` store overhead)
#   3. runtime — final OCI image (non-root, minimal)
#
# Source of truth: docs/components/backend.md §Laufzeit.
# Image published to git.k8s.risthaus.casa/risthauscasa/knusperkiste-backend.

ARG NODE_IMAGE=node:22.22.2-alpine

# ---------- build stage ---------------------------------------------------
FROM ${NODE_IMAGE} AS build

ARG SERVICE_VERSION=0.0.0

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest-11 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

COPY tsconfig.json tsconfig.build.json ./
COPY drizzle.config.ts ./
COPY src ./src
COPY drizzle ./drizzle

ENV SERVICE_VERSION=${SERVICE_VERSION}
RUN pnpm build

# ---------- deps stage ----------------------------------------------------
# Production-only install with hoisted linker → flat node_modules,
# no .pnpm virtual-store directory → significantly smaller.
FROM ${NODE_IMAGE} AS deps

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest-11 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

# Override to hoisted linker (traditional flat node_modules like npm/yarn).
RUN echo 'node-linker=hoisted' >> .npmrc \
    && pnpm install --prod --frozen-lockfile

# Strip documentation / metadata files that are never read at runtime.
RUN find /app/node_modules -type f \( -name '*.md' -o -name 'CHANGELOG' -o -name 'CHANGELOG.md' -o -name 'LICENSE' -o -name 'LICENSE.md' \) -delete 2>/dev/null; true

# ---------- runtime stage -------------------------------------------------
FROM ${NODE_IMAGE} AS runtime

ARG SERVICE_VERSION=0.0.0
ENV NODE_ENV=production \
    KK_HOST=0.0.0.0 \
    KK_PORT=3000 \
    npm_package_version=${SERVICE_VERSION}

WORKDIR /app

COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=deps --chown=node:node /app/package.json ./package.json

USER node

EXPOSE 3000

# No HEALTHCHECK — Kubernetes probes the container via /livez and
# /readyz. See backend.md §Healthcheck.
CMD ["node", "dist/server.js"]
