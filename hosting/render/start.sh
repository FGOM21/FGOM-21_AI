#!/bin/bash
# Starts VS Code (8081) and n8n (5678) privately, then the FGOM21 gateway on $PORT.
set -u

export PORT="${PORT:-10000}"
export VSCODE_PROXY_HOST=127.0.0.1
export VSCODE_PROXY_PORT=8081
export N8N_PROXY_HOST=127.0.0.1
export N8N_PROXY_PORT=5678

# Same token must be seen by the app and VS Code; generate one if missing.
if [ -z "${VSCODE_CONNECTION_TOKEN:-}" ]; then
  VSCODE_CONNECTION_TOKEN="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
fi
export VSCODE_CONNECTION_TOKEN

mkdir -p /app/.data/n8n /workspace

if [ "${ENABLE_VSCODE:-true}" = "true" ]; then
  /opt/openvscode-server/bin/openvscode-server \
    --host 127.0.0.1 --port 8081 \
    --server-base-path /FGOM21-AI/vscode \
    --connection-token "$VSCODE_CONNECTION_TOKEN" \
    --accept-server-license-terms --telemetry-level off /workspace &
fi

if [ "${ENABLE_N8N:-true}" = "true" ]; then
  N8N_PORT=5678 N8N_LISTEN_ADDRESS=127.0.0.1 \
  N8N_DIAGNOSTICS_ENABLED=false N8N_PERSONALIZATION_ENABLED=false \
  n8n start &
fi

# Gateway runs in the foreground: if it dies, Render restarts the container.
exec node /app/dist/server.cjs
