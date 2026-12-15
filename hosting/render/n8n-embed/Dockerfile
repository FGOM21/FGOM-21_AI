# Embeddable n8n for Render
# Nginx listens on Render's $PORT (default 5678) and proxies to n8n on internal 127.0.0.1:15678
# so there is NEVER a port collision, while stripping X-Frame-Options for FGOM21 AI embedding.
FROM n8nio/n8n:latest

USER root
RUN apk add --no-cache nginx bash

COPY hosting/render/n8n-embed/start.sh /usr/local/bin/start-n8n-embed.sh
RUN chmod +x /usr/local/bin/start-n8n-embed.sh \
 && mkdir -p /run/nginx /etc/nginx/http.d

EXPOSE 5678
ENTRYPOINT ["/bin/bash", "/usr/local/bin/start-n8n-embed.sh"]
