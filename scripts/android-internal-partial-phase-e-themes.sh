#!/usr/bin/env bash
# Parcours UIA ciblé Phase E — palettes (sans assembleRelease ni GOAL complets).
# Usage : APK internalqa déjà installé (artefact CI) puis :
#   ./scripts/android-internal-partial-phase-e-themes.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PACKAGE="${ANDROID_INTERNAL_PACKAGE:-lifequest.renaissance.internalqa}"
run_uia() { python3 "$ROOT/scripts/android-internal-uiautomator.py" "$@"; }
run_uia_long() { python3 "$ROOT/scripts/android-internal-uiautomator.py" "$@"; }

open_deep_link() {
  adb shell am start -a android.intent.action.VIEW -d "lifequest://${1}" "$PACKAGE" >/dev/null 2>&1 || true
  sleep 2
}

log() { echo "[partial-phase-e-themes] $*"; }

for pair in emeraude:Émeraude obsidienne:Obsidienne ambre:Ambre; do
  slug="${pair%%:*}"
  label="${pair#*:}"
  log "theme $label"
  open_deep_link "settings/appearance"
  run_uia_long scroll-until-testid "theme-pick-${slug}" 14
  run_uia tap-testid "theme-pick-${slug}" 20
  sleep 2
  run_uia assert-theme-pick-selected "${slug}" 25
  open_deep_link "camp"
  sleep 2
  run_uia assert-testid-text lifestyle-active-theme-id "${slug}" 35
done

log "OK — sélection accessibility + palette Accueil"