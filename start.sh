#!/bin/sh
set -eu

PB_DIR="/app/pb_data"
PB_DB="${PB_DIR}/data.db"
LITESTREAM_CONFIG="/app/litestream.yml"

mkdir -p "$PB_DIR"

strip_quotes() {
  val="$1"
  val="${val#\"}"
  val="${val%\"}"
  val="${val#\'}"
  val="${val%\'}"
  printf '%s' "$val"
}

[ -n "${B2_BUCKET_NAME:-}" ] && export B2_BUCKET_NAME="$(strip_quotes "$B2_BUCKET_NAME")"
[ -n "${B2_ENDPOINT:-}" ] && export B2_ENDPOINT="$(strip_quotes "$B2_ENDPOINT")"
[ -n "${B2_REGION:-}" ] && export B2_REGION="$(strip_quotes "$B2_REGION")"
[ -n "${B2_KEY_ID:-}" ] && export B2_KEY_ID="$(strip_quotes "$B2_KEY_ID")"
[ -n "${B2_APPLICATION_KEY:-}" ] && export B2_APPLICATION_KEY="$(strip_quotes "$B2_APPLICATION_KEY")"

HAS_B2=0
if [ -n "${B2_BUCKET_NAME:-}" ] && [ -n "${B2_ENDPOINT:-}" ] && [ -n "${B2_KEY_ID:-}" ] && [ -n "${B2_APPLICATION_KEY:-}" ]; then
  HAS_B2=1
fi

if [ -n "${B2_BUCKET_NAME:-}" ] && [ "$HAS_B2" -eq 1 ]; then
  if [ -z "${B2_REGION:-}" ]; then
    DERIVED_REGION="$(printf '%s' "$B2_ENDPOINT" | sed -nE 's#.*s3\.([a-z0-9-]+)\.backblazeb2\.com.*#\1#Ip')"
    if [ -n "$DERIVED_REGION" ]; then
      export B2_REGION="$DERIVED_REGION"
      echo "[start.sh] B2_REGION avtomatik təyin edildi: $B2_REGION"
    else
      export B2_REGION="us-west-004"
      echo "[start.sh] B2_REGION təyin edilməyib, standart dəyər istifadə olunur: $B2_REGION"
    fi
  fi
  if printf '%s' "$B2_ENDPOINT" | grep -Eiq '^https?://(www\.|s3\.|api[0-9]*\.|f[0-9]+\.)?backblazeb2\.com(/.*)?$|^backblazeb2\.com(/.*)?$'; then
    export B2_ENDPOINT="https://s3.${B2_REGION}.backblazeb2.com"
    echo "[start.sh] B2_ENDPOINT S3 formatına düzəldildi: $B2_ENDPOINT"
  fi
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
