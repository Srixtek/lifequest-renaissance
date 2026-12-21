#!/usr/bin/env bash
# Smoke interne émulateur — base synthétique internalqa, navigation Lifestyle 5 onglets.
# M7 scénario 19 étapes (MASTERPIECE) :
#  1 KVM/boot  2 install+camp  3–5 onglets/chronos/habitudes  6 offline  7 force-close
#  8 écran succès  9 journal  10 claim ★  11 reopen  12 export  13 reset UI
#  14 onboarding  15 restore gate QA  16 compare points  17–19 logcat/pid/artefacts
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ARTIFACT_DIR="${ANDROID_INTERNAL_ARTIFACT_DIR:-$ROOT/android-internal-artifacts}"
PACKAGE="${ANDROID_INTERNAL_PACKAGE:-lifequest.renaissance.internalqa}"
APK="${ANDROID_INTERNAL_APK:-$ROOT/android/app/build/outputs/apk/release/app-release.apk}"
UIA="$ROOT/scripts/android-internal-uiautomator.py"
REDEMPTION_FIXTURE_BOOT="${ANDROID_INTERNAL_REDEMPTION_FIXTURE:-1}"
SYNTH_PROFILE="${ANDROID_INTERNAL_SYNTH_PROFILE:-Acceptance Android QA}"
if [[ "$REDEMPTION_FIXTURE_BOOT" == "1" ]]; then
  SYNTH_PROFILE="${ANDROID_INTERNAL_SYNTH_PROFILE:-Fixture90j}"
fi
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
  ANDROID_INTERNAL_PACKAGE="$PACKAGE" timeout --preserve-status 120 python3 "$UIA" "$@"
}

run_uia_long() {
  ANDROID_INTERNAL_PACKAGE="$PACKAGE" timeout --preserve-status 300 python3 "$UIA" "$@"
}

