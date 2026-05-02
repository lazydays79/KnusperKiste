#!/usr/bin/env bash
# dev-start.sh — Start MariaDB (Podman), Backend and Frontend in dev mode.
#
# Prerequisites: podman, pnpm, Node.js 22
#
# The Vite dev server (frontend) proxies /api to http://localhost:3000,
# so no extra API-URL configuration is needed.

set -euo pipefail

DB_CONTAINER="knusperkiste-db"
DB_PORT=3306
DB_NAME="knusperkiste"
DB_USER="knusperkiste"
DB_PASSWORD="knusperpass"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# ── colours ────────────────────────────────────────────────────────────────
info()  { printf '\033[1;32m[dev-start]\033[0m %s\n' "$*"; }
error() { printf '\033[1;31m[dev-start]\033[0m %s\n' "$*" >&2; }

# ── cleanup on exit ───────────────────────────────────────────────────────
cleanup() {
  info "stopping services…"
  # Kill child processes (backend + frontend)
  if [[ -n "${BACKEND_PID:-}" ]]; then kill "$BACKEND_PID" 2>/dev/null || true; fi
  if [[ -n "${FRONTEND_PID:-}" ]]; then kill "$FRONTEND_PID" 2>/dev/null || true; fi
  # Stop and remove the db container (only if this script started it)
  if [[ "${DB_STARTED_BY_US:-}" == "true" ]]; then
    podman stop "$DB_CONTAINER" >/dev/null 2>&1 || true
    podman rm "$DB_CONTAINER" >/dev/null 2>&1 || true
  fi
  info "stopped."
}

trap cleanup EXIT INT TERM

# ── MariaDB ───────────────────────────────────────────────────────────────
if podman container exists "$DB_CONTAINER" 2>/dev/null; then
  state=$(podman inspect --format '{{.State.Status}}' "$DB_CONTAINER" 2>/dev/null || echo "unknown")
  if [[ "$state" == "running" ]]; then
    info "MariaDB container '$DB_CONTAINER' is already running."
  else
    info "starting existing MariaDB container '$DB_CONTAINER'…"
    podman start "$DB_CONTAINER"
  fi
else
  info "creating and starting MariaDB container…"
  podman run -d \
    --name "$DB_CONTAINER" \
    -e MYSQL_ROOT_PASSWORD=root \
    -e MYSQL_DATABASE="$DB_NAME" \
    -e MYSQL_USER="$DB_USER" \
    -e MYSQL_PASSWORD="$DB_PASSWORD" \
    -p "${DB_PORT}:${DB_PORT}" \
    mariadb:11
  DB_STARTED_BY_US=true
fi

# Wait for MariaDB to become ready
info "waiting for MariaDB…"
for i in $(seq 1 60); do
  if podman exec "$DB_CONTAINER" mariadb -u "$DB_USER" -p"$DB_PASSWORD" -e 'SELECT 1' "$DB_NAME" >/dev/null 2>&1; then
    info "MariaDB is ready."
    break
  fi
  if [[ "$i" -eq 60 ]]; then
    error "MariaDB did not become ready within 60s."
    exit 1
  fi
  sleep 1
done

# ── Backend .env ──────────────────────────────────────────────────────────
ENV_FILE="$SCRIPT_DIR/backend/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  info "creating backend/.env from .env.example…"
  cp "$SCRIPT_DIR/backend/.env.example" "$ENV_FILE"
fi

# ── Backend ───────────────────────────────────────────────────────────────
info "starting backend…"
export KK_DB_HOST=127.0.0.1
export KK_DB_PORT="$DB_PORT"
export KK_DB_NAME="$DB_NAME"
export KK_DB_USER="$DB_USER"
export KK_DB_PASSWORD="$DB_PASSWORD"
export NODE_ENV=development

(
  cd "$SCRIPT_DIR/backend"
  exec pnpm dev
) &
BACKEND_PID=$!

# Wait for backend /readyz
info "waiting for backend…"
for i in $(seq 1 60); do
  if curl -sf http://localhost:3000/readyz >/dev/null 2>&1; then
    info "backend is ready at http://localhost:3000"
    break
  fi
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    error "backend process exited prematurely."
    exit 1
  fi
  if [[ "$i" -eq 60 ]]; then
    error "backend did not become ready within 60s."
    exit 1
  fi
  sleep 1
done

# ── Frontend ──────────────────────────────────────────────────────────────
info "starting frontend…"
(
  cd "$SCRIPT_DIR/frontend"
  exec pnpm dev
) &
FRONTEND_PID=$!

info "frontend is starting at http://localhost:5173"
info ""
info "Press Ctrl+C to stop all services."

# Wait for either child to exit
wait
