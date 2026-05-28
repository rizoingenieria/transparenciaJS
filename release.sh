#!/bin/bash

set -e

VERSION=$(git describe --tags --always)

echo "🚀 Publicando versión: $VERSION"

DOCKER_USER="rizomatico"

API_IMAGE="$DOCKER_USER/sistema-municipal-api"
WEB_IMAGE="$DOCKER_USER/sistema-municipal-web"

echo "🔐 Login en Docker Hub..."
docker login

echo "🔨 Construyendo BACKEND..."

docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t $API_IMAGE:$VERSION \
  -t $API_IMAGE:latest \
  -f backend/Dockerfile.prod \
  ./backend \
  --push

echo "🔨 Construyendo FRONTEND..."

docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t $WEB_IMAGE:$VERSION \
  -t $WEB_IMAGE:latest \
  -f frontend/Dockerfile.prod \
  ./frontend \
  --push

echo "✅ Publicación completada"
echo "📦 Backend: $API_IMAGE:$VERSION"
echo "📦 Frontend: $WEB_IMAGE:$VERSION"
