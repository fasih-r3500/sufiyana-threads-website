# syntax=docker/dockerfile:1
#
# Multi-stage image for a Medusa v2 server.
#
# Template: this file is written against the standard Medusa v2 project layout
# (`medusa build` -> `.medusa/server`, server listens on $PORT, `GET /health`).
# Drop it into the root of the Medusa app when that app exists; it does not build
# anything in this repository yet.
#
# Build:  docker build -t sufiyana-medusa .
# Run:    docker run --rm -p 9000:9000 --env-file .env sufiyana-medusa
#
# Nothing secret is baked into any stage. All configuration arrives at runtime as
# environment variables (see .env.example).

ARG NODE_VERSION=20

# ---------------------------------------------------------------------------
# base: shared OS bits. Kept tiny on purpose; the target machine has 512 MB.
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION}-bookworm-slim AS base
ENV NODE_ENV=production \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---------------------------------------------------------------------------
# deps: install from the lockfile only, so this layer caches across code edits.
# Handles npm, yarn and pnpm because the Medusa scaffold may pick any of them.
# ---------------------------------------------------------------------------
FROM base AS deps
COPY package.json ./
COPY yarn.lock* package-lock.json* pnpm-lock.yaml* .npmrc* ./
RUN --mount=type=cache,target=/root/.npm \
    --mount=type=cache,target=/usr/local/share/.cache/yarn \
    if [ -f yarn.lock ]; then \
      corepack enable && yarn install --frozen-lockfile --network-timeout 600000; \
    elif [ -f pnpm-lock.yaml ]; then \
      corepack enable && pnpm install --frozen-lockfile; \
    elif [ -f package-lock.json ]; then \
      npm ci --no-audit; \
    else \
      echo "No lockfile found: commit yarn.lock, package-lock.json or pnpm-lock.yaml" >&2; exit 1; \
    fi

# ---------------------------------------------------------------------------
# build: compile admin + server into .medusa/server.
# ---------------------------------------------------------------------------
FROM deps AS build
ENV NODE_ENV=development
COPY . .
RUN if [ -f yarn.lock ]; then yarn build; \
    elif [ -f pnpm-lock.yaml ]; then pnpm build; \
    else npm run build; fi

# ---------------------------------------------------------------------------
# runner: only the built server + its production dependencies.
# ---------------------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production \
    PORT=9000

# The build output is a self-contained package with its own package.json.
COPY --from=build --chown=node:node /app/.medusa/server ./

RUN if [ -f yarn.lock ]; then \
      corepack enable && yarn install --frozen-lockfile --production --network-timeout 600000; \
    elif [ -f pnpm-lock.yaml ]; then \
      corepack enable && pnpm install --frozen-lockfile --prod; \
    elif [ -f package-lock.json ]; then \
      npm ci --omit=dev --no-audit; \
    else \
      npm install --omit=dev --no-audit; \
    fi \
 && npm cache clean --force

USER node
EXPOSE 9000

# Medusa serves GET /health once the server is up; Fly and Coolify both use this.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/health" || exit 1

# Migrations are NOT run here. They belong to the platform release step
# (`[deploy] release_command` in fly.toml) so two instances cannot race.
CMD ["npm", "run", "start"]
