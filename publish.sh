#!/bin/bash

set -e

VERSION=${1:-latest}
DOCKER_USER="rizomatico"

echo "🚀 Publicando imágenes en Docker Hub..."
echo "📦 Versión: $VERSION"
echo ""

# Login (solo si no estás autenticado)
docker login

# Construir imágenes
echo "🔨 Construyendo API..."
docker build -t $DOCKER_USER/muni-api:$VERSION ./backend

echo "🔨 Construyendo WEB..."
docker build -t $DOCKER_USER/muni-web:$VERSION ./frontend

# Subir imágenes
echo "📤 Subiendo API..."
docker push $DOCKER_USER/muni-api:$VERSION

echo "📤 Subiendo WEB..."
docker push $DOCKER_USER/muni-web:$VERSION

# Actualizar latest solo si VERSION no es latest
if [ "$VERSION" != "latest" ]; then
  echo "🔖 Actualizando tag latest..."

  docker tag $DOCKER_USER/muni-api:$VERSION $DOCKER_USER/muni-api:latest
  docker tag $DOCKER_USER/muni-web:$VERSION $DOCKER_USER/muni-web:latest

  docker push $DOCKER_USER/muni-api:latest
  docker push $DOCKER_USER/muni-web:latest
fi

echo ""
echo "📊 Imágenes generadas:"
docker images | grep muni-

echo ""
echo "✅ Imágenes publicadas correctamente"
echo ""
echo "Servidor puede actualizar con:"
echo "docker compose -f docker-compose.dist.yml pull && docker compose -f docker-compose.dist.yml up -d"
