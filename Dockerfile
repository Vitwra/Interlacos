# Interlaços: site (React) e API (Node/Express) numa imagem só.
# O servidor entrega o site compilado e a API no mesmo endereço (o cookie de sessão pede isso).
#   docker build -t interlacos .
#   docker run -p 3001:3001 -v interlacos-dados:/data -e ADMINS=voce@exemplo.com interlacos

# ---------- 1. compila o site ----------
FROM node:24-alpine AS site
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 2. imagem final: só o necessário para rodar ----------
FROM node:24-alpine
ENV NODE_ENV=production \
    PORT=3001 \
    SITE_DIR=/app/site \
    DB_FILE=/data/db.json
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY backend/src ./src
COPY --from=site /app/frontend/dist /app/site

# dados (db.json e fotos) num volume; o processo não roda como root
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3001/api/saude || exit 1
CMD ["node", "src/server.js"]
