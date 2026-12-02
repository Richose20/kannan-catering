# One image = API + admin portal (/portal/) + APK download page (/). Build from the repository root.
FROM node:20-bookworm-slim AS admin
WORKDIR /admin
COPY admin/package*.json ./
RUN npm ci
COPY admin ./
RUN VITE_BASE=/portal/ npm run build

FROM node:20-bookworm-slim AS api
WORKDIR /api
COPY backend/package*.json ./
RUN npm ci
COPY backend ./
RUN npm run build && npm prune --omit=dev

FROM node:20-bookworm-slim
ENV NODE_ENV=production PORT=4000 CHROMIUM_PATH=/usr/bin/chromium ADMIN_DIST=/app/admin-dist DOWNLOADS_DIR=/app/downloads
# chromium renders quotation / receipt / report PDFs (Tamil needs real text shaping); fonts for Tamil + Latin
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-noto-core fonts-noto-ui-core fonts-noto-color-emoji ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY --from=api /api ./
COPY --from=admin /admin/dist /app/admin-dist
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh && mkdir -p /app/downloads uploads && chown -R node:node /app
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://localhost:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/app/docker-entrypoint.sh"]
