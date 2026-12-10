# ──────────────────────────────────────────────
# Stage 1 — dependencies (production only)
# ──────────────────────────────────────────────
FROM node:22-alpine AS deps

WORKDIR /app

# bcryptjs murni JavaScript sehingga tidak butuh build tools native.
COPY package*.json ./
RUN npm ci --omit=dev

# ──────────────────────────────────────────────
# Stage 2 — runtime
# ──────────────────────────────────────────────
FROM node:22-alpine AS runtime

RUN apk add --no-cache ca-certificates tzdata

ENV TZ=Asia/Jakarta \
    APP_ENV=production \
    PORT=3000 \
    APP_PORT=3000 \
    NODE_ENV=production

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package*.json ./
COPY src ./src
COPY scripts ./scripts
COPY docs ./docs

# Jalankan sebagai non-root.
RUN addgroup -S app \
  && adduser -S app -G app \
  && chown -R app:app /app

USER app

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${APP_PORT}/health" >/dev/null 2>&1 || exit 1

ENTRYPOINT ["node", "src/server.js"]
