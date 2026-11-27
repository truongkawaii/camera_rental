#!/bin/sh
# Isolated verification; never reads .env, mounts source, or uses Compose volumes.
set -eu
cd "$(dirname "$0")/.."
mode=${1:-all}
case "$mode" in all|typecheck|lint|test|build|integration) ;; *) echo 'Usage: sh scripts/verify.sh [all|typecheck|lint|test|build|integration]' >&2; exit 2;; esac
docker build -f verification/Dockerfile -t camera-rental-verification .
if [ "$mode" = integration ]; then
  db="camera-rental-verification-db-$$"
  trap 'docker rm -f -v "$db" >/dev/null 2>&1 || true' EXIT HUP INT TERM
  docker run -d --name "$db" --network none --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=verification -e POSTGRES_DB=camera_rental_test postgres:16-alpine -p 55439 >/dev/null
  attempts=0
  until docker exec "$db" pg_isready -U postgres -p 55439 >/dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 60 ]; then docker logs "$db"; exit 1; fi
    sleep 1
  done
  docker exec -i "$db" psql -v ON_ERROR_STOP=1 -U postgres -p 55439 -d camera_rental_test < backend/schema.sql
  docker run --rm --network "container:$db" -e PB_TEST_DATABASE_URL=postgresql://postgres:verification@127.0.0.1:55439/camera_rental_test camera-rental-verification integration
else
  docker run --rm --network none camera-rental-verification "$mode"
fi
