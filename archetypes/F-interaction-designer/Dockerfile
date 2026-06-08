# Single-process container for archetype F.
#
#   docker build -t archetype-f -f archetypes/F-interaction-designer/Dockerfile .
#   docker run --rm -p 8086:8086 --env-file .env archetype-f
#
# NOTE: build context must be the repo root (so the npm workspaces resolve).

FROM node:20-slim AS base
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json tsconfig.base.json tsconfig.json ./
COPY shared ./shared
COPY archetypes/F-interaction-designer ./archetypes/F-interaction-designer

RUN npm ci --omit=optional --ignore-scripts && npm cache clean --force

EXPOSE 8086
ENV PORT=8086

CMD ["npx", "--no-install", "tsx", "archetypes/F-interaction-designer/src/server.ts"]
