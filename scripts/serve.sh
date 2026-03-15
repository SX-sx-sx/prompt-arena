#!/usr/bin/env bash
# PromptArena service manager: setup, setup-db, clear-db, start, stop, status, restart.
# Run from the prompt-arena directory: ./scripts/serve.sh <setup|setup-db|clear-db|start|stop|status|restart>
# Mac/Linux: use terminal. Windows: use Git Bash or WSL.

set -e

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="${ROOT}/.run"
PID_FRONTEND="${RUN_DIR}/frontend.pid"
PID_BACKEND="${RUN_DIR}/backend.pid"
FRONTEND_PORT="${FRONTEND_PORT:-3000}"
BACKEND_PORT="${BACKEND_PORT:-8000}"
PG_USER="${PG_USER:-promptarena}"
PG_PASSWORD="${PG_PASSWORD:-promptarena}"
PG_DATABASE="${PG_DATABASE:-promptarena}"
SCHEMA_FILE="${ROOT}/database/schema.sql"

mkdir -p "$RUN_DIR"

# Detect OS: mac, win, linux
detect_os() {
  local u
  u=$(uname -s 2>/dev/null || true)
  case "${u}" in
    Darwin)   echo "mac" ;;
    MINGW*|MSYS*|CYGWIN*) echo "win" ;;
    Linux)    echo "linux" ;;
    *)        echo "unknown" ;;
  esac
}

usage() {
  echo "Usage: $0 <setup|setup-db|clear-db|start|stop|status|restart>"
  echo ""
  echo "  setup     - Install Postgres, create DB + schema, install backend and frontend deps; set DATABASE_URL in backend/.env"
  echo "  setup-db  - Create DB and load schema only (run after Postgres is already installed)"
  echo "  clear-db  - Drop and recreate the database, then load schema (run '$0 stop' first if backend is using the DB)"
  echo "  start     - Start frontend (port ${FRONTEND_PORT}) and backend (port ${BACKEND_PORT})"
  echo "  stop      - Stop frontend and backend"
  echo "  status    - Show status of Postgres, frontend, and backend"
  echo "  restart   - Stop then start"
  echo "  check     - Verify http://localhost:${FRONTEND_PORT}/ and backend respond (curl)"
  echo ""
  echo "Override ports: FRONTEND_PORT=3000 BACKEND_PORT=8000 $0 start"
  exit 1
}

check_port() {
  local port=$1
  if command -v lsof >/dev/null 2>&1; then
    lsof -i ":$port" -sTCP:LISTEN -t 2>/dev/null || true
  elif command -v ss >/dev/null 2>&1; then
    ss -ltnp 2>/dev/null | awk -v p=":$port" '$4 ~ p {print}' | awk '{print $NF}' | grep -oP 'pid=\K[0-9]+' || true
  else
    echo ""
  fi
}

is_running() {
  local pid=$1
  [[ -z "$pid" ]] && return 1
  kill -0 "$pid" 2>/dev/null
}

service_status() {
  local name=$1
  local pid_file=$2
  local port=$3
  local pid=""
  [[ -f "$pid_file" ]] && pid=$(cat "$pid_file")
  if is_running "$pid"; then
    echo "  $name: running (PID $pid, port $port)"
    return 0
  fi
  local port_pid
  port_pid=$(check_port "$port")
  if [[ -n "$port_pid" ]]; then
    echo "  $name: port $port in use by PID $port_pid (not managed by this script)"
    return 0
  fi
  echo "  $name: stopped"
  return 1
}

