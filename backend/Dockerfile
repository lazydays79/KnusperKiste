# syntax=docker/dockerfile:1.7
#
# Multi-stage build for the Knusperkiste backend.
#
# Source of truth: docs/components/backend.md §Laufzeit. Both stages
# share the same node:22-alpine base to avoid libc drift, the runtime
# image is non-root, ships only what is strictly needed (compiled JS,
# Drizzle migrations, prod dependencies) and exposes the documented
# port via the KK_PORT env var (default 3000).
#
# Image is published to git.k8s.risthaus.casa/risthauscasa/knusperkiste-backend
# by the Woodpecker workflow.

ARG NODE_IMAGE=node:22-alpine

# ---------- build stage ---------------------------------------------------
FROM ${NODE_IMAGE} AS build

ARG SERVICE_VERSION=0.0.0

WORKDIR /app

# Tooling needed for native deps (none expected, but keep room for future
# additions like `node-gyp`).
RUN apk add --no-cache --virtual .build-deps python3 make g++ \
    && corepack enable \
    && corepack prepare pnpm@latest-11 --activate

# Install dependencies first so the layer is cached when only sources
# change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

# Copy the rest of the source tree, then run the documented quality
# gates and finally the build.
COPY tsconfig.json tsconfig.build.json eslint.config.js .prettierrc.json .prettierignore ./
COPY drizzle.config.ts ./
COPY src ./src
COPY drizzle ./drizzle

ENV SERVICE_VERSION=${SERVICE_VERSION}
RUN pnpm typecheck \
    && pnpm lint \
    && pnpm build

# Drop dev dependencies from the build directory before copying into
# the runtime stage. `pnpm prune --prod` re-resolves the dependency
# tree using only production dependencies.
RUN pnpm prune --prod \
    && pnpm store prune \
    && apk del .build-deps

# ---------- runtime stage -------------------------------------------------
FROM ${NODE_IMAGE} AS runtime

ARG SERVICE_VERSION=0.0.0
ENV NODE_ENV=production \
    KK_HOST=0.0.0.0 \
    KK_PORT=3000 \
    npm_package_version=${SERVICE_VERSION}

WORKDIR /app

# The base image already ships a non-privileged `node` user (UID 1000).
# We reuse it instead of creating a custom one — backend.md §User &
# Dateisystem mandates non-root, the Helm chart additionally enforces
# `runAsNonRoot: true`.
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/pnpm-lock.yaml ./pnpm-lock.yaml

USER node

EXPOSE 3000

# No HEALTHCHECK — Kubernetes probes the container via /livez and
# /readyz. See backend.md §Healthcheck.
CMD ["node", "dist/server.js"]
