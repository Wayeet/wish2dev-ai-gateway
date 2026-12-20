#!/bin/sh
set -e

# Branding-Konfiguration beim ersten Start in das (ggf. leere) Volume kopieren.
CONFIG_DIR="$(dirname "${BRANDING_CONFIG_PATH:-/app/config/branding.json}")"
ASSETS_DIR="${BRANDING_ASSETS_DIR:-/app/config/assets}"

if [ ! -f "${BRANDING_CONFIG_PATH:-/app/config/branding.json}" ]; then
  echo "ℹ️  Keine branding.json gefunden – Standard-Branding wird nach ${CONFIG_DIR} kopiert."
  mkdir -p "${CONFIG_DIR}"
  cp /app/config-default/branding.json "${BRANDING_CONFIG_PATH:-/app/config/branding.json}"
fi

if [ ! -d "${ASSETS_DIR}" ] || [ -z "$(ls -A "${ASSETS_DIR}" 2>/dev/null)" ]; then
  mkdir -p "${ASSETS_DIR}"
  cp -n /app/config-default/assets/* "${ASSETS_DIR}/" 2>/dev/null || true
fi

exec "$@"
