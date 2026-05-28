#!/bin/bash

set -e

VERSION=${1:-latest}

echo "🚀 Publicando imágenes en Docker Hub..."
echo "📦 Versión: $VERSION"
echo ""

# Login (solo si no estás autenticado)
docker login

# Construir imágenes
echo "🔨 Construyendo API..."
docker build -t rizomatico/muni-api:$VERSION ./api

echo "🔨 Construyendo WEB..."
docker build -t rizomatico/muni-web:$VERSION ./web

# Subir imágenes
echo "📤 Subiendo API..."
docker push rizomatico/muni-api:$VERSION

echo "📤 Subiendo WEB..."
docker push rizomatico/muni-web:$VERSION

# Actualizar latest también
docker tag rizomatico/muni-api:$VERSION rizomatico/muni-api:latest
docker tag rizomatico/muni-web:$VERSION rizomatico/muni-web:latest

docker push rizomatico/muni-api:latest
docker push rizomatico/muni-web:latest

echo ""
echo "✅ Imágenes publicadas correctamente"
echo ""
echo "Servidor puede actualizar con:"
echo "docker compose pull && docker compose up -d"