#!/bin/bash
set -eu

# Public port expected by Render (defaults to 8080 if Render doesn't inject PORT)
PUBLIC_PORT="${PORT:-8080}"
# Private internal port for code-server (never collides with 8080, 8081, or 10000)
INTERNAL_PORT="18080"
if [ "$PUBLIC_PORT" = "$INTERNAL_PORT" ]; then
  INTERNAL_PORT="18081"
fi

ALLOWED_ORIGINS="${EMBED_ALLOWED_ORIGINS:-https://fgom21-ai-7jgc.onrender.com http://localhost:3001 http://localhost:3000}"

cat > /etc/nginx/conf.d/default.conf <<EOF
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
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Accept-Encoding gzip;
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

rm -f /etc/nginx/sites-enabled/default

# Start code-server privately on INTERNAL_PORT (uses PASSWORD env var if set, otherwise --auth none)
if [ -n "${PASSWORD:-}" ]; then
  su -m -s /bin/bash coder -c "code-server --bind-addr 127.0.0.1:${INTERNAL_PORT} --auth password /home/coder" &
else
  su -m -s /bin/bash coder -c "code-server --bind-addr 127.0.0.1:${INTERNAL_PORT} --auth none /home/coder" &
fi

# Run Nginx in foreground on PUBLIC_PORT
exec nginx -g "daemon off;"
