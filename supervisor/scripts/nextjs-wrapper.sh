#!/usr/bin/env bash
# Wrapper for Next.js standalone server.
# Reads NEXTAUTH_SECRET from ~/.chorus-data/.secret at runtime,
# then execs the actual Next.js server so supervisor can track the PID correctly.

set -euo pipefail

# Resolve project root (two levels up from this script)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

# Read secret
SECRET_FILE="${HOME}/.chorus-data/.secret"
if [ ! -f "${SECRET_FILE}" ]; then
  echo "[nextjs-wrapper] ERROR: Secret file not found at ${SECRET_FILE}" >&2
  exit 1
fi
export NEXTAUTH_SECRET
NEXTAUTH_SECRET="$(cat "${SECRET_FILE}")"

# Ensure standalone static assets are up to date
if [ -d "${PROJECT_ROOT}/public" ]; then
  cp -r "${PROJECT_ROOT}/public" "${PROJECT_ROOT}/.next/standalone/" 2>/dev/null || true
fi
if [ -d "${PROJECT_ROOT}/.next/static" ]; then
  mkdir -p "${PROJECT_ROOT}/.next/standalone/.next"
  cp -r "${PROJECT_ROOT}/.next/static" "${PROJECT_ROOT}/.next/standalone/.next/" 2>/dev/null || true
fi

# Load environment variables from .env if it exists
if [ -f "${PROJECT_ROOT}/.env" ]; then
  echo "[nextjs-wrapper] Loading environment from ${PROJECT_ROOT}/.env"
  # Use a robust way to export variables from .env
  set -a
  source "${PROJECT_ROOT}/.env"
  set +a
fi

echo "[nextjs-wrapper] Starting Next.js standalone server on port ${PORT:-3000}..."

# exec replaces this shell process with node, so supervisor tracks the right PID
exec /Users/iakiseyx/.nvm/versions/node/v24.13.0/bin/node \
  "${PROJECT_ROOT}/.next/standalone/server.js"
