# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS base

ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}

RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

FROM base AS deps

# Keep the npm version consistent across local Windows and Linux builds.
RUN npm install --global npm@11.16.0 \
    --registry=https://package-mirror.liara.ir/repository/npm/ \
    && npm --version

COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./

ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"

RUN --mount=type=cache,target=/root/.npm npm ci --registry=https://package-mirror.liara.ir/repository/npm/

FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"

ARG NEXT_PUBLIC_SITE_URL=https://borjak.site
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY

ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=${NEXT_PUBLIC_TURNSTILE_SITE_KEY}
ENV NEXT_TELEMETRY_DISABLED=1

RUN npx prisma generate

# Force the fallback path in a controlled test. The VPS CPU does not support
# SSE4.2, while Docker Desktop build machines commonly do.
RUN node ops/docker/smoke-sharp-wasm.mjs

RUN JWT_SECRET="docker-build-only-not-a-real-secret-change-at-runtime" npm run build

FROM base AS runner

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000
ENV UPLOAD_DIR="/var/borjak-uploads"

RUN mkdir -p /var/borjak-uploads \
    && chown node:node /var/borjak-uploads

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/src/generated/prisma ./src/generated/prisma

# Sharp 0.35.x falls back to this WASM addon on the VPS x86-64-v1 CPU.
# Dynamic require paths are not always included by Next.js output tracing.
COPY --from=builder --chown=node:node /app/node_modules/@img/sharp-wasm32 ./node_modules/@img/sharp-wasm32
COPY --from=builder --chown=node:node /app/node_modules/@emnapi/runtime ./node_modules/@emnapi/runtime
COPY --from=builder --chown=node:node /app/node_modules/tslib ./node_modules/tslib

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=90s --retries=5 \
    CMD node -e "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
