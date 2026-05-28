# ---------- BUILD STAGE ----------
FROM node:20-alpine AS builder

RUN apk add --no-cache openssl

WORKDIR /app

# dependencias
COPY package*.json ./
RUN npm ci

# código
COPY . .

# compilar NestJS
RUN npm run build


# ---------- PRODUCTION STAGE ----------
FROM node:20-alpine

RUN apk add --no-cache openssl

WORKDIR /app

# copiar dependencias instaladas
COPY --from=builder /app/node_modules ./node_modules

# copiar build
COPY --from=builder /app/dist ./dist

# copiar prisma (si existe)
COPY --from=builder /app/prisma ./prisma

EXPOSE 3000

# ✨ EL CAMBIO MÁGICO:
# 1. npx prisma migrate deploy: Revisa y aplica migraciones pendientes en GCP
# 2. node dist/main.js: Arranca tu servidor NestJS
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]