# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
RUN apk add --no-cache openssl libc6-compat tzdata
ENV TZ=Asia/Ho_Chi_Minh
RUN npm install -g pnpm@10.34.10
WORKDIR /app

# Stage 1: Install dependencies & build shared + api
FROM base AS builder
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/

RUN pnpm install --frozen-lockfile --filter api...

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN pnpm --filter shared build \
  && pnpm --filter api exec prisma generate \
  && pnpm --filter api build

# Stage 2: Production runtime
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=4000
ENV TZ=Asia/Ho_Chi_Minh
ENV UPLOAD_DIR=/app/apps/api/uploads

WORKDIR /app

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nestjs \
  && mkdir -p /app/apps/api/uploads \
  && chown -R nestjs:nodejs /app/apps/api/uploads

WORKDIR /app/apps/api
USER nestjs
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:4000/api/health || exit 1

CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/main.js"]
