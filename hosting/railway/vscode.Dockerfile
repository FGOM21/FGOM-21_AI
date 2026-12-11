FROM gitpod/openvscode-server:latest

ENTRYPOINT ["/bin/sh", "-c", "test -n \"$VSCODE_CONNECTION_TOKEN\" || { echo 'VSCODE_CONNECTION_TOKEN is required' >&2; exit 1; }; exec /home/.openvscode-server/bin/openvscode-server --host 0.0.0.0 --port \"${PORT:-3000}\" --server-base-path /FGOM21-AI/vscode --connection-token \"$VSCODE_CONNECTION_TOKEN\" --accept-server-license-terms --telemetry-level off /workspace"]
