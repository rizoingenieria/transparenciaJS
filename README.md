# Portal Integral de Cumplimiento Legal
# Subsistema::Transparencia
# Guía de Instalación

## Requisitos
- Docker Desktop o Docker Engine + Docker Compose v2
- 4 GB RAM mínimo (8 GB recomendado por Ollama)
- Puertos disponibles: 80, 3000, 9000, 9001, 11434

## Pasos

### 1. Configurar variables de entorno
```bash
cp .env.example .env
# Edita .env con tus valores
```

### 2. Levantar los servicios
```bash
docker compose -f docker-compose.prod.yml up -d
```

### 3. Descargar el modelo de IA (primera vez)
```bash
docker exec muni_ai ollama pull qwen2.5:1.5b
```

### 4. Acceder al sistema
- **Portal web:** http://localhost
- **API:** http://localhost:3000
- **MinIO Console:** http://localhost:9001

## Actualizar a nueva versión
```bash
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
```

## Detener
```bash
docker compose -f docker-compose.prod.yml down
```

## Detener y eliminar datos (¡irreversible!)
```bash
docker compose -f docker-compose.prod.yml down -v
```