# FGOM21 all-in-one image for Render: one public $PORT, three processes inside.
#   $PORT (FGOM21 gateway/proxy) -> 127.0.0.1:8081 (VS Code) and 127.0.0.1:5678 (n8n)

# ---- Stage 1: build frontend + backend bundle ----
FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Stage 2: OpenVSCode Server binaries ----
FROM gitpod/openvscode-server:latest AS vscode

# ---- Stage 3: runtime ----
FROM node:22-bookworm-slim AS runner
ENV NODE_ENV=production \
    FGOM_HOSTING_DATA_PATH=/app/.data \
    N8N_USER_FOLDER=/app/.data/n8n

RUN apt-get update \
 && apt-get install -y --no-install-recommends bash git ca-certificates curl tini \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g n8n --omit=dev \
 && npm cache clean --force

COPY --from=vscode /home/.openvscode-server /opt/openvscode-server

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY hosting/render/start.sh /usr/local/bin/start.sh
RUN chmod +x /usr/local/bin/start.sh && mkdir -p /app/.data /workspace

EXPOSE 10000
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/usr/local/bin/start.sh"]