run_uia_xlong() {
  ANDROID_INTERNAL_PACKAGE="$PACKAGE" timeout --preserve-status 480 python3 "$UIA" "$@"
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

open_deep_link() {
  local path="${1#/}"
  local uri="lifequest://${path}"
  # adb shell interprète « & » hors guillemets device → query truncatée (ex. qaBody perdu).
  local uri_sq="${uri//\'/\'\\\'\'}"
  log "Deep link ${uri}"
  adb_timeout shell "am start -a android.intent.action.VIEW -d '${uri_sq}' -p '${PACKAGE}'" \
    >/dev/null 2>&1 || true
  sleep 4
}

# Même navigation qu'open_deep_link, sans stdout (évite pollution POINTS="$(read_lifestyle_points_wallet)").
open_deep_link_quiet() {
  local path="${1#/}"
  local uri="lifequest://${path}"
  local uri_sq="${uri//\'/\'\\\'\'}"
  echo "[android-internal-smoke] Deep link ${uri}" >> "$ASSERT_LOG"
  adb_timeout shell "am start -a android.intent.action.VIEW -d '${uri_sq}' -p '${PACKAGE}'" \
    >/dev/null 2>&1 || true
  sleep 4
}

open_settings_screen() {
  log "Navigation Paramètres (M0)"
  local uri
  for uri in settings "settings/index" "/settings"; do
    open_deep_link "$uri"
    if run_uia wait-testid lifestyle-settings-screen 25 2>/dev/null; then
      return 0
    fi
  done
  log "Deep link Paramètres inefficace — bouton ⚙ Accueil"
  open_deep_link "camp"
  sleep 2
  run_uia tap-testid lifestyle-settings-gear 25 \
    || run_uia tap-contains "Paramètres" \
    || fail "ouvrir Paramètres"
  sleep 2
  run_uia wait-testid lifestyle-settings-screen 40 \
    || fail "écran Paramètres introuvable"
}

navigate_to_chronos() {
  open_deep_link "tools/challenges"
}

tap_tab_or_route() {
  local tab="$1"
  if run_uia tap-tab "$tab" 2>/dev/null; then
    sleep 2
    return 0
  fi
  log "tap-tab ${tab} indisponible — deep link"
  open_deep_link "$tab"
  if [[ "$tab" == "journal" ]]; then
    sleep 4
  fi
}

navigate_objectives_missions_panel() {
  open_deep_link "objectives"
  sleep 3
  run_uia_long wait-testid objectives-section-missions 40 2>/dev/null || true
  run_uia_long tap-testid objectives-section-missions 25 2>/dev/null || true
  sleep 2
  run_uia_long wait-contains "Missions du jour" 50 2>/dev/null \
    || run_uia_long wait-testid daily-missions-accept-progress 40 2>/dev/null \
    || run_uia_long scroll-until-contains "Missions du jour" 18 2>/dev/null \
    || run_uia_long scroll-until-testid daily-missions-accept-progress 18 2>/dev/null \
    || run_uia_long scroll-until-contains "Chargement des missions" 14 2>/dev/null \
    || fail "objectifs — panneau missions introuvable (scroll)"
}

wait_sport_tracker_ready() {
  open_deep_link_quiet "habits?category=sport"
  sleep 2
  if run_uia_xlong wait-sport-tracker 165 2>/dev/null; then
    return 0
  fi
  open_deep_link "habits?category=sport"
  sleep 4
  run_uia_xlong wait-sport-tracker 120
}

wait_category_tracker_ready() {
  local cat="$1"
  local first=90
  local second=75
  if [[ "$cat" == "proches" || "$cat" == "divers" ]]; then
    first=150
    second=90
  elif [[ "$cat" == "sans_ecran" ]]; then
    first=120
    second=75
  fi
  open_deep_link_quiet "habits?category=${cat}"
  sleep 2
  if run_uia_long wait-tracker "$cat" "$first" 2>/dev/null; then
    return 0
  fi
  open_deep_link "habits?category=${cat}"
  sleep 3
  run_uia_long wait-tracker "$cat" "$second"
}

wait_accueil_missions_visible() {
  local label="${1:-accueil}"
  run_uia_long wait-testid camp-accueil-sections-ready 90 2>/dev/null \
    || run_uia_long wait-testid lifestyle-camp-scroll 45 2>/dev/null \
    || true
  run_uia scroll-camp-top 10 2>/dev/null || true
  run_uia scroll-until-testid camp-section-missions 12 2>/dev/null || true
  run_uia scroll-until-testid daily-missions-block 14 2>/dev/null || true
  if run_uia_xlong wait-daily-missions 180 2>/dev/null; then
    return 0
  fi
  wait_daily_missions_block_loaded && return 0
  run_uia wait-testid daily-missions-block 25 2>/dev/null \
    || run_uia wait-testid camp-section-missions 25 2>/dev/null \
    || run_uia wait-contains "terminées" 25 2>/dev/null \
    || run_uia wait-contains "Disponible" 25 2>/dev/null \
    || fail "${label} — missions accueil non visibles"
}

wait_daily_missions_block_loaded() {
  local attempt
  for attempt in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18; do
    if run_uia wait-testid daily-missions-accept-progress 8 2>/dev/null; then
      return 0
    fi
    if run_uia wait-contains "acceptées" 8 2>/dev/null; then
      return 0
    fi
    if run_uia wait-contains "Disponible" 8 2>/dev/null; then
      return 0
    fi
    if run_uia wait-contains "Aucune mission proposée" 6 2>/dev/null; then
      return 0
    fi
    if run_uia wait-testid daily-missions-loading 6 2>/dev/null; then
      sleep 8
      continue
    fi
    if run_uia wait-contains "Chargement des missions" 4 2>/dev/null; then
      sleep 8
      continue
    fi
    if (( attempt % 6 == 0 )); then
      open_deep_link "camp?qaEnsureAccueilMissions=1"
      sleep 4
    fi
    run_uia scroll-camp-top 6 2>/dev/null || true
    run_uia tap-testid daily-missions-retry 4 2>/dev/null \
      || run_uia tap-contains "Réessayer" 4 2>/dev/null \
      || true
    sleep 2
  done
  return 1
}

trigger_bundled_redemption_restore_camp() {
  open_deep_link "camp?qaBundledFixture=1&qaRestoreNonce=1"
  sleep 3
}

trigger_bundled_redemption_restore_phase_e() {
  # Checkpoint-2 (réf. Jest) : lifequest://camp?qaPhaseEFixture=1
  open_deep_link "settings"
  sleep 2
  open_deep_link "camp?qaPhaseEFixture=1&qaRestoreNonce=phase-e-align"
}

wait_bundled_redemption_restore() {
  local retrigger_path="${1:-camp?qaBundledFixture=1}"
  local strict_only_ready="${2:-0}"
  local attempt
  local saw_fixture=0
  for attempt in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    log "Attente restore fixture 90j (tentative $attempt/20)"
    if run_uia_long wait-testid camp-qa-redemption-ready 38 2>/dev/null; then
      return 0
    fi
    if run_uia wait-testid camp-qa-redemption-running 8 2>/dev/null; then
      sleep 12
      continue
    fi
    if [[ "$strict_only_ready" != "1" ]]; then
      if run_uia_long wait-any "Fixture90j" "$SYNTH_PROFILE" 20 2>/dev/null; then
        saw_fixture=1
        open_deep_link "camp?qaEnsureAccueilMissions=1&qaRestoreNonce=ensure-${attempt}"
        sleep 3
        if run_uia_long wait-testid camp-qa-redemption-ready 35 2>/dev/null; then
          return 0
        fi
        if run_uia wait-testid lifestyle-camp-scroll 22 2>/dev/null; then
          log "Fixture90j + accueil monté — restore post-U1 OK"
          return 0
        fi
      elif [[ "$saw_fixture" -eq 1 ]]; then
        if run_uia_long wait-testid camp-qa-redemption-ready 35 2>/dev/null; then
          return 0
        fi
        if run_uia wait-testid lifestyle-camp-scroll 22 2>/dev/null; then
          return 0
        fi
      fi
    fi
    if run_uia wait-testid qa-redemption-phase-e-running 5 2>/dev/null; then
      sleep 12
      continue
    fi
    if (( attempt == 10 && saw_fixture == 0 )); then
      open_deep_link "${retrigger_path}&qaRestoreNonce=retry"
      sleep 4
    fi
    sleep 3
  done
  return 1
}

# Journal Lifestyle (onglet tabs) — lecture timeline sans ouvrir la feuille note (M0 skip U1 seed).
navigate_lifestyle_journal_tab_light() {
  log "M0 journal — onglet Journal (lecture)"
  open_deep_link "camp"
  sleep 3
  run_uia tap-testid tab-journal 30 2>/dev/null || {
    open_deep_link "journal"
    sleep 4
  }
  sleep 2
  adb_timeout shell input keyevent 111 2>/dev/null || true
  sleep 0.5
  run_uia scroll-reset-settings 8 2>/dev/null || true
  run_uia wait-testid journal-timeline 25 2>/dev/null || run_uia wait-any "Journal" "Chronologie" 20 2>/dev/null || true
}

m0_journal_u1_seed_visible() {
  if run_uia wait-testid lifestyle-journal-qa-u1-seed-present 15 2>/dev/null; then
    return 0
  fi
  if run_uia wait-testid lifestyle-journal-timeline-note 8 2>/dev/null \
    && run_uia wait-contains "UpgradeU1seed" 6 2>/dev/null; then
    return 0
  fi
  if run_uia wait-contains "UpgradeU1seed" 6 2>/dev/null; then
    return 0
  fi
  run_uia fill-testid journal-day-search "UpgradeU1seed" 2>/dev/null || true
  sleep 1
  run_uia wait-contains "UpgradeU1seed" 12 2>/dev/null
}

# Journal Lifestyle (onglet tabs) — M0 / testID lifestyle-journal-*.
# Sur 320×640, « Notes du jour » est sous la ligne de flottaison (chronologie journal).
open_lifestyle_journal_tab() {
  log "M0 journal — Accueil puis onglet Journal"
  open_deep_link "camp"
  sleep 4
  run_uia tap-testid tab-journal 30 2>/dev/null || run_uia tap-tab journal 45 2>/dev/null || {
    log "M0 journal — deep link lifequest://journal (redirect tabs)"
    open_deep_link "journal"
    sleep 5
  }
  sleep 2
  run_uia wait-any "Journal" "Notes du jour" 20 2>/dev/null || true
  run_uia scroll-until-testid lifestyle-journal-add-note 12 2>/dev/null || true
  run_uia tap-testid lifestyle-journal-add-note 12 2>/dev/null || true
  run_uia scroll-until-testid lifestyle-journal-body 18 2>/dev/null \
    || run_uia scroll-until-testid lifestyle-journal-save 18 2>/dev/null \
    || {
      for _ in 1 2 3 4 5 6 7 8; do run_uia scroll-down 2>/dev/null || true; done
      run_uia wait-testid lifestyle-journal-body 15 2>/dev/null \
        || run_uia wait-contains "Notes du jour" 12 \
        || fail "journal Lifestyle (onglet tabs — Notes du jour hors écran ?)"
    }
}

read_lifestyle_points_wallet() {
  local timeout="${1:-25}"
  open_deep_link_quiet "camp"
  sleep 2
  run_uia tap-tab camp 12 >/dev/null 2>&1 || true
  sleep 1
  run_uia wait-any "Accueil" "Chronos actifs" "7 habitudes" 45 >/dev/null 2>&1 || true
  run_uia wait-testid lifestyle-points-total-text 30 >/dev/null 2>&1 \
    || run_uia wait-testid lifestyle-points-total 30 >/dev/null 2>&1 \
    || true
  run_uia read-points "$timeout"
}

# phase: pre = APK M6-R avant install-over (pas de testID post-refonte) ; post = HEAD courant.
m0_journal_confirm_entry() {
  local body="${1:-Notegatesmoke05}"
  local phase="${2:-post}"
  if [[ "$phase" == "post" ]] \
    && run_uia wait-testid lifestyle-journal-qa-u1-seed-present 10 2>/dev/null \
    && [[ "$body" == "UpgradeU1seed" ]]; then
    return 0
  fi
  run_uia scroll-reset-settings 6 2>/dev/null || true
  run_uia scroll-until-testid lifestyle-journal-save-ack 14 2>/dev/null \
    || run_uia scroll-until-contains "$body" 20 2>/dev/null \
    || run_uia scroll-until-testid lifestyle-journal-timeline-note 12 2>/dev/null \
    || run_uia scroll-until-testid lifestyle-journal-add-note 14 2>/dev/null \
    || true
  run_uia wait-testid lifestyle-journal-save-ack 35 \
    || run_uia wait-contains "Entrée enregistrée" 18 \
    || run_uia wait-contains "$body" 20 \
    && return 0
  return 1
}

m0_journal_commit_manual_sheet() {
  local body="$1"
  log "M0 journal — repli feuille note (save manuel gate internal)"
  adb_timeout shell input keyevent 111 2>/dev/null || true
  sleep 0.5
  open_lifestyle_journal_tab
  run_uia fill-testid lifestyle-journal-body "$body" lifestyle-journal-note-day-hint 30 \
    || fail "journal — champ note indisponible (feuille)"
  run_uia tap-testid lifestyle-journal-save 30 || fail "journal — bouton enregistrer"
  m0_journal_confirm_entry "$body" pre
}

m0_gate_journal_with_qa_commit() {
  local body="$1"
  local enc
  enc="$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1], safe=''))" "$body")"
  navigate_lifestyle_journal_tab_light
  if [[ "$UPGRADE_SKIP_FRESH_INSTALL" -eq 1 ]]; then
    if m0_journal_u1_seed_visible 2>/dev/null; then
      log "M0 journal — seed U1 présent (timeline/QA testID), commit Notegatesmoke05 ignoré"
      return 0
    fi
  fi
  log "M0 journal — QA commit (gate internal) saveNote"
  adb_timeout shell input keyevent 111 2>/dev/null || true
  sleep 0.5
  open_deep_link "journal/index?qaJournalCommit=1&qaBody=${enc}"
  sleep 8
  run_uia tap-testid tab-journal 15 2>/dev/null || true
  sleep 2
  adb_timeout shell input keyevent 111 2>/dev/null || true
  sleep 0.5
  if m0_journal_confirm_entry "$body" post; then
    return 0
  fi
  log "M0 journal — repli QA commit deep link"
  open_deep_link "journal/index?qaJournalCommit=1&qaBody=${enc}"
  sleep 10
  run_uia tap-testid tab-journal 15 2>/dev/null || true
  sleep 2
  m0_journal_confirm_entry "$body" post
}

