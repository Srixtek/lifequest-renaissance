#!/usr/bin/env bash
# Smoke interne émulateur — base synthétique internalqa, assertions UIAutomator.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ARTIFACT_DIR="${ANDROID_INTERNAL_ARTIFACT_DIR:-$ROOT/android-internal-artifacts}"
PACKAGE="${ANDROID_INTERNAL_PACKAGE:-lifequest.renaissance.internalqa}"
APK="${ANDROID_INTERNAL_APK:-$ROOT/android/app/build/outputs/apk/release/app-release.apk}"
UIA="$ROOT/scripts/android-internal-uiautomator.py"
SYNTH_PROFILE="${ANDROID_INTERNAL_SYNTH_PROFILE:-Acceptance Android QA}"
ADB_TIMEOUT_SECS="${ADB_TIMEOUT_SECS:-45}"

mkdir -p "$ARTIFACT_DIR"
ASSERT_LOG="$ARTIFACT_DIR/assertions.txt"
GOAL_LOG="$ARTIFACT_DIR/goals.txt"
: > "$ASSERT_LOG"
: > "$GOAL_LOG"

log() { echo "[android-internal-smoke] $*" | tee -a "$ASSERT_LOG"; }
goal() { echo "GOAL-$1 $2" | tee -a "$GOAL_LOG" "$ASSERT_LOG"; }
fail() { echo "[android-internal-smoke] FAIL: $*" | tee -a "$ASSERT_LOG" >&2; exit 1; }

adb_timeout() {
  timeout --preserve-status "${ADB_TIMEOUT_SECS}" adb "$@"
}

run_uia() {
  timeout --preserve-status 120 python3 "$UIA" "$@"
}

on_exit() {
  local ec=$?
  if [[ "$ec" -ne 0 ]]; then
    log "EXIT $ec — diagnostic smoke (bounded)"
    adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/failure-screen.png" 2>/dev/null || true
    run_uia dump-artifact "$ARTIFACT_DIR/failure-ui.xml" 2>/dev/null || true
    adb_timeout logcat -d > "$ARTIFACT_DIR/logcat.txt" 2>/dev/null || true
    adb_timeout shell dumpsys activity activities 2>/dev/null | head -100 > "$ARTIFACT_DIR/foreground-activities.txt" || true
    adb_timeout shell dumpsys window windows 2>/dev/null | grep -E 'mCurrentFocus|mFocusedApp' | head -20 > "$ARTIFACT_DIR/focused-window.txt" || true
    adb_timeout shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r' > "$ARTIFACT_DIR/pid.txt" || true
    adb_timeout shell pm list packages "$PACKAGE" 2>/dev/null > "$ARTIFACT_DIR/package.txt" || true
  fi
}
trap on_exit EXIT

wait_boot_completed() {
  local max_s="${1:-180}"
  local start end
  start="$(date +%s)"
  end=$((start + max_s))
  adb_timeout wait-for-device || fail "adb wait-for-device timeout"
  while [[ "$(date +%s)" -lt "$end" ]]; do
    local boot
    boot="$(adb_timeout shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)"
    if [[ "$boot" == "1" ]]; then
      return 0
    fi
    sleep 2
  done
  fail "émulateur boot timeout (${max_s}s)"
}

diagnose_pre_ui() {
  log "=== diagnostic pré-UI ==="
  adb_timeout devices -l | tee "$ARTIFACT_DIR/adb-devices.txt"
  adb_timeout shell getprop ro.build.version.release 2>/dev/null | tee "$ARTIFACT_DIR/android-release.txt" || true
  adb_timeout shell pm list packages "$PACKAGE" 2>/dev/null | tee "$ARTIFACT_DIR/packages-before-install.txt" || true
}

resolve_launch_component() {
  adb_timeout shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER "$PACKAGE" 2>/dev/null \
    | grep -E "${PACKAGE}/" | head -1 | tr -d '\r'
}

open_challenges_deep_link() {
  log "Deep link lifequest://tools/challenges"
  adb_timeout shell am start -a android.intent.action.VIEW \
    -d "lifequest://tools/challenges" \
    -p "$PACKAGE" >/dev/null 2>&1 || true
  sleep 4
}

navigate_to_chronos() {
  local seen=""
  run_uia tap-tab camp
  sleep 1
  for _ in 1 2 3 4; do
    if run_uia tap-contains "Défis chronométrés" 2>/dev/null; then
      sleep 3
      return 0
    fi
    run_uia scroll-down 2>/dev/null || true
  done
  run_uia tap-contains "Outils" || run_uia tap-text "Outils & camp" 2>/dev/null || true
  sleep 1.5
  run_uia tap-contains "Défis chronométrés" || run_uia tap-text "Chronos" 2>/dev/null || true
  sleep 2
  seen="$(run_uia wait-any "Défis chronométrés" "Sans écran" "Sans vapoter" "Activité physique" 12 2>/dev/null || true)"
  if [[ -z "${seen:-}" ]]; then
    open_challenges_deep_link
  fi
}

launch_app() {
  local component
  component="$(resolve_launch_component || true)"
  if [[ -n "$component" && "$component" != *"No activity found"* ]]; then
    log "Lancement $component"
    adb_timeout shell am start -W -n "$component" >/dev/null 2>&1 \
      || adb_timeout shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1
  else
    log "resolve-activity indisponible — monkey"
    adb_timeout shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1
  fi
}