# Ensure backend/.env has DATABASE_URL (append or update)
ensure_env_database_url() {
  local url="postgresql://${PG_USER}:${PG_PASSWORD}@localhost:5432/${PG_DATABASE}"
  local env_file="${ROOT}/backend/.env"
  if [[ ! -f "$env_file" ]]; then
    echo "DATABASE_URL=${url}" > "$env_file"
    echo "CORS_ORIGINS=http://localhost:${FRONTEND_PORT}" >> "$env_file"
    echo "  Written DATABASE_URL to backend/.env"
    return
  fi
  if grep -q '^DATABASE_URL=' "$env_file" 2>/dev/null; then
    if sed --version >/dev/null 2>&1; then
      sed -i.bak "s|^DATABASE_URL=.*|DATABASE_URL=${url}|" "$env_file" 2>/dev/null && echo "  Updated DATABASE_URL in backend/.env" || true
    else
      sed -i.bak "s|^DATABASE_URL=.*|DATABASE_URL=${url}|" "$env_file" 2>/dev/null && echo "  Updated DATABASE_URL in backend/.env" || true
    fi
    rm -f "${env_file}.bak" 2>/dev/null || true
  else
    echo "DATABASE_URL=${url}" >> "$env_file"
    echo "  Appended DATABASE_URL to backend/.env"
  fi
}

# Create user, database, and load schema. Requires psql and postgres running.
cmd_setup_db() {
  echo "Setting up database: user=${PG_USER}, database=${PG_DATABASE}"
  if [[ ! -f "$SCHEMA_FILE" ]]; then
    echo "Error: Schema file not found: $SCHEMA_FILE"
    exit 1
  fi

  local psql_cmd="psql"
  local os
  os=$(detect_os)
  if [[ "$os" == "win" ]]; then
    for v in 17 16 15 14; do
      if [[ -x "/c/Program Files/PostgreSQL/${v}/bin/psql" ]]; then
        psql_cmd="/c/Program Files/PostgreSQL/${v}/bin/psql"
        break
      fi
    done
  fi

  if [[ "$psql_cmd" == "psql" ]] && ! command -v psql >/dev/null 2>&1; then
    echo "Error: psql not found. Install Postgres and add its bin folder to PATH, then run: $0 setup-db"
    exit 1
  fi
  if [[ "$psql_cmd" != "psql" ]] && [[ ! -x "$psql_cmd" ]]; then
    echo "Error: Postgres bin not found at $psql_cmd. Run: $0 setup-db after installing Postgres."
    exit 1
  fi

  local create_user="CREATE ROLE ${PG_USER} WITH LOGIN PASSWORD '${PG_PASSWORD}';"
  local create_db="CREATE DATABASE ${PG_DATABASE} OWNER ${PG_USER};"
  local run_schema_cmd
  local db_existed=0

  if [[ "$os" == "linux" ]]; then
    sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='${PG_USER}'" 2>/dev/null | grep -q 1 || \
      sudo -u postgres psql -v ON_ERROR_STOP=1 -c "${create_user}"
    if sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${PG_DATABASE}'" 2>/dev/null | grep -q 1; then
      db_existed=1
    else
      sudo -u postgres psql -v ON_ERROR_STOP=1 -c "${create_db}"
    fi
    run_schema_cmd="sudo -u postgres psql -v ON_ERROR_STOP=1 -d ${PG_DATABASE} -f ${SCHEMA_FILE}"
  else
    # Mac (brew) or Windows: connect as postgres
    "$psql_cmd" -U postgres -tAc "SELECT 1 FROM pg_roles WHERE rolname='${PG_USER}'" 2>/dev/null | grep -q 1 || \
      "$psql_cmd" -U postgres -v ON_ERROR_STOP=1 -c "${create_user}" 2>/dev/null || true
    if "$psql_cmd" -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${PG_DATABASE}'" 2>/dev/null | grep -q 1; then
      db_existed=1
    else
      "$psql_cmd" -U postgres -v ON_ERROR_STOP=1 -c "${create_db}"
    fi
    run_schema_cmd="\"$psql_cmd\" -U postgres -d ${PG_DATABASE} -v ON_ERROR_STOP=1 -f ${SCHEMA_FILE}"
  fi

  if [[ $db_existed -eq 1 ]]; then
    ensure_env_database_url
    echo "Database ${PG_DATABASE} already exists; DATABASE_URL updated in backend/.env"
    echo "To reset and reload schema, run: $0 clear-db"
    return 0
  fi

  echo "Loading schema..."
  if ! eval $run_schema_cmd; then
    echo "Note: Schema may already be loaded (some errors are safe to ignore)."
  fi

  # Grant app user access to tables created by postgres
  local grant_sql="GRANT USAGE ON SCHEMA public TO ${PG_USER}; GRANT ALL ON ALL TABLES IN SCHEMA public TO ${PG_USER}; GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO ${PG_USER};"
  if [[ "$os" == "linux" ]]; then
    sudo -u postgres psql -d "${PG_DATABASE}" -v ON_ERROR_STOP=1 -c "${grant_sql}" 2>/dev/null || true
  else
    "$psql_cmd" -U postgres -d "${PG_DATABASE}" -v ON_ERROR_STOP=1 -c "${grant_sql}" 2>/dev/null || true
  fi

  ensure_env_database_url
  echo "Database setup done. Run '$0 start' to start the app."
}