# Données réelles sur l'APK précédent (évite faux positif upgrade 0→0 sans affaiblir GOAL U1).
m0_seed_journal_and_claim_star() {
  local body="${1:-Notegatesmoke05}"
  local enc
  enc="$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1], safe=''))" "$body")"
  log "GOAL U1 — seed journal + claim étoile sur build précédente (APK M6-R)"
  open_lifestyle_journal_tab
  open_deep_link "journal/index?qaJournalCommit=1&qaBody=${enc}"
  sleep 6
  run_uia tap-testid tab-journal 20 2>/dev/null || true
  sleep 2
  if ! m0_journal_confirm_entry "$body" pre; then
    log "GOAL U1 — repli qaJournalCommit deep link"
    open_deep_link "journal/index?qaJournalCommit=1&qaBody=${enc}"
    sleep 8
    run_uia tap-testid tab-journal 20 2>/dev/null || true
    sleep 2
    if ! m0_journal_confirm_entry "$body" pre; then
      m0_journal_commit_manual_sheet "$body" || fail "GOAL U1 seed — journal non confirmé"
    fi
  fi
  adb_timeout shell input keyevent 111 2>/dev/null || true
  sleep 0.5
  local before after delta claim_id="" attempt claim_try
  before="$(read_lifestyle_points_wallet 25)"
  # Evaluation étoiles asynchrone + chargement panel : même logique que M0 (first_journal | first_proches).
  for attempt in 1 2 3 4 5 6; do
    open_deep_link "achievements/lifestyle"
    sleep 5
    run_uia wait-testid lifestyle-achievement-families 50 2>/dev/null || true
    run_uia tap-testid lifestyle-achievement-filter-claimable 25 2>/dev/null || true
    sleep 2
    for claim_try in first_journal first_proches; do
      if run_uia scroll-until-testid "lifestyle-claim-star-${claim_try}" 16 2>/dev/null; then
        claim_id="$claim_try"
        break 2
      fi
    done
    open_deep_link "journal/index?qaJournalCommit=1&qaBody=${enc}"
    sleep 6
    sleep 4
  done
  if [[ -z "$claim_id" ]]; then
    after="$(read_lifestyle_points_wallet 25)"
    if [[ "$after" -ge 10 ]]; then
      log "GOAL U1 seed — solde déjà crédité ($after), skip claim"
      open_deep_link "camp"
      sleep 3
      return 0
    fi
    fail "GOAL U1 seed — bouton claim absent (first_journal ou first_proches)"
  fi
  run_uia tap-testid "lifestyle-claim-star-${claim_id}" 30 || fail "GOAL U1 seed — tap claim ${claim_id}"
  sleep 2
  after="$(read_lifestyle_points_wallet 25)"
  delta=$((after - before))
  if [[ "$delta" -lt 1 ]]; then
    run_uia wait-testid lifestyle-claim-ack 20 2>/dev/null \
      || run_uia wait-any "récupérée" "Étoile récupérée" 25 2>/dev/null \
      || true
    after="$(read_lifestyle_points_wallet 25)"
    delta=$((after - before))
  fi
  if [[ "$delta" -lt 1 ]]; then
    fail "GOAL U1 seed — claim ${claim_id} sans crédit points (avant=$before après=$after)"
  fi
  log "GOAL U1 seed terminé — claim ${claim_id}, points $before → $after (delta $delta)"
  open_deep_link "camp"
  sleep 3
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

