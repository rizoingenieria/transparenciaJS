#!/bin/bash

set -e

COMPOSE_FILE="docker-compose.dist.yml"

echo "🚀 Actualizando contenedores..."

echo "📥 Descargando últimas imágenes..."
docker compose -f $COMPOSE_FILE pull

echo "🔄 Recreando contenedores..."
docker compose -f $COMPOSE_FILE up -d --remove-orphans

echo "🧹 Limpiando imágenes antiguas..."
docker image prune -f

echo "📊 Estado actual:"
docker compose -f $COMPOSE_FILE ps

echo "✅ Deploy terminado"