FROM oven/bun:1-alpine AS runtime

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY . .

ENV NODE_ENV=production
EXPOSE 4000

CMD ["bun", "server.js"]
