# ---------- BUILD STAGE ----------
FROM node:20-alpine AS builder

WORKDIR /app

# copiar dependencias primero (mejor cache)
COPY package*.json ./

RUN npm ci

# copiar código fuente
COPY . .

# build producción
RUN npm run build -- --configuration production


# ---------- RUNTIME STAGE ----------
FROM nginx:alpine

# eliminar config default
RUN rm /etc/nginx/conf.d/default.conf

# copiar configuración nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

# copiar build de Angular
COPY --from=builder /app/dist/muni-app/browser /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]