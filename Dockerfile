# syntax=docker/dockerfile:1

# 1. Base: محیط پایه
FROM node:22-bookworm-slim AS base

# آدرس پیش‌فرض برای محیط محلی
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}

RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

FROM base AS deps

# Use a patched npm version for cross-platform lockfile handling
RUN npm install --global npm@11.16.0 \
    --registry=https://package-mirror.liara.ir/repository/npm/ \
    && npm --version

COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./

ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"

RUN --mount=type=cache,target=/root/.npm npm ci --registry=https://package-mirror.liara.ir/repository/npm/
# 3. Builder: ساخت نسخه Production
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
RUN JWT_SECRET="docker-build-only-not-a-real-secret-change-at-runtime" npm run build

# 4. Runner: محیط نهایی اجرا
FROM base AS runner

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/src/generated/prisma ./src/generated/prisma

USER node

EXPOSE 3000

CMD ["node", "server.js"]