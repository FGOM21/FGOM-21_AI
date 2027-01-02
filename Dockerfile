# Stage 1: Build frontend (Vite) & backend (esbuild -> dist/server.cjs)
FROM node:22-slim AS builder
WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .
ENV NODE_OPTIONS="--max-old-space-size=1536"
RUN npm run build

# Stage 2: Lightweight production runtime
FROM node:22-slim AS runner
WORKDIR /app

# Install curl for Coolify / Docker HTTP healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3001

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public

EXPOSE 3001

CMD ["node", "dist/server.cjs"]
