# Image épinglée par digest : un tag réécrit en amont ne change pas ce qui est construit.
FROM oven/bun:1.3.14-alpine@sha256:5acc90a93e91ff07bf72aa90a7c9f0fa189765aec90b47bdbf2152d2196383c0 AS base

WORKDIR /app

FROM base AS install

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM base AS build

COPY --from=install /app/node_modules ./node_modules
COPY . .
RUN bun run build

FROM base AS runner

# Correctifs de sécurité Alpine publiés depuis la construction de l'image de base.
RUN apk upgrade --no-cache

ENV NODE_ENV=production
ENV PORT=3000
ENV MODELS_CACHE_FILE=/app/.data/models-cache.json

# Le code appartient à root et reste en lecture seule pour l'utilisateur qui l'exécute ;
# seul le cache .data lui est accessible en écriture.
COPY --from=build /app/package.json ./
# Nitro includes the runtime dependencies it traces inside .output/server.
COPY --from=build /app/.output ./.output
COPY --from=build /app/scripts/refresh-cache.mjs ./scripts/refresh-cache.mjs

RUN mkdir -p /app/.data && chown bun:bun /app/.data && chmod 700 /app/.data
USER bun

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["bun", ".output/server/index.mjs"]