# Drop database, recreate it, and load schema. Use after stopping the backend if it is running.
cmd_clear_db() {
  echo "Clearing database: ${PG_DATABASE}"
  if [[ ! -f "$SCHEMA_FILE" ]]; then
    echo "Error: Schema file not found: $SCHEMA_FILE"
    exit 1
  fi

  local psql_cmd="psql"
  local os
  os=$(detect_os)
  if [[ "$os" == "win" ]]; then
    for v in 17 16 15 14; do
      if [[ -x "/c/Program Files/PostgreSQL/${v}/bin/psql" ]]; then
        psql_cmd="/c/Program Files/PostgreSQL/${v}/bin/psql"
        break
      fi
    done
  fi

  if [[ "$psql_cmd" == "psql" ]] && ! command -v psql >/dev/null 2>&1; then
    echo "Error: psql not found. Install Postgres and add its bin folder to PATH."
    exit 1
  fi
  if [[ "$psql_cmd" != "psql" ]] && [[ ! -x "$psql_cmd" ]]; then
    echo "Error: Postgres bin not found at $psql_cmd."
    exit 1
  fi

  local drop_db="DROP DATABASE IF EXISTS ${PG_DATABASE};"
  local create_db="CREATE DATABASE ${PG_DATABASE} OWNER ${PG_USER};"
  local run_schema_cmd

  if [[ "$os" == "linux" ]]; then
    if ! sudo -u postgres psql -d postgres -v ON_ERROR_STOP=1 -c "${drop_db}"; then
      echo "Tip: If drop failed due to active connections, run '$0 stop' first, then '$0 clear-db' again."
      exit 1
    fi
    sudo -u postgres psql -d postgres -v ON_ERROR_STOP=1 -c "${create_db}"
    run_schema_cmd="sudo -u postgres psql -v ON_ERROR_STOP=1 -d ${PG_DATABASE} -f ${SCHEMA_FILE}"
  else
    if ! "$psql_cmd" -U postgres -d postgres -v ON_ERROR_STOP=1 -c "${drop_db}"; then
      echo "Tip: If drop failed due to active connections, run '$0 stop' first, then '$0 clear-db' again."
      exit 1
    fi
    "$psql_cmd" -U postgres -d postgres -v ON_ERROR_STOP=1 -c "${create_db}"
    run_schema_cmd="\"$psql_cmd\" -U postgres -d ${PG_DATABASE} -v ON_ERROR_STOP=1 -f ${SCHEMA_FILE}"
  fi

  echo "Loading schema..."
  if ! eval $run_schema_cmd; then
    echo "Warning: Schema load had errors (see above)."
    exit 1
  fi

  # Grant app user access to tables created by postgres
  local grant_sql="GRANT USAGE ON SCHEMA public TO ${PG_USER}; GRANT ALL ON ALL TABLES IN SCHEMA public TO ${PG_USER}; GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO ${PG_USER};"
  if [[ "$os" == "linux" ]]; then
    sudo -u postgres psql -d "${PG_DATABASE}" -v ON_ERROR_STOP=1 -c "${grant_sql}" 2>/dev/null || true
  else
    "$psql_cmd" -U postgres -d "${PG_DATABASE}" -v ON_ERROR_STOP=1 -c "${grant_sql}" 2>/dev/null || true
  fi

  echo "Database cleared and schema reloaded. Run '$0 start' to start the app."
}