UPGRADE_SKIP_FRESH_INSTALL=0
BUNDLED_FIXTURE_90J_CONFIRMED=0
PRIOR_APK="${ANDROID_INTERNAL_PRIOR_APK:-}"
if [[ -n "$PRIOR_APK" && -f "$PRIOR_APK" ]]; then
  log "=== UPGRADE TEST (install over prior build) ==="
  adb_timeout uninstall "$PACKAGE" 2>/dev/null || true
  adb_timeout shell pm clear "$PACKAGE" 2>/dev/null || true
  adb_timeout install "$PRIOR_APK" || fail "install APK précédent (M6-R)"
  adb_timeout shell pm grant "$PACKAGE" android.permission.POST_NOTIFICATIONS 2>/dev/null || true
  launch_app
  sleep 18
  run_uia wait-any "Accueil" "Chronos actifs" "7 habitudes" "Profil" 90 || fail "boot camp après APK précédent"
  POINTS_PRE="$(read_lifestyle_points_wallet 30)"
  if [[ -z "$POINTS_PRE" || "$POINTS_PRE" == "0" ]]; then
    m0_seed_journal_and_claim_star "UpgradeU1seed"
    POINTS_PRE="$(read_lifestyle_points_wallet 30)"
  fi
  log "Points avant upgrade: ${POINTS_PRE:-?}"
  if [[ -z "$POINTS_PRE" || "$POINTS_PRE" == "0" ]]; then
    fail "upgrade GOAL U1 — solde 0→0 insuffisant après seed journal+claim"
  fi
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/00-upgrade-before.png"
  adb_timeout install -r "$APK" || fail "install-over upgrade M7"
  launch_app
  sleep 15
  run_uia wait-any "Accueil" "Chronos actifs" "7 habitudes" 90 || fail "camp après install-over"
  POINTS_POST="$(read_lifestyle_points_wallet 30)"
  log "Points après upgrade: ${POINTS_POST:-?}"
  if [[ -z "$POINTS_PRE" || -z "$POINTS_POST" ]]; then
    fail "upgrade GOAL U1 — lecture points vide (UI ou registre)"
  fi
  if [[ "$POINTS_PRE" == "0" || "$POINTS_POST" == "0" ]]; then
    fail "upgrade GOAL U1 — solde nul après seed ou upgrade (PRE=$POINTS_PRE POST=$POINTS_POST)"
  fi
  if [[ "$POINTS_PRE" != "$POINTS_POST" ]]; then
    fail "upgrade — solde points changé ($POINTS_PRE → $POINTS_POST)"
  fi
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/00-upgrade-after.png"
  goal "U1" PASS "install-over prior → M7 sans perte points ($POINTS_PRE)"
  if [[ "$REDEMPTION_FIXTURE_BOOT" == "1" ]]; then
    log "=== Fixture 90j — restore bundlé post GOAL U1 ==="
    trigger_bundled_redemption_restore_camp
    wait_bundled_redemption_restore || fail "fixture 90j post-upgrade (bundled)"
    BUNDLED_FIXTURE_90J_CONFIRMED=1
    run_uia wait-any "Chronos actifs" "Priorités du jour" "7 habitudes" "Accueil" 60 \
      || fail "camp après fixture 90j"
  fi
  UPGRADE_SKIP_FRESH_INSTALL=1
fi

if [[ "$UPGRADE_SKIP_FRESH_INSTALL" -eq 1 ]]; then
  log "Suite smoke M0 sur base upgrade (pas de pm clear)"
else
  adb_timeout install -r "$APK" || fail "adb install"
  adb_timeout shell pm clear "$PACKAGE" 2>/dev/null || true
fi
adb_timeout shell pm grant "$PACKAGE" android.permission.POST_NOTIFICATIONS 2>/dev/null || true
adb_timeout shell pm list packages "$PACKAGE" | grep -q "$PACKAGE" || fail "package absent après install"

MAIN_COMPONENT="$(resolve_launch_component || true)"
log "Main activity: ${MAIN_COMPONENT:-unknown}"

adb_timeout shell am force-stop "$PACKAGE" 2>/dev/null || true
launch_app
sleep 15
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/01-launch.png"
run_uia dump-artifact "$ARTIFACT_DIR/01-launch-ui.xml"
assert_foreground_app

# --- GOAL 2 : app + profil synthétique ---
wait_camp_boot_markers() {
  run_uia wait-any "Chronos actifs" "Priorités du jour" "Chronos & priorités" "7 habitudes" "Accueil" 120 || true
}

FOUND_LABEL="$(wait_camp_boot_markers)"
if [[ -z "${FOUND_LABEL:-}" ]]; then
  log "Retry launch (boot JS/SQLite lent sur émulateur CI)"
  adb_timeout shell am force-stop "$PACKAGE" 2>/dev/null || true
  launch_app
  sleep 15
  FOUND_LABEL="$(wait_camp_boot_markers)"
