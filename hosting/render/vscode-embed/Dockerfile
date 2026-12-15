# Embeddable VS Code (code-server) for Render
# Nginx listens on Render's $PORT (default 8080) and proxies to code-server on internal 127.0.0.1:18080
# so there is NEVER a port collision, while stripping X-Frame-Options for FGOM21 AI embedding.
FROM codercom/code-server:latest

USER root
RUN apt-get update \
 && apt-get install -y --no-install-recommends nginx \
 && rm -rf /var/lib/apt/lists/*

COPY hosting/render/vscode-embed/start.sh /usr/local/bin/start-vscode-embed.sh
RUN chmod +x /usr/local/bin/start-vscode-embed.sh \
 && mkdir -p /var/lib/nginx /var/log/nginx /run/nginx \
 && chown -R coder:coder /var/lib/nginx /var/log/nginx /run/nginx /etc/nginx/sites-enabled /etc/nginx/conf.d

EXPOSE 8080
ENTRYPOINT ["/bin/bash", "/usr/local/bin/start-vscode-embed.sh"]