# Install Postgres (platform-specific) then run setup-db
cmd_setup() {
  local os
  os=$(detect_os)
  echo "Detected OS: $os"

  case "$os" in
    mac)
      if ! command -v brew >/dev/null 2>&1; then
        echo "Error: Homebrew not found. Install from https://brew.sh then run: $0 setup"
        exit 1
      fi
      # Ensure Homebrew Postgres is in PATH
      export PATH="$(brew --prefix postgresql@16 2>/dev/null)/bin:$(brew --prefix postgresql 2>/dev/null)/bin:$PATH"
      if command -v psql >/dev/null 2>&1; then
        echo "Postgres already installed ($(psql --version 2>/dev/null || true)). Running setup-db..."
      else
        echo "Installing PostgreSQL via Homebrew..."
        brew install postgresql@16 || brew install postgresql
        export PATH="$(brew --prefix postgresql@16 2>/dev/null)/bin:$(brew --prefix postgresql 2>/dev/null)/bin:$PATH"
        brew services start postgresql@16 2>/dev/null || brew services start postgresql
        echo "Waiting for Postgres to be ready..."
        for i in $(seq 1 15); do
          if pg_isready -h localhost -p 5432 -q 2>/dev/null; then break; fi
          sleep 1
        done
      fi
      ;;
    linux)
      if command -v psql >/dev/null 2>&1; then
        echo "Postgres already installed. Running setup-db..."
      else
        echo "Installing PostgreSQL (may prompt for sudo)..."
        if command -v apt-get >/dev/null 2>&1; then
          # Continue even if one repo fails (e.g. broken third-party repo)
          sudo apt-get update || true
          if ! sudo apt-get install -y postgresql postgresql-contrib; then
            echo ""
            echo "apt-get install failed. If you see errors about a missing Release file or 404,"
            echo "fix or remove the broken repo, then run one of:"
            echo "  sudo apt-get update && sudo apt-get install -y postgresql postgresql-contrib"
            echo "  $0 setup"
            echo "Or install Postgres another way, then run: $0 setup-db"
            exit 1
          fi
          sudo systemctl start postgresql 2>/dev/null || sudo service postgresql start 2>/dev/null || true
        elif command -v dnf >/dev/null 2>&1; then
          sudo dnf install -y postgresql-server postgresql-contrib
          sudo postgresql-setup --initdb
          sudo systemctl start postgresql
        else
          echo "Error: Unsupported package manager (apt-get or dnf). Install Postgres manually then run: $0 setup-db"
          exit 1
        fi
        echo "Waiting for Postgres to be ready..."
        sleep 2
        for i in $(seq 1 15); do
          if pg_isready -h localhost -p 5432 -q 2>/dev/null; then break; fi
          sleep 1
        done
      fi
      ;;
    win)
      if command -v psql >/dev/null 2>&1; then
        echo "Postgres already in PATH. Running setup-db..."
      else
        echo "Installing PostgreSQL on Windows..."
        if command -v winget >/dev/null 2>&1; then
          winget install PostgreSQL.PostgreSQL --accept-package-agreements --accept-source-agreements || true
        elif command -v choco >/dev/null 2>&1; then
          choco install postgresql -y
        else
          echo "Install Postgres from https://www.postgresql.org/download/windows/ then add its bin folder to PATH."
          echo "Example: set PATH=%PATH%;C:\Program Files\PostgreSQL\16\bin"
          echo "Then run: $0 setup-db"
          exit 1
        fi
        echo "If this terminal does not have 'psql' in PATH, open a new terminal (or add Postgres bin to PATH) and run: $0 setup-db"
        # Try common Windows path in Git Bash
        for v in 17 16 15 14; do
          if [[ -x "/c/Program Files/PostgreSQL/${v}/bin/psql" ]]; then
            export PATH="/c/Program Files/PostgreSQL/${v}/bin:$PATH"
            break
          fi
        done
        if ! command -v psql >/dev/null 2>&1; then
          cmd_setup_db
          exit 0
        fi
      fi
      ;;
    *)
      echo "Unknown OS. Install Postgres manually, then run: $0 setup-db"
      exit 1
      ;;
  esac

  cmd_setup_db

  # Install backend and frontend dependencies so 'start' works
  echo "Installing backend Python dependencies..."
  if [[ ! -d "${ROOT}/backend/.venv" ]]; then
    (cd "${ROOT}/backend" && python3 -m venv .venv)
  fi
  local venv_activate="${ROOT}/backend/.venv/bin/activate"
  [[ -f "${ROOT}/backend/.venv/Scripts/activate" ]] && venv_activate="${ROOT}/backend/.venv/Scripts/activate"
  (cd "${ROOT}/backend" && . "$venv_activate" && pip install -r requirements.txt -q) || {
    echo "Warning: pip install failed. Run: cd backend && . .venv/bin/activate && pip install -r requirements.txt"
  }

  if [[ -f "${ROOT}/frontend/package.json" ]]; then
    echo "Installing frontend dependencies..."
    (cd "${ROOT}/frontend" && npm install --no-audit --no-fund -q) || {
      echo "Warning: npm install failed. Run manually: cd frontend && npm install"
    }
  fi

  echo "Setup complete. Run '$0 start' to start the app."
}