fi
if [[ -z "${FOUND_LABEL:-}" ]]; then
  run_uia dump-artifact "$ARTIFACT_DIR/02-boot-miss-ui.xml" || true
  fail "boot camp — aucun repère Accueil (selector/boot/SQLite?)"
fi
log "Boot camp repère: $FOUND_LABEL"
if [[ "$REDEMPTION_FIXTURE_BOOT" == "1" ]]; then
  if [[ "$BUNDLED_FIXTURE_90J_CONFIRMED" -eq 1 ]]; then
    run_uia_long wait-any "Fixture90j" "$SYNTH_PROFILE" 60 2>/dev/null \
      || log "WARN: pseudo Fixture90j hors écran après relaunch — restore bundlé déjà confirmé"
  else
    run_uia_long wait-any "Fixture90j" "$SYNTH_PROFILE" 90 \
      || fail "fixture 90j — pseudo Fixture90j non visible au boot"
  fi
else
  if ! run_uia wait-any "$SYNTH_PROFILE" "Acceptance Android" 15 2>/dev/null; then
    log "WARN: pseudo profil synthétique non visible (peut être hors écran)"
  fi
fi
run_uia wait-testid lifestyle-camp-scroll 40 2>/dev/null || true
wait_accueil_missions_visible "boot camp"
sleep 2
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/02-camp.png"
cp "$ARTIFACT_DIR/02-camp.png" "$ARTIFACT_DIR/pilot-nocturne-accueil.png"
goal 2 PASS "app ouverte + repères camp + install/internalqa"

# --- GOAL 3 : navigation Lifestyle (5 onglets) ---
navigate_to_chronos
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/04-chronos.png"
run_uia assert-any "Défis chronométrés" "Sans écran" "Sans vapoter" "Activité physique" || fail "écran chronos"
log "ASSERT chronos"

tap_tab_or_route habits
sleep 2
open_deep_link "habits"
sleep 2
HABITS_WEEK_LIST=0
if run_uia wait-testid habits-week-list-root 55 2>/dev/null; then
  HABITS_WEEK_LIST=1
  log "Habitudes — liste semaine nocturne (habits-week-list-root)"
elif run_uia wait-testid habit-hub-root 55 2>/dev/null; then
  log "Habitudes — hub grille (habit-hub-root)"
else
  fail "écran Habitudes — ni habits-week-list-root ni habit-hub-root"
fi
run_uia wait-any "Habitudes" "habits-week-list-root" "habit-hub-root" 30 || fail "écran Habitudes / titres"
if [[ "$HABITS_WEEK_LIST" -eq 0 ]]; then
  run_uia_long assert-habit-hub 55
fi
run_uia_xlong assert-habit-trackers
open_deep_link "habits"
sleep 1
if [[ "$HABITS_WEEK_LIST" -eq 1 ]]; then
  run_uia wait-testid habits-week-list-root 40 || fail "liste semaine Habitudes avant capture"
else
  run_uia wait-testid habit-hub-root 40 || fail "hub Habitudes avant capture"
fi
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/05-seven-habits.png"
cp "$ARTIFACT_DIR/05-seven-habits.png" "$ARTIFACT_DIR/pilot-nocturne-habitudes.png"
log "ASSERT 7 habitudes (hub markers + écrans habit-tracker-*)"
# Sport en premier : la visite la plus sensible au chargement SQLite lent sur CI.
for cat in sport vape alcool proches sans_ecran porn divers; do
  if [[ "$cat" == "sport" ]]; then
    wait_sport_tracker_ready || fail "tracker sport — métriques non chargées"
  elif [[ "$cat" == "proches" || "$cat" == "divers" || "$cat" == "sans_ecran" ]]; then
    wait_category_tracker_ready "$cat" || fail "tracker ${cat} — contenu non chargé"
  else
    open_deep_link "habits?category=${cat}"
    sleep 2
  fi
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/tracker-${cat}.png"
done
tap_tab_or_route habits
sleep 1

tap_tab_or_route objectives
navigate_objectives_missions_panel
run_uia wait-contains "Missions du jour" 30 \
  || run_uia wait-contains "Chargement des missions" 15 \
  || fail "objectifs — titre missions absent"
wait_daily_missions_block_loaded || fail "objectifs — bloc missions non chargé"
run_uia assert-absent-contains "Enregistrement impossible" 2>/dev/null \
  || fail "objectifs — erreur missions visible"
run_uia assert-any "Objectifs" "Objectif" "quotidien" "personnel" "Disponible" "acceptées"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/06-objectives.png"
log "ASSERT objectifs"

tap_tab_or_route journal
run_uia assert-any "Journal" "Enregistrer"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/07-journal.png"
log "ASSERT journal"

tap_tab_or_route stats
run_uia wait-any "Vue d'ensemble" "Calendrier" "Bilan" "Jours actifs" 45 || fail "bilan — chargement incomplet"
sleep 2
run_uia wait-testid bilan-hautes-terres-synth 8 2>/dev/null \
  || run_uia assert-any "Vue d'ensemble" "Calendrier" "Jours actifs"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/08-bilan.png"
cp "$ARTIFACT_DIR/08-bilan.png" "$ARTIFACT_DIR/pilot-nocturne-bilan.png"
log "ASSERT bilan"

tap_tab_or_route camp
run_uia assert-any "tab-lifestyle-title-bar" "Habitudes" "Accueil" 2>/dev/null || true
if run_uia assert-text " or " 2>/dev/null; then
  fail "portefeuille or encore visible en Lifestyle"
fi
wait_accueil_missions_visible "nav accueil"
sleep 2
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/09-accueil.png"
log "ASSERT accueil sans wallet RPG"
goal 3 PASS "nav 5 onglets + 7 habitudes + bilan"

