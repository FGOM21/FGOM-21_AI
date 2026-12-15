#!/bin/bash
set -eu

# Public port expected by Render (defaults to 5678 if Render doesn't inject PORT)
PUBLIC_PORT="${PORT:-5678}"
# Private internal port for n8n (never collides with 5678 or 10000)
INTERNAL_PORT="15678"
if [ "$PUBLIC_PORT" = "$INTERNAL_PORT" ]; then
  INTERNAL_PORT="15679"
fi

ALLOWED_ORIGINS="${EMBED_ALLOWED_ORIGINS:-https://fgom21-ai-7jgc.onrender.com http://localhost:3001 http://localhost:3000}"

cat > /etc/nginx/http.d/default.conf <<EOF
server {
    listen ${PUBLIC_PORT} default_server;
    listen [::]:${PUBLIC_PORT} default_server;

    client_max_body_size 64M;

    location / {
        proxy_pass http://127.0.0.1:${INTERNAL_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_buffering off;
        proxy_read_timeout 86400;

        proxy_hide_header X-Frame-Options;
        proxy_hide_header Content-Security-Policy;
        proxy_hide_header Cross-Origin-Resource-Policy;
        proxy_hide_header Cross-Origin-Opener-Policy;
        add_header Content-Security-Policy "frame-ancestors 'self' ${ALLOWED_ORIGINS}" always;
        proxy_cookie_flags ~ secure samesite=none;
    }
}
EOF

# Start n8n privately on INTERNAL_PORT (preserving all Render env vars)
export N8N_LISTEN_ADDRESS="127.0.0.1"
export N8N_PORT="${INTERNAL_PORT}"
export N8N_SAMESITE_COOKIE="none"
export N8N_SECURE_COOKIE="true"
export N8N_TRUST_PROXY="true"

su -m -s /bin/sh node -c "n8n start" &

# Run Nginx in foreground on PUBLIC_PORT
exec nginx -g "daemon off;"
