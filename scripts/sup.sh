#!/usr/bin/env bash
# scripts/sup.sh — Unified Supervisor control script
# Usage: ./scripts/sup.sh [start|stop|restart|status|ctl|reload]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
SUPERVISORD="${PROJECT_ROOT}/supervisor/venv/bin/supervisord"
SUPERVISORCTL="${PROJECT_ROOT}/supervisor/venv/bin/supervisorctl"
CONF="${PROJECT_ROOT}/supervisor/supervisord.conf"
PIDFILE="${PROJECT_ROOT}/supervisor/run/supervisord.pid"

# Ensure log/run dirs exist
mkdir -p "${PROJECT_ROOT}/supervisor/logs" "${PROJECT_ROOT}/supervisor/run"

is_running() {
  [ -f "${PIDFILE}" ] && kill -0 "$(cat "${PIDFILE}")" 2>/dev/null
}

cmd="${1:-start}"

case "$cmd" in
  start)
    if is_running; then
      echo "✅ Supervisor is already running (PID $(cat "${PIDFILE}"))"
    else
      echo "🚀 Starting Supervisor..."
      "${SUPERVISORD}" -c "${CONF}"
      sleep 1
      echo "✅ Supervisor started (PID $(cat "${PIDFILE}"))"
      echo ""
      "${SUPERVISORCTL}" -c "${CONF}" status
    fi
    ;;
  stop)
    if is_running; then
      echo "🛑 Stopping Supervisor and all processes..."
      "${SUPERVISORCTL}" -c "${CONF}" shutdown
    else
      echo "⚠️  Supervisor is not running"
    fi
    ;;
  restart)
    "$0" stop 2>/dev/null || true
    sleep 2
    "$0" start
    ;;
  status)
    if is_running; then
      "${SUPERVISORCTL}" -c "${CONF}" status
    else
      echo "⚠️  Supervisor is not running"
    fi
    ;;
  ctl)
    # Interactive supervisorctl shell
    "${SUPERVISORCTL}" -c "${CONF}" "${@:2}"
    ;;
  reload)
    echo "🔄 Reloading Supervisor config..."
    "${SUPERVISORCTL}" -c "${CONF}" reread
    "${SUPERVISORCTL}" -c "${CONF}" update
    ;;
  logs)
    # Show live logs for a specific program: ./scripts/sup.sh logs nextjs
    PROG="${2:-nextjs}"
    tail -f "${PROJECT_ROOT}/supervisor/logs/${PROG}.log"
    ;;
  *)
    echo "Usage: $0 {start|stop|restart|status|ctl|reload|logs [program]}"
    exit 1
    ;;
esac