# --- GOAL 4 : offline + force-close ---
log "OFFLINE — wifi/data off"
adb_timeout shell svc wifi disable >/dev/null 2>&1 || true
adb_timeout shell svc data disable >/dev/null 2>&1 || true
adb_timeout shell am force-stop "$PACKAGE" 2>/dev/null || true
launch_app
sleep 8
run_uia wait-any "Habitudes" "Objectifs" "Chronos actifs" "Accueil" 40 || fail "offline boot — navigation absente"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/03-offline.png"
log "ASSERT offline — app utilisable"
adb_timeout shell svc wifi enable >/dev/null 2>&1 || true
adb_timeout shell svc data enable >/dev/null 2>&1 || true

log "FORCE-CLOSE + relance"
adb_timeout shell am force-stop "$PACKAGE"
sleep 2
launch_app
sleep 10
run_uia wait-any "Accueil" "Chronos actifs" "7 habitudes" 45
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/10-after-force-close.png"
log "ASSERT force-close OK"
goal 4 PASS "offline + force-close"

# --- GOAL 5 : écran succès évolutifs (réclamation étoile non automatisée — présence UI) ---
open_deep_link "achievements/lifestyle"
sleep 3
run_uia wait-testid lifestyle-achievement-families 35 || fail "écran succès lifestyle — panneau absent"
run_uia assert-any "Collection évolutive" "Paliers" "À récupérer" "Succès" || fail "écran succès lifestyle — contenu M5"
adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/11-achievements.png"
log "ASSERT succès lifestyle"
goal 5 PASS "écran succès évolutifs accessible"

