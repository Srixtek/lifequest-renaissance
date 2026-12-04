#!/usr/bin/env bash
# Smoke interne émulateur — base synthétique, jamais sauvegarde utilisateur.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ARTIFACT_DIR="${ANDROID_INTERNAL_ARTIFACT_DIR:-$ROOT/android-internal-artifacts}"
PACKAGE="${ANDROID_INTERNAL_PACKAGE:-lifequest.renaissance}"
APK="${ANDROID_INTERNAL_APK:-$ROOT/android/app/build/outputs/apk/debug/app-debug.apk}"
mkdir -p "$ARTIFACT_DIR"

log() { echo "[android-internal-smoke] $*"; }

adb wait-for-device
adb shell 'while [[ -z $(getprop sys.boot_completed) ]]; do sleep 2; done'
log "Émulateur prêt"

if [[ ! -f "$APK" ]]; then
  echo "APK introuvable: $APK" >&2
  exit 1
fi

adb install -r "$APK"
adb shell pm clear "$PACKAGE" || true
adb shell pm grant "$PACKAGE" android.permission.POST_NOTIFICATIONS 2>/dev/null || true

adb shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1
sleep 12
adb exec-out screencap -p > "$ARTIFACT_DIR/01-launch.png"
log "Capture lancement"

# Navigation basique (tabs Camp / Quêtes / Stats) — coordonnées centre-bas standard 360×800.
for i in 1 2 3 4 5; do
  adb shell input tap 72 760
  sleep 2
  adb shell input tap $((72 + i * 60)) 760
  sleep 3
  adb exec-out screencap -p > "$ARTIFACT_DIR/tab-$i.png"
done

adb logcat -d > "$ARTIFACT_DIR/logcat.txt" || true
PID="$(adb shell pidof "$PACKAGE" | tr -d '\r' || true)"
if [[ -z "$PID" ]]; then
  echo "Process $PACKAGE non actif après smoke" >&2
  exit 1
fi
log "Smoke OK — pid $PID — artefacts: $ARTIFACT_DIR"
ls -la "$ARTIFACT_DIR"