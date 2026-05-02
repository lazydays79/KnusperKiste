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
    if command -v podman &>/dev/null; then
      podman stop "$DB_CONTAINER" >/dev/null 2>&1 || true
      podman rm "$DB_CONTAINER" >/dev/null 2>&1 || true
    fi
  fi
  info "stopped."
}

trap cleanup EXIT INT TERM

# ── MariaDB ───────────────────────────────────────────────────────────────
# Determine DB host: use KK_DB_HOST if set, otherwise detect environment
DB_HOST="${KK_DB_HOST:-127.0.0.1}"
# In devcontainer, default to 'db' hostname if KK_DB_HOST not explicitly set
if [[ -z "${KK_DB_HOST:-}" && -n "${REMOTE_CONTAINERS:-}" ]]; then
  DB_HOST="db"
fi

# Check if DB is already reachable
if mariadb -u "$DB_USER" -p"$DB_PASSWORD" -h "$DB_HOST" -P "$DB_PORT" -e 'SELECT 1' "$DB_NAME" >/dev/null 2>&1; then
  info "MariaDB is already running and reachable at $DB_HOST."
else
  # DB not reachable, try podman (for local development)
  if command -v podman &>/dev/null; then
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
    DB_HOST="127.0.0.1"
  else
    error "MariaDB is not reachable at $DB_HOST and podman is not available."
    error "Ensure the database is running or install podman."
    exit 1
  fi
fi

# Wait for MariaDB to become ready
info "waiting for MariaDB at $DB_HOST…"
for i in $(seq 1 60); do
  if mariadb -u "$DB_USER" -p"$DB_PASSWORD" -h "$DB_HOST" -P "$DB_PORT" -e 'SELECT 1' "$DB_NAME" >/dev/null 2>&1; then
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
# Use environment variables from docker-compose if available, otherwise use detected DB_HOST
export KK_DB_HOST="${KK_DB_HOST:-$DB_HOST}"
export KK_DB_PORT="${KK_DB_PORT:-$DB_PORT}"
export KK_DB_NAME="${KK_DB_NAME:-$DB_NAME}"
export KK_DB_USER="${KK_DB_USER:-$DB_USER}"
export KK_DB_PASSWORD="${KK_DB_PASSWORD:-$DB_PASSWORD}"
export NODE_ENV="${NODE_ENV:-development}"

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