cmd_status() {
  echo "PromptArena services:"
  if command -v pg_isready >/dev/null 2>&1 && pg_isready -h localhost -p 5432 -q 2>/dev/null; then
    echo "  postgres: running (local)"
  else
    echo "  postgres: (not running — run '$0 setup' to install and configure)"
  fi
  service_status "frontend" "$PID_FRONTEND" "$FRONTEND_PORT" || true
  service_status "backend"  "$PID_BACKEND"  "$BACKEND_PORT" || true
}

cmd_stop() {
  local stopped=0
  if [[ -f "$PID_FRONTEND" ]]; then
    local pid
    pid=$(cat "$PID_FRONTEND")
    if is_running "$pid"; then
      echo "Stopping frontend (PID $pid)..."
      kill -TERM "$pid" 2>/dev/null || true
      stopped=1
    fi
    rm -f "$PID_FRONTEND"
    rm -f "${ROOT}/frontend/.next/dev/lock" 2>/dev/null || true
  fi
  if [[ -f "$PID_BACKEND" ]]; then
    local pid
    pid=$(cat "$PID_BACKEND")
    if is_running "$pid"; then
      echo "Stopping backend (PID $pid)..."
      kill -TERM "$pid" 2>/dev/null || true
      stopped=1
    fi
    rm -f "$PID_BACKEND"
  fi
  if [[ $stopped -eq 0 ]]; then
    echo "No services were running."
  else
    echo "Stopped."
  fi
}

