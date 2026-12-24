#!/bin/sh
set -eu

PB_DIR="/app/pb_data"
PB_DB="${PB_DIR}/data.db"
LITESTREAM_CONFIG="/app/litestream.yml"

mkdir -p "$PB_DIR"

HAS_B2=0
if [ -n "${B2_BUCKET_NAME:-}" ] && [ -n "${B2_ENDPOINT:-}" ] && [ -n "${B2_KEY_ID:-}" ] && [ -n "${B2_APPLICATION_KEY:-}" ]; then
  HAS_B2=1
fi

if [ -n "${B2_BUCKET_NAME:-}" ] && [ "$HAS_B2" -eq 1 ]; then
  echo "[start.sh] Backblaze B2 replikasından baza yoxlanılır..."
  litestream restore -config "$LITESTREAM_CONFIG" -if-db-not-exists -if-replica-exists "$PB_DB" || true
fi

if [ -n "${ADMIN_EMAIL:-}" ] && [ -n "${ADMIN_PASSWORD:-}" ]; then
  echo "[start.sh] PocketBase superuser hesabı sinxronlaşdırılır..."
  pocketbase superuser upsert "$ADMIN_EMAIL" "$ADMIN_PASSWORD" --dir="$PB_DIR"
fi

if [ "$HAS_B2" -eq 1 ]; then
  echo "[start.sh] PocketBase Litestream replikasiyası ilə başladılır (127.0.0.1:8090)..."
  litestream replicate -config "$LITESTREAM_CONFIG" -exec "pocketbase serve --http=127.0.0.1:8090 --dir=${PB_DIR}" &
else
  echo "[start.sh] PocketBase birbaşa arxa planda başladılır (127.0.0.1:8090)..."
  pocketbase serve --http=127.0.0.1:8090 --dir="$PB_DIR" &
fi

sleep 2

echo "[start.sh] 147 THFL Portal serveri başladılır (PORT=${PORT:-7860})..."
exec env PORT="${PORT:-7860}" npm start