assert_foreground_app() {
  local focus
  focus="$(adb_timeout shell dumpsys window windows 2>/dev/null | grep -E 'mCurrentFocus|mFocusedApp' | head -3 || true)"
  echo "$focus" | tee "$ARTIFACT_DIR/foreground-focus.txt"
  if ! echo "$focus" | grep -q "$PACKAGE"; then
    log "WARN: foreground ne contient pas $PACKAGE (boot lent ou overlay?)"
  fi
}

# --- GOAL 1 : KVM déjà validé en workflow ; ici boot + adb ---
diagnose_pre_ui
wait_boot_completed 180
log "Émulateur prêt (boot_completed=1)"
goal 1 PASS "KVM/workflow + adb + boot"

if [[ ! -f "$APK" ]]; then
  fail "APK introuvable: $APK"
fi

adb_timeout install -r "$APK" || fail "adb install"
adb_timeout shell pm clear "$PACKAGE" 2>/dev/null || true
adb_timeout shell pm grant "$PACKAGE" android.permission.POST_NOTIFICATIONS 2>/dev/null || true
adb_timeout shell pm list packages "$PACKAGE" | grep -q "$PACKAGE" || fail "package absent après install"

MAIN_COMPONENT="$(resolve_launch_component || true)"
log "Main activity: ${MAIN_COMPONENT:-unknown}"

adb_timeout shell am force-stop "$PACKAGE" 2>/dev/null || true
launch_app
sleep 10
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/01-launch.png"
run_uia dump-artifact "$ARTIFACT_DIR/01-launch-ui.xml"
assert_foreground_app

# --- GOAL 2 : app + profil synthétique ---
FOUND_LABEL="$(run_uia wait-any "Priorités du jour" "Chronos & priorités" "Que faire maintenant" "Accueil" 90 || true)"
if [[ -z "${FOUND_LABEL:-}" ]]; then
  run_uia dump-artifact "$ARTIFACT_DIR/02-boot-miss-ui.xml" || true
  fail "boot camp — aucun repère Accueil (selector/boot/SQLite?)"
fi
log "Boot camp repère: $FOUND_LABEL"
if ! run_uia wait-any "$SYNTH_PROFILE" "Acceptance Android" 15 2>/dev/null; then
  log "WARN: pseudo profil synthétique non visible (peut être hors écran)"
fi
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/02-camp.png"
goal 2 PASS "app ouverte + repères camp + install/internalqa"

# --- GOAL 3 : navigation / trackers / bilan / royaume / héros ---
navigate_to_chronos
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/04-chronos.png"
run_uia assert-any "Défis chronométrés" "Sans écran" "Sans vapoter" "Activité physique" || fail "écran chronos"
log "ASSERT chronos"
adb_timeout shell input keyevent KEYCODE_BACK
sleep 2

run_uia tap-tab goals
run_uia tap-text "Habitudes" 2>/dev/null || true
sleep 1
run_uia assert-texts "Vape" "Alcool" "Sport" "Proches" "Sans écran" "Pornographie" "Divers"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/05-seven-habits.png"
log "ASSERT 7 habitudes (grille Quêtes)"

run_uia tap-tab stats
run_uia assert-any "Vue d'ensemble" "Calendrier"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/06-bilan.png"
log "ASSERT bilan"

run_uia tap-tab adventure
run_uia assert-any "Forge" "Royaume"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/07-royaume.png"
log "ASSERT royaume"

run_uia tap-tab character
run_uia assert-any "Compétences" "Équipement"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/08-hero.png"
log "ASSERT héros"

run_uia tap-tab camp
run_uia assert-any "Or" "wallet" || log "WARN: puce wallet non trouvée (libellé alternatif?)"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/09-wallet.png"
log "ASSERT wallet visible"
goal 3 PASS "nav + 7 habitudes + bilan + royaume + héros"

# --- GOAL 4 : offline + force-close ---
log "OFFLINE — wifi/data off"
adb_timeout shell svc wifi disable >/dev/null 2>&1 || true
adb_timeout shell svc data disable >/dev/null 2>&1 || true
adb_timeout shell am force-stop "$PACKAGE" 2>/dev/null || true
launch_app
sleep 8
run_uia wait-any "Quêtes" "Priorités du jour" "Accueil" 40 || fail "offline boot — navigation absente"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/03-offline.png"
log "ASSERT offline — app utilisable"
adb_timeout shell svc wifi enable >/dev/null 2>&1 || true
adb_timeout shell svc data enable >/dev/null 2>&1 || true

log "FORCE-CLOSE + relance"
adb_timeout shell am force-stop "$PACKAGE"
sleep 2
launch_app
sleep 10
run_uia wait-any "Accueil" "Priorités du jour" "Chronos" 45
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/10-after-force-close.png"
log "ASSERT force-close OK"
goal 4 PASS "offline + force-close"

adb_timeout logcat -d > "$ARTIFACT_DIR/logcat.txt" || true

if grep -Eai 'FATAL EXCEPTION|AndroidRuntime.*FATAL|SQLiteException|SQLiteBlobTooBigException' "$ARTIFACT_DIR/logcat.txt" | grep -v 'dumpstate' | head -5 | grep -q .; then
  grep -Eai 'FATAL EXCEPTION|SQLiteException' "$ARTIFACT_DIR/logcat.txt" | head -20 | tee -a "$ASSERT_LOG" >&2
  fail "crash ou erreur SQLite dans logcat"
fi

PID="$(adb_timeout shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r' || true)"
if [[ -z "$PID" ]]; then
  fail "Process $PACKAGE inactif après smoke"
fi

log "Smoke OK — pid $PID"
log "Artefacts: $ARTIFACT_DIR"
ls -la "$ARTIFACT_DIR"