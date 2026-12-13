#!/bin/bash
# Aura Desktop — Instalador opcional del tema completo Golden Gate Liquid Glass
# Fuente canónica: https://github.com/AURA-Desktop/macos-golden-gate-liquid-kde (GPL-3.0)
set -euo pipefail

DEST="${HOME}/.local/share/aura-liquid-glass"
REPO="https://github.com/AURA-Desktop/macos-golden-gate-liquid-kde.git"

echo "[AURA] Descargando tema Liquid Glass desde ${REPO}..."
if [ -d "$DEST/.git" ]; then
    git -C "$DEST" pull --ff-only
else
    git clone --depth 1 "$REPO" "$DEST"
fi

echo "[AURA] Ejecutando instalador Golden Gate Liquid Glass..."
cd "$DEST"
python3 ./install
