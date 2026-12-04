#!/usr/bin/env bash
# Smoke interne émulateur — base synthétique internalqa, assertions UIAutomator.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ARTIFACT_DIR="${ANDROID_INTERNAL_ARTIFACT_DIR:-$ROOT/android-internal-artifacts}"
PACKAGE="${ANDROID_INTERNAL_PACKAGE:-lifequest.renaissance.internalqa}"
APK="${ANDROID_INTERNAL_APK:-$ROOT/android/app/build/outputs/apk/release/app-release.apk}"
UIA="$ROOT/scripts/android-internal-uiautomator.py"
mkdir -p "$ARTIFACT_DIR"
ASSERT_LOG="$ARTIFACT_DIR/assertions.txt"
: > "$ASSERT_LOG"

log() { echo "[android-internal-smoke] $*"; tee -a "$ASSERT_LOG"; }
fail() { echo "[android-internal-smoke] FAIL: $*" | tee -a "$ASSERT_LOG" >&2; exit 1; }

adb wait-for-device
adb shell 'while [[ -z $(getprop sys.boot_completed) ]]; do sleep 2; done'
log "Émulateur prêt"

if [[ ! -f "$APK" ]]; then
  fail "APK introuvable: $APK"
fi

adb install -r "$APK"
adb shell pm clear "$PACKAGE" || true
adb shell pm grant "$PACKAGE" android.permission.POST_NOTIFICATIONS 2>/dev/null || true

adb shell am force-stop "$PACKAGE" || true
adb shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1
sleep 14
adb exec-out screencap -p > "$ARTIFACT_DIR/01-launch.png"
log "Capture lancement"

python3 "$UIA" wait "Chronos" 60 || python3 "$UIA" wait "Priorités du jour" 40 || python3 "$UIA" wait "Accueil" 40
log "ASSERT boot camp — contenu visible"
adb exec-out screencap -p > "$ARTIFACT_DIR/02-camp.png"

log "OFFLINE — wifi/data off"
adb shell svc wifi disable >/dev/null 2>&1 || true
adb shell svc data disable >/dev/null 2>&1 || true
adb shell am force-stop "$PACKAGE" || true
adb shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1
sleep 10
python3 "$UIA" wait "Quêtes" 35 || fail "offline boot — navigation absente"
adb exec-out screencap -p > "$ARTIFACT_DIR/03-offline.png"
log "ASSERT offline — app utilisable"
adb shell svc wifi enable >/dev/null 2>&1 || true
adb shell svc data enable >/dev/null 2>&1 || true

python3 "$UIA" tap-tab camp
python3 "$UIA" tap-text "Chronos" || python3 "$UIA" tap-text "Défis chronométrés"
sleep 3
adb exec-out screencap -p > "$ARTIFACT_DIR/04-chronos.png"
python3 "$UIA" assert-texts "Défis chronométrés" || fail "écran chronos"
log "ASSERT chronos"

adb shell input keyevent KEYCODE_BACK
sleep 2

python3 "$UIA" tap-tab goals
python3 "$UIA" assert-texts "Vape" "Alcool" "Sport" "Proches" "Sans écran" "Pornographie" "Divers"
adb exec-out screencap -p > "$ARTIFACT_DIR/05-seven-habits.png"
log "ASSERT 7 habitudes (grille Quêtes)"

python3 "$UIA" tap-tab stats
python3 "$UIA" assert-texts "Vue d'ensemble" || python3 "$UIA" assert-texts "Calendrier"
adb exec-out screencap -p > "$ARTIFACT_DIR/06-bilan.png"
log "ASSERT bilan"

python3 "$UIA" tap-tab adventure
python3 "$UIA" assert-texts "Forge" || python3 "$UIA" assert-texts "Royaume"
adb exec-out screencap -p > "$ARTIFACT_DIR/07-royaume.png"
log "ASSERT royaume"

python3 "$UIA" tap-tab character
python3 "$UIA" assert-texts "Compétences" || python3 "$UIA" assert-texts "Équipement"
adb exec-out screencap -p > "$ARTIFACT_DIR/08-hero.png"
log "ASSERT héros"

python3 "$UIA" tap-tab camp
python3 "$UIA" wait "Or" 25 || fail "wallet chip absent"
adb exec-out screencap -p > "$ARTIFACT_DIR/09-wallet.png"
log "ASSERT wallet visible"

log "FORCE-CLOSE + relance"
adb shell am force-stop "$PACKAGE"
sleep 2
adb shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1
sleep 12
python3 "$UIA" wait "Accueil" 35 || python3 "$UIA" wait "Chronos" 35
adb exec-out screencap -p > "$ARTIFACT_DIR/10-after-force-close.png"
log "ASSERT force-close OK"

adb logcat -d > "$ARTIFACT_DIR/logcat.txt" || true

if grep -Eai 'FATAL EXCEPTION|AndroidRuntime.*FATAL|SQLiteException|SQLiteBlobTooBigException' "$ARTIFACT_DIR/logcat.txt" | grep -v 'dumpstate' | head -5 | grep -q .; then
  grep -Eai 'FATAL EXCEPTION|SQLiteException' "$ARTIFACT_DIR/logcat.txt" | head -20 | tee -a "$ASSERT_LOG" >&2
  fail "crash ou erreur SQLite dans logcat"
fi

PID="$(adb shell pidof "$PACKAGE" | tr -d '\r' || true)"
if [[ -z "$PID" ]]; then
  fail "Process $PACKAGE inactif après smoke"
fi

log "Smoke OK — pid $PID"
log "Artefacts: $ARTIFACT_DIR"
ls -la "$ARTIFACT_DIR"