# --- M0 gate (MASTERPIECE) : claim ★, reopen, export, reset UI, onboarding, restore, compare ---
if [[ "${ANDROID_INTERNAL_M0_GATE:-1}" == "1" ]]; then
  log "=== M0 GATE — intégrité étoiles & reset Paramètres ==="

  J_BODY="Notegatesmoke05"
  m0_gate_journal_with_qa_commit "$J_BODY" || fail "journal — entrée non confirmée"
  sleep 1
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/12-m0-journal.png"
  log "ASSERT journal entrée M0"

  adb_timeout shell input keyevent 111 2>/dev/null || true
  sleep 0.5

  POINTS_BEFORE="$(read_lifestyle_points_wallet 30)" || fail "lecture points motivation avant claim"
  log "Points avant claim: $POINTS_BEFORE"
  open_deep_link "achievements/lifestyle"
  sleep 3

  M0_CLAIM_SKIPPED=0
  M0_CLAIM_ID=""
  for claim_try in first_journal first_proches; do
    if run_uia scroll-until-testid "lifestyle-claim-star-${claim_try}" 14 2>/dev/null; then
      M0_CLAIM_ID="$claim_try"
      run_uia tap-testid "lifestyle-claim-star-${claim_try}" 30 || fail "claim étoile ${claim_try}"
      sleep 2
      break
    fi
  done
  if [[ -n "$M0_CLAIM_ID" ]]; then
    POINTS_AFTER="$(read_lifestyle_points_wallet 25)"
    DELTA_EARLY=$((POINTS_AFTER - POINTS_BEFORE))
    if [[ "$DELTA_EARLY" -lt 1 ]]; then
      run_uia wait-testid lifestyle-claim-ack 20 2>/dev/null \
        || run_uia wait-any "récupérée" "Étoile récupérée" "★ récupérée" 25 \
        || fail "confirmation claim étoile"
      POINTS_AFTER="$(read_lifestyle_points_wallet 25)"
    fi
    DELTA=$((POINTS_AFTER - POINTS_BEFORE))
    log "Points après claim (${M0_CLAIM_ID}): $POINTS_AFTER (avant $POINTS_BEFORE, delta $DELTA)"
    if [[ "$DELTA" -lt 1 ]]; then
      fail "claim ${M0_CLAIM_ID} sans crédit points"
    fi
    run_uia tap-testid "lifestyle-claim-star-${M0_CLAIM_ID}" 8 2>/dev/null || true
    sleep 2
    POINTS_SECOND="$(read_lifestyle_points_wallet 15)"
    if [[ "$POINTS_SECOND" -ne "$POINTS_AFTER" ]]; then
      fail "second claim a modifié le solde ($POINTS_SECOND vs $POINTS_AFTER)"
    fi
  elif [[ "$UPGRADE_SKIP_FRESH_INSTALL" -eq 1 && "$POINTS_BEFORE" -ge 10 ]]; then
    M0_CLAIM_SKIPPED=1
    POINTS_AFTER="$POINTS_BEFORE"
    log "M0 claim — aucune étoile à récupérer (déjà seed GOAL U1 / fixture)"
  else
    fail "bouton claim étoile absent (first_journal ou first_proches)"
  fi
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/13-m0-claim.png"
  if [[ "$M0_CLAIM_SKIPPED" -eq 1 ]]; then
    goal 6 PASS "journal + points préservés après seed GOAL U1 ($POINTS_AFTER)"
  else
    goal 6 PASS "journal + nouvelle récupération étoile (${M0_CLAIM_ID}, +${DELTA} pts)"
  fi

  adb_timeout shell am force-stop "$PACKAGE"
  sleep 2
  launch_app
  sleep 10
  run_uia wait-any "Accueil" "Chronos actifs" "7 habitudes" 45
  POINTS_REOPEN="$(read_lifestyle_points_wallet 25)"
  if [[ "$POINTS_REOPEN" != "$POINTS_AFTER" ]]; then
    fail "persistance points après reopen ($POINTS_REOPEN vs $POINTS_AFTER)"
  fi
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/14-m0-reopen.png"
  goal 7 PASS "reopen + persistance points"

  open_settings_screen
  sleep 1
  run_uia wait-contains "Profil" 20 2>/dev/null || run_uia wait-testid lifestyle-settings-screen 20 2>/dev/null || true
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/18-settings.png"
  run_uia tap-testid lifestyle-settings-nav-backup 25 2>/dev/null \
    || open_deep_link "settings/backup" \
    || fail "navigation Sauvegardes"
  sleep 1
  run_uia scroll-reset-settings 12 2>/dev/null || true
  run_uia scroll-until-testid lifestyle-backup-export 28 2>/dev/null \
    || run_uia scroll-until-testid lifestyle-export-backup 18 2>/dev/null \
    || run_uia scroll-until-contains "Exporter la sauvegarde" 16 2>/dev/null \
    || run_uia scroll-until-contains "Exporter une sauvegarde" 14 \
    || fail "export sauvegarde — bouton hors écran"
  run_uia tap-testid lifestyle-backup-export 25 2>/dev/null \
    || run_uia tap-testid lifestyle-export-backup 25 2>/dev/null \
    || run_uia tap-contains "Exporter la sauvegarde" \
    || run_uia tap-contains "Exporter une sauvegarde" \
    || fail "export sauvegarde — bouton"
  sleep 4
  run_uia scroll-until-testid lifestyle-backup-export-ack 10 2>/dev/null || true
  run_uia wait-testid lifestyle-backup-export-ack 35 \
    || run_uia wait-contains "Sauvegarde exportée" 20 \
    || run_uia wait-contains "Export " 15 \
    || fail "export sauvegarde — succès UI non détecté (gate bloquant)"
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/15-m0-export.png"
  goal 8 PASS "export .lqbackup (UI Paramètres)"

  adb_timeout shell input keyevent 111 2>/dev/null || true
  sleep 0.8
  open_settings_screen
  sleep 1
  run_uia tap-testid lifestyle-settings-nav-data 25 2>/dev/null \
    || open_deep_link "settings/data" \
    || fail "navigation Gestion des données"
  sleep 1
  run_uia scroll-reset-settings 14 2>/dev/null || true
  run_uia scroll-until-testid lifestyle-reset-confirm-field 16 2>/dev/null \
    || fail "reset — champ confirmation"
  run_uia fill-testid lifestyle-reset-confirm-field REINITIALISER lifestyle-reset-confirm-hint 35 \
    || fail "saisie REINITIALISER"
  sleep 0.8
  run_uia scroll-until-testid lifestyle-reset-execute 14 2>/dev/null || true
  run_uia tap-testid lifestyle-reset-execute 25 || run_uia tap-contains "Effacer définitivement" || fail "bouton reset"
  sleep 4
  run_uia wait-any "Profil" "Étape" "Commencer" "Pseudo" 60 || fail "onboarding après reset"
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/16-m0-onboarding.png"
  goal 9 PASS "reset Paramètres (sans pm clear) → onboarding"

  m0_wait_gate_restore_success() {
    local waited=0
    local max_s=120
    while (( waited < max_s )); do
      if run_uia wait-testid lifestyle-gate-restore-ok 3 2>/dev/null \
        || run_uia wait-contains "conforme" 3 2>/dev/null; then
        log "auto-restore gate — conforme détecté"
        return 0
      fi
      if run_uia wait-testid lifestyle-gate-restore-err 3 2>/dev/null; then
        fail "restore gate QA — erreur UI (gate bloquant)"
      fi
      local pts=""
      pts="$(run_uia read-points 4 2>/dev/null || true)"
      if [[ -n "$pts" && "$pts" == "$POINTS_AFTER" ]]; then
        if run_uia wait-any "Accueil" "Chronos actifs" "7 habitudes" 4 2>/dev/null; then
          log "auto-restore gate — camp + points $pts (succès avant UI gate)"
          return 0
        fi
      fi
      sleep 2
      waited=$((waited + 2))
    done
    return 1
  }

  open_deep_link "onboarding/lifestyle/restore"
  sleep 2
  if ! run_uia wait-testid lifestyle-onboarding-restore-step 12 2>/dev/null \
    && ! run_uia wait-testid lifestyle-gate-restore-ok 12 2>/dev/null \
    && ! run_uia wait-testid lifestyle-qa-gate-restore-block 12 2>/dev/null; then
    log "deep link restore — repli Continuer ×2 vers étape sauvegarde"
    run_uia tap-testid lifestyle-onboarding-continue 20 2>/dev/null || true
    sleep 1
    run_uia tap-testid lifestyle-onboarding-continue 20 2>/dev/null || true
    sleep 2
    open_deep_link "onboarding/lifestyle?qaStep=restore&qaRestore=1"
    sleep 2
  fi
  run_uia wait-testid lifestyle-onboarding-restore-step 40 \
    || run_uia wait-testid lifestyle-qa-gate-restore-block 25 \
    || run_uia wait-contains "Apparence" 25 \
    || fail "onboarding étape sauvegarde (qaStep=restore)"
  if ! m0_wait_gate_restore_success; then
    log "auto-restore gate — tap manuel du bouton QA (repli)"
    run_uia wait-testid lifestyle-qa-gate-restore-block 20 2>/dev/null \
      || run_uia wait-testid lifestyle-onboarding-restore-step 15 2>/dev/null \
      || fail "écran restore gate — bloc QA absent"
    run_uia tap-testid lifestyle-qa-gate-restore 25 \
      || run_uia tap-contains "Restaurer export gate QA" \
      || fail "bouton restore gate QA"
    sleep 6
    if run_uia wait-testid lifestyle-gate-restore-err 8 2>/dev/null; then
      fail "restore gate QA — erreur UI (gate bloquant)"
    fi
    m0_wait_gate_restore_success \
      || fail "restore gate QA — succès multi-champs non détecté (gate bloquant)"
  fi
  run_uia wait-any "Accueil" "Chronos actifs" "7 habitudes" 90 || fail "camp après restore gate"
  POINTS_RESTORED="$(read_lifestyle_points_wallet 30)"
  if [[ "$POINTS_RESTORED" != "$POINTS_AFTER" ]]; then
    fail "compare points post-restore ($POINTS_RESTORED vs attendu $POINTS_AFTER)"
  fi
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/17-m0-restore.png"
  goal 10 PASS "restore gate QA + compare points"

  log "M0 gate terminé — export/reset/restore/compare"
fi

