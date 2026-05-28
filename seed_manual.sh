#!/bin/bash

# --- CONFIGURACIÓN ---
EMAIL="admin@municipio.gob.mx"
PASS="hPEn7i9vAKHx5seG"
NAME="Administrador/a del Portal"
ROLE="ADMIN"

echo "🚀 Iniciando Seed Manual para Snapshot v4.0..."

# 1. Generar el Hash usando la API (para que coincida la versión de bcrypt)
echo "🔑 Generando hash de seguridad..."
HASH=$(docker compose exec -T api node -e "console.log(require('bcrypt').hashSync('$PASS', 10))")

# Limpiar posibles espacios o saltos de línea del hash
HASH=$(echo $HASH | tr -d '\r\n')

echo "📡 Inyectando usuario en la base de datos..."

# 2. Ejecutar el SQL usando Dollar Quoting ($$) para evitar errores de escape
docker compose exec -T db psql -U admin_muni -d muni_db -c "
INSERT INTO users (id, email, password, \"fullName\", role, \"isActive\", \"createdAt\", \"updatedAt\")
VALUES (
  gen_random_uuid(),
  '$EMAIL',
  '$HASH',
  '$NAME',
  '$ROLE',
  true,
  NOW(),
  NOW()
)
ON CONFLICT (email) DO UPDATE SET
  password = EXCLUDED.password,
  \"fullName\" = EXCLUDED.\"fullName\",
  role = EXCLUDED.role,
  \"updatedAt\" = NOW();
"

echo "✅ Proceso terminado. Ya puedes loguearte con:"
echo "📧 Usuario: $EMAIL"
echo "🔒 Password: $PASS"
