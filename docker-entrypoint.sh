#!/bin/sh
set -e

echo "==> Checking database connection on postgres:5432..."
while ! nc -z postgres 5432; do
  sleep 1
done
echo "==> Database is reachable."

echo "==> Synchronizing database schema with Prisma..."
npx prisma db push --skip-generate || true

echo "==> Launching CampusFix application..."
exec "$@"
