# Multi-stage production Dockerfile for MusicManager Express TypeScript API
FROM node:20-alpine AS builder
WORKDIR /app

RUN apk add --no-cache openssl python3 make g++

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY server/package.json ./server/
COPY web/package.json ./web/
COPY mobile/package.json ./mobile/
COPY client/package.json ./client/

RUN npm ci --legacy-peer-deps --workspace=@music-manager/shared --workspace=server --include-workspace-root

COPY packages/shared ./packages/shared
COPY server ./server

RUN mkdir -p /app/server/node_modules \
  && npm run build -w @music-manager/shared \
  && npm run prisma:generate -w server \
  && npm run build -w server

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN apk add --no-cache openssl \
  && addgroup -S appgroup \
  && adduser -S appuser -G appgroup

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY --from=builder /app/server/prisma ./server/prisma
COPY --from=builder /app/server/dist ./server/dist

RUN mkdir -p /app/server/uploads && chown -R appuser:appgroup /app/server/uploads
USER appuser

WORKDIR /app/server
EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT:-5000}/health" || exit 1'

CMD ["sh", "-c", "npx --no-install prisma migrate deploy && node dist/src/index.js"]