cmd_start() {
  cd "$ROOT"

  if [[ -f "$PID_BACKEND" ]]; then
    local pid
    pid=$(cat "$PID_BACKEND")
    if is_running "$pid"; then
      echo "Backend already running (PID $pid). Use '$0 stop' first."
    else
      rm -f "$PID_BACKEND"
    fi
  fi

  if [[ -f "$PID_FRONTEND" ]]; then
    local pid
    pid=$(cat "$PID_FRONTEND")
    if is_running "$pid"; then
      echo "Frontend already running (PID $pid). Use '$0 stop' first."
    else
      rm -f "$PID_FRONTEND"
    fi
  fi

  if ! [[ -f "$PID_BACKEND" ]] || ! is_running "$(cat "$PID_BACKEND" 2>/dev/null)"; then
    echo "Starting backend on port $BACKEND_PORT..."
    if [[ -d "${ROOT}/backend/.venv" ]]; then
      (cd "${ROOT}/backend" && unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy NO_PROXY no_proxy 2>/dev/null; . .venv/bin/activate && { [ -f .env ] && set -a && . ./.env && set +a; } && exec uvicorn app.main:app --reload --port "$BACKEND_PORT") &
    else
      (cd "${ROOT}/backend" && unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy NO_PROXY no_proxy 2>/dev/null; { [ -f .env ] && set -a && . ./.env && set +a; } && exec uvicorn app.main:app --reload --port "$BACKEND_PORT") &
    fi
    echo $! > "$PID_BACKEND"
    echo "  Backend PID: $(cat "$PID_BACKEND")"
  fi

  if ! [[ -f "$PID_FRONTEND" ]] || ! is_running "$(cat "$PID_FRONTEND" 2>/dev/null)"; then
    echo "Starting frontend on port $FRONTEND_PORT..."
    rm -f "${ROOT}/frontend/.next/dev/lock" 2>/dev/null || true
    FRONTEND_LOG="${RUN_DIR}/frontend.log"
    (cd "${ROOT}/frontend" && exec node ./node_modules/next/dist/bin/next dev -p "$FRONTEND_PORT" -H 0.0.0.0) >> "$FRONTEND_LOG" 2>&1 &
    echo $! > "$PID_FRONTEND"
    echo "  Frontend PID: $(cat "$PID_FRONTEND")"
    echo "  Log: $FRONTEND_LOG (tail -f to watch)"
  fi

  echo ""
  echo "Frontend: http://localhost:${FRONTEND_PORT}"
  echo "Backend:  http://localhost:${BACKEND_PORT}"
  echo ""
  echo "Run '$0 status' to check; '$0 stop' to stop."
}

cmd_restart() {
  cmd_stop
  sleep 2
  cmd_start
}

# Verify frontend and backend respond (run after 'start')
cmd_check() {
  local frontend_url="http://localhost:${FRONTEND_PORT}/"
  local backend_url="http://localhost:${BACKEND_PORT}/"
  local health_url="http://localhost:${BACKEND_PORT}/api/health"
  local timeout=45
  local failed=0

  echo "Checking endpoints (frontend timeout ${timeout}s, backend 10s)..."
  if curl -sf --connect-timeout 10 --max-time "$timeout" -o /dev/null "$frontend_url" 2>/dev/null; then
    echo "  OK  frontend  $frontend_url"
  else
    echo "  FAIL frontend  $frontend_url  (no response or non-2xx)"
    failed=1
    if [[ -f "${RUN_DIR}/frontend.log" ]]; then
      echo "      → tail -50 ${RUN_DIR}/frontend.log"
    fi
  fi
  if curl -sf --connect-timeout 5 --max-time 10 -o /dev/null "$backend_url" 2>/dev/null; then
    echo "  OK  backend   $backend_url"
  else
    echo "  FAIL backend   $backend_url"
    failed=1
  fi
  if curl -sf --connect-timeout 5 --max-time 10 -o /dev/null "$health_url" 2>/dev/null; then
    echo "  OK  health    $health_url"
  else
    echo "  FAIL health   $health_url"
    failed=1
  fi
  if [[ $failed -eq 0 ]]; then
    echo ""
    echo "All checks passed. Open $frontend_url in a browser."
  else
    echo ""
    echo "Some checks failed. Run '$0 status' and ensure '$0 start' was run."
    if [[ -f "${RUN_DIR}/frontend.log" ]]; then
      echo "Frontend log (last 20 lines):"
      tail -20 "${RUN_DIR}/frontend.log"
      echo ""
      echo "Full log: ${RUN_DIR}/frontend.log"
    fi
    exit 1
  fi
}

case "${1:-}" in
  setup)     cmd_setup     ;;
  setup-db)  cmd_setup_db  ;;
  clear-db)  cmd_clear_db  ;;
  start)     cmd_start     ;;
  stop)      cmd_stop      ;;
  status)    cmd_status    ;;
  restart)   cmd_restart   ;;
  check)     cmd_check     ;;
  *)         usage         ;;
esac
