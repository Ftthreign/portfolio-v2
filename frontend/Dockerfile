FROM oven/bun:alpine AS builder

WORKDIR /app

COPY package.json bun.lockb* bun.lock* ./

RUN bun install --frozen-lockfile || bun install

COPY . .

RUN bun run build

FROM oven/bun:alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4321

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

EXPOSE 4321

CMD ["bun", "./dist/server/entry.mjs"]
