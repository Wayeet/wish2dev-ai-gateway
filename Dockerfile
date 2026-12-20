# syntax=docker/dockerfile:1.7
# ─────────────────────────────────────────────────────────────────────────────
#  AI-Gateway-Dashboard – ein Image, das Backend (Express) und Frontend (React)
#  gemeinsam ausliefert.
# ─────────────────────────────────────────────────────────────────────────────

ARG NODE_VERSION=22-alpine

# ---------- 1) Abhängigkeiten & Build ---------------------------------------
FROM node:${NODE_VERSION} AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci --no-audit --no-fund

COPY backend backend
COPY frontend frontend
RUN npm run build

# ---------- 2) Nur Produktions-Abhängigkeiten des Backends -----------------
FROM node:${NODE_VERSION} AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci --omit=dev --workspace backend --include-workspace-root=false --no-audit --no-fund

# ---------- 3) Laufzeit -----------------------------------------------------
FROM node:${NODE_VERSION} AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/app/data \
    BRANDING_CONFIG_PATH=/app/config/branding.json \
    BRANDING_ASSETS_DIR=/app/config/assets \
    FRONTEND_DIST_DIR=/app/public
WORKDIR /app

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/backend/package.json ./backend/package.json
COPY --from=build --chown=node:node /app/backend/dist ./backend/dist
COPY --from=build --chown=node:node /app/frontend/dist ./public
# Standard-Branding – wird beim Start nach /app/config kopiert, falls dort noch nichts liegt.
COPY --chown=node:node config ./config-default
COPY --chmod=755 docker/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN mkdir -p /app/data /app/config && chown -R node:node /app/data /app/config

USER node
EXPOSE 3000
VOLUME ["/app/data", "/app/config"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "--disable-warning=ExperimentalWarning", "backend/dist/server.js"]