# Phase E — captures secondaires (après M0 ; n'impacte pas les GOAL 1–10)
if [[ "${ANDROID_INTERNAL_PHASE_E_CAPTURES:-1}" == "1" ]]; then
  log "=== Phase E — paramètres, thèmes, accueil missions ==="
  wait_camp_missions_section() {
    local attempt
    for attempt in 1 2 3 4; do
      open_deep_link "camp"
      sleep 3
      run_uia scroll-camp-top 8 2>/dev/null || true
      run_uia_long wait-testid camp-section-missions 35 2>/dev/null && return 0
      run_uia wait-contains "Missions quotidiennes" 22 2>/dev/null && return 0
      run_uia scroll-until-testid camp-section-missions 10 2>/dev/null && return 0
      open_deep_link "camp?qaEnsureAccueilMissions=1&qaRestoreNonce=phase-e-missions-${attempt}"
      sleep 4
    done
    return 1
  }
  # Gate M0 restaure l’export QA : le pseudo n’est plus Fixture90j — rebootstrap avant Phase E.
  log "Phase E — rebootstrap fixture 90j (post gate M0)"
  open_deep_link "settings"
  sleep 2
  open_deep_link "camp?qaBundledFixture=1&qaRestoreNonce=post-m0"
  wait_bundled_redemption_restore "camp?qaBundledFixture=1&qaRestoreNonce=post-m0" 0 \
    || fail "Phase E — fixture 90j post-M0"
  trigger_bundled_redemption_restore_phase_e
  if ! run_uia_long wait-testid camp-qa-redemption-ready 120 2>/dev/null; then
    open_deep_link "camp?qaPhaseEFixture=1&qaRestoreNonce=phase-e-retry"
    run_uia_long wait-testid camp-qa-redemption-ready 120 2>/dev/null \
      || open_deep_link "camp?qaEnsureAccueilMissions=1&qaRestoreNonce=phase-e-retry-ensure"
    run_uia_long wait-testid camp-qa-redemption-ready 90 2>/dev/null \
      || run_uia wait-testid lifestyle-camp-scroll 30 2>/dev/null \
      || fail "Phase E — alignement missions accueil"
  fi
  run_uia wait-testid lifestyle-camp-hero 55 2>/dev/null \
    || run_uia wait-testid lifestyle-camp-scroll 55 \
    || fail "Phase E — contenu Accueil non monté"
  run_uia scroll-camp-top 8 2>/dev/null || true
  sleep 2
  if ! wait_camp_missions_section; then
    log "WARN: camp-section-missions absent — recovery qaPhaseEFixture + ensure"
    open_deep_link "camp?qaPhaseEFixture=1&qaRestoreNonce=phase-e-layout-recover"
    run_uia_long wait-testid camp-qa-redemption-ready 90 2>/dev/null \
      || open_deep_link "camp?qaEnsureAccueilMissions=1&qaRestoreNonce=phase-e-layout-ensure"
    run_uia_long wait-testid camp-qa-redemption-ready 60 2>/dev/null || true
  fi
  open_deep_link "camp"
  sleep 3
  run_uia scroll-camp-top 10 2>/dev/null || true
  run_uia scroll-camp-top 14 2>/dev/null || true
  run_uia scroll-until-testid camp-section-missions 12 2>/dev/null || true
  run_uia scroll-until-testid daily-missions-block 14 2>/dev/null || true
  if ! run_uia_xlong wait-daily-missions 300 2>/dev/null; then
    wait_camp_missions_section || true
    run_uia scroll-camp-top 14 2>/dev/null || true
    open_deep_link "camp?qaPhaseEFixture=1&qaRestoreNonce=phase-e-daily-warm"
    run_uia_long wait-testid camp-qa-redemption-ready 90 2>/dev/null || true
    open_deep_link "camp?qaEnsureAccueilMissions=1&qaRestoreNonce=phase-e-daily"
    sleep 5
    run_uia scroll-camp-top 10 2>/dev/null || true
    run_uia scroll-until-testid daily-missions-block 14 2>/dev/null || true
    run_uia_xlong wait-daily-missions 240 \
      || wait_daily_missions_block_loaded \
      || fail "Phase E accueil — bloc missions non démontré (layout+daily)"
  fi
  run_uia wait-testid camp-section-missions 20 2>/dev/null \
    || log "WARN: camp-section-missions hors UIA — bloc daily validé"
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/20-accueil-missions.png"
  open_deep_link "settings/appearance"
  sleep 2
  run_uia wait-contains "Apparence" 25 2>/dev/null || run_uia wait-contains "Palette" 20 2>/dev/null || true
  adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/19-appearance.png"
  for pair in emeraude:Émeraude saphir:Saphir rubis:Rubis obsidienne:Obsidienne amethyste:Améthyste ambre:Ambre; do
    slug="${pair%%:*}"
    label="${pair#*:}"
    open_deep_link "settings/appearance"
    sleep 2
    run_uia_long scroll-until-testid "theme-pick-${slug}" 16 2>/dev/null \
      || run_uia scroll-down 6 2>/dev/null \
      || true
    run_uia tap-testid "theme-pick-${slug}" 25 2>/dev/null \
      || run_uia tap-contains "$label" 35 2>/dev/null \
      || fail "Phase E theme tap ${label}"
    sleep 2
    run_uia_long assert-theme-pick-selected "${slug}" 28 2>/dev/null \
      || fail "Phase E theme ${label} — carte palette non selected (accessibilityState)"
    open_deep_link "camp"
    sleep 3
    run_uia_long wait-testid tab-lifestyle-title-bar 50 2>/dev/null || run_uia wait-contains "Accueil" 30
    run_uia_long wait-testid lifestyle-active-theme-id 45 2>/dev/null \
      || run_uia_long wait-contains "theme-${slug}" 30 2>/dev/null \
      || true
    run_uia_long assert-testid-text lifestyle-active-theme-id "$slug" 45 2>/dev/null \
      || run_uia wait-contains "$slug" 20 2>/dev/null \
      || fail "Phase E theme ${label} — thème non appliqué sur Accueil"
    adb_timeout exec-out screencap -p > "$ARTIFACT_DIR/theme-${slug}.png"
  done
  log "Phase E — persistance palette après redémarrage (thème Ambre)"
  adb_timeout shell am force-stop "$PACKAGE" 2>/dev/null || true
  sleep 2
  adb_timeout shell am start -n "$PACKAGE/.MainActivity" 2>/dev/null || adb_timeout shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1
  sleep 8
  open_deep_link "camp"
  sleep 3
  run_uia_long assert-testid-text lifestyle-active-theme-id ambre 45 2>/dev/null \
    || fail "Phase E — thème Ambre non persisté après redémarrage"
  log "Phase E captures déposées (trackers/thèmes/settings voir artefacts nommés)"
fi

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