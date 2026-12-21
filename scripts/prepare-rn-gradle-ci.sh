#!/usr/bin/env bash
# CI: React Native composite build (@react-native/gradle-plugin/settings.gradle.kts).
#
# foojay-resolver-convention auto-provisions JDKs via Foojay; GHA runners already use
# setup-java (Temurin 17) — the plugin is optional there.
#
# R4 green build (run 48292836305 @ 45b870a): warmup logged foojay 1.0.0 reachable, Gradle
# resolved the plugin, BUILD SUCCESSFUL ~26m. L05 failed (48400721205 @ 5da9b9a): same
# workflow/java/gradle cache empty, curl warmup OK but Gradle Plugin Repositories could not
# resolve org.gradle.toolchains.foojay-resolver-convention 1.0.0/0.9.0 (portal flake).
#
# On GITHUB_ACTIONS we strip the optional plugin line (unless GRADLE_KEEP_FOOJAY=1). Local
# CI without GITHUB_ACTIONS keeps curl warmup + pin fallback.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RN_SETTINGS="$ROOT/node_modules/@react-native/gradle-plugin/settings.gradle.kts"
if [[ ! -f "$RN_SETTINGS" ]]; then
  echo "Missing $RN_SETTINGS (run npm ci first)" >&2
  exit 1
fi

BASE="https://plugins.gradle.org/m2/org/gradle/toolchains/foojay-resolver-convention/org.gradle.toolchains.foojay-resolver-convention.gradle.plugin"

warm_foojay() {
  local ver="$1"
  curl -fsSL "$BASE/$ver/org.gradle.toolchains.foojay-resolver-convention.gradle.plugin-$ver.pom" -o "/tmp/foojay-${ver}.pom"
}

ensure_version() {
  local ver="$1"
  local attempt
  for attempt in 1 2 3 4 5; do
    if warm_foojay "$ver"; then
      echo "foojay-resolver-convention $ver reachable"
      if [[ "$ver" != "1.0.0" ]] && grep -q 'foojay-resolver-convention' "$RN_SETTINGS"; then
        sed -i 's/foojay-resolver-convention").version("1.0.0")/foojay-resolver-convention").version("'"$ver"'")/' "$RN_SETTINGS"
        echo "Pinned foojay plugin to $ver in $RN_SETTINGS"
      fi
      return 0
    fi
    echo "foojay $ver warmup attempt $attempt failed, retrying..." >&2
    sleep $((attempt * 5))
  done
  return 1
}

pin_foojay_version() {
  local ver="$1"
  if grep -q 'foojay-resolver-convention' "$RN_SETTINGS"; then
    sed -i 's/foojay-resolver-convention").version("[^"]*")/foojay-resolver-convention").version("'"$ver"'")/' "$RN_SETTINGS"
    echo "Pinned foojay plugin to $ver in $RN_SETTINGS"
  fi
}

gradle_init_args() {
  local init="$ROOT/scripts/ci-gradle-init.gradle"
  if [[ -f "$init" ]]; then
    echo "-I" "$init"
  fi
}

# Patch RN composite settings so Kotlin resolves from mavenLocal + Central (GHA plugin portal flakes).
patch_rn_kotlin_plugin_management() {
  local marker="lifequest-ci-kotlin-resolution"
  if grep -q "$marker" "$RN_SETTINGS" 2>/dev/null; then
    return 0
  fi
  python3 - "$RN_SETTINGS" "$marker" <<'PY'
import sys
from pathlib import Path

path = Path(sys.argv[1])
marker = sys.argv[2]
text = path.read_text()
if marker in text:
    sys.exit(0)

block = f'''pluginManagement {{
  // {marker}
  repositories {{
    maven {{ url = uri("https://cache-redirector.jetbrains.com/repo1.maven.org/maven2/") }}
    mavenLocal()
    mavenCentral()
    google()
    gradlePluginPortal()
  }}
  resolutionStrategy {{
    eachPlugin {{
      if (
        requested.id.id == "org.jetbrains.kotlin.jvm" ||
        requested.id.id == "org.jetbrains.kotlin.android"
      ) {{
        useModule("org.jetbrains.kotlin:kotlin-gradle-plugin:${{requested.version}}")
      }}
    }}
  }}
}}
'''

import re

pat = re.compile(r"pluginManagement\s*\{.*?\n\}\n", re.DOTALL)
if not pat.search(text):
    print(f"pluginManagement block not found in {path}", file=sys.stderr)
    sys.exit(1)
text = pat.sub(block + "\n", text, count=1)
path.write_text(text)
print(f"Patched Kotlin pluginManagement in {path}")
PY
}

install_gradle_init_script() {
  local init="$ROOT/scripts/ci-gradle-init.gradle"
  [[ -f "$init" ]] || return 0
  mkdir -p "$HOME/.gradle/init.d"
  cp "$init" "$HOME/.gradle/init.d/lifequest-ci.gradle"
  echo "Installed Gradle init script at ~/.gradle/init.d/lifequest-ci.gradle"
}

MAVEN_CENTRAL_MIRROR="${MAVEN_CENTRAL_MIRROR:-https://cache-redirector.jetbrains.com/repo1.maven.org/maven2}"

curl_http_get() {
  local url="$1"
  local out="$2"
  curl -sS -L -o "$out" -w '%{http_code}' "$url" 2>/dev/null || echo "000"
}

# Install one Maven artifact into ~/.m2 so Gradle can resolve kotlin plugins offline-first.
m2_install_artifact() {
  local group="$1"
  local artifact="$2"
  local ver="$3"
  local ext="${4:-jar}"
  local gpath="${group//.//}"
  local dir="$HOME/.m2/repository/$gpath/$artifact/$ver"
  local base="$MAVEN_CENTRAL_MIRROR/$gpath/$artifact/$ver"
  local file="$artifact-$ver.$ext"
  mkdir -p "$dir"
  if [[ -s "$dir/$file" ]]; then
    return 0
  fi
  local attempt code
  for attempt in 1 2 3 4 5 6 7 8; do
    code="$(curl_http_get "$base/$file" "$dir/$file")"
    if [[ "$code" == "200" && -s "$dir/$file" ]]; then
      if [[ "$ext" == "jar" ]]; then
        curl_http_get "$base/$artifact-$ver.pom" "$dir/$artifact-$ver.pom" >/dev/null || true
      fi
      return 0
    fi
    if [[ "$code" == "429" ]]; then
      local wait_s=$((attempt * 25))
      echo "m2 prefetch $group:$artifact:$ver 429 — sleep ${wait_s}s" >&2
      sleep "$wait_s"
    else
      sleep $((attempt * 6))
    fi
  done
  echo "m2 prefetch failed $group:$artifact:$ver (last HTTP $code)" >&2
  return 1
}

warm_kotlin_gradle_into_m2() {
  local ver="${1:-2.2.0}"
  m2_install_artifact org.jetbrains.kotlin kotlin-gradle-plugin "$ver" pom || return 1
  m2_install_artifact org.jetbrains.kotlin kotlin-gradle-plugin "$ver" jar || return 1
  # BOM is optional for some Kotlin lines (404 on Central); plugin jar+pom are required.
  m2_install_artifact org.jetbrains.kotlin kotlin-gradle-plugins-bom "$ver" pom || true
  # Plugin resolution pulls these before settings plugins apply.
  local extra=(
    kotlin-gradle-plugin-api
    kotlin-gradle-plugin-model
    kotlin-gradle-plugin-idea
    kotlin-compiler-embeddable
    kotlin-compiler-runner
    kotlin-tooling-core
    kotlin-util-io
  )
  local a
  for a in "${extra[@]}"; do
    m2_install_artifact org.jetbrains.kotlin "$a" "$ver" jar || true
  done
  if [[ -s "$HOME/.m2/repository/org/jetbrains/kotlin/kotlin-gradle-plugin/$ver/kotlin-gradle-plugin-$ver.jar" ]]; then
    echo "kotlin $ver Gradle plugin artifacts warmed in ~/.m2"
    return 0
  fi
  echo "kotlin $ver — kotlin-gradle-plugin jar missing in ~/.m2" >&2
  return 1
}

kotlin_gradle_plugin_in_m2() {
  local ver="${1:-2.2.0}"
  [[ -s "$HOME/.m2/repository/org/jetbrains/kotlin/kotlin-gradle-plugin/$ver/kotlin-gradle-plugin-$ver.jar" ]]
}

# RN composite build applies ktfmt on @react-native/gradle-plugin — portal flakes on GHA.
warm_ktfmt_gradle_plugin() {
  local ver="${1:-0.22.0}"
  local marker_dir="$HOME/.m2/repository/com/ncorti/ktfmt/gradle/com.ncorti.ktfmt.gradle.gradle.plugin/$ver"
  local impl_dir="$HOME/.m2/repository/com/ncorti/ktfmt/gradle/plugin/$ver"
  mkdir -p "$marker_dir" "$impl_dir"
  if [[ -s "$impl_dir/plugin-$ver.jar" && -s "$marker_dir/com.ncorti.ktfmt.gradle.gradle.plugin-$ver.pom" ]]; then
    echo "ktfmt Gradle plugin $ver already in ~/.m2"
    return 0
  fi
  local attempt code
  for attempt in 1 2 3 4 5 6; do
    code="$(curl_http_get \
      "https://plugins.gradle.org/m2/com/ncorti/ktfmt/gradle/com.ncorti.ktfmt.gradle.gradle.plugin/$ver/com.ncorti.ktfmt.gradle.gradle.plugin-$ver.pom" \
      "$marker_dir/com.ncorti.ktfmt.gradle.gradle.plugin-$ver.pom")"
    if [[ "$code" == "200" ]]; then
      curl_http_get \
        "https://plugins.gradle.org/m2/com/ncorti/ktfmt/gradle/plugin/$ver/plugin-$ver.jar" \
        "$impl_dir/plugin-$ver.jar" >/dev/null || true
      curl_http_get \
        "https://plugins.gradle.org/m2/com/ncorti/ktfmt/gradle/plugin/$ver/plugin-$ver.pom" \
        "$impl_dir/plugin-$ver.pom" >/dev/null || true
      if [[ -s "$impl_dir/plugin-$ver.jar" ]]; then
        echo "ktfmt Gradle plugin $ver warmed in ~/.m2"
        return 0
      fi
    fi
    sleep $((attempt * 8))
  done
  echo "ktfmt Gradle plugin $ver prefetch failed" >&2
  return 1
}

ktfmt_gradle_plugin_in_m2() {
  local ver="${1:-0.22.0}"
  [[ -s "$HOME/.m2/repository/com/ncorti/ktfmt/gradle/plugin/$ver/plugin-$ver.jar" ]]
}

# react-native-worklets/android applies Spotless — portal flakes on GHA.
warm_spotless_gradle_plugin() {
  local ver="${1:-8.1.0}"
  local marker_dir="$HOME/.m2/repository/com/diffplug/spotless/com.diffplug.spotless.gradle.plugin/$ver"
  local impl_dir="$HOME/.m2/repository/com/diffplug/spotless/spotless-plugin-gradle/$ver"
  mkdir -p "$marker_dir" "$impl_dir"
  if [[ -s "$impl_dir/spotless-plugin-gradle-$ver.jar" && -s "$marker_dir/com.diffplug.spotless.gradle.plugin-$ver.pom" ]]; then
    echo "spotless Gradle plugin $ver already in ~/.m2"
    return 0
  fi
  local attempt code
  for attempt in 1 2 3 4 5 6; do
    code="$(curl_http_get \
      "https://plugins.gradle.org/m2/com/diffplug/spotless/com.diffplug.spotless.gradle.plugin/$ver/com.diffplug.spotless.gradle.plugin-$ver.pom" \
      "$marker_dir/com.diffplug.spotless.gradle.plugin-$ver.pom")"
    if [[ "$code" == "200" ]]; then
      curl_http_get \
        "$MAVEN_CENTRAL_MIRROR/com/diffplug/spotless/spotless-plugin-gradle/$ver/spotless-plugin-gradle-$ver.jar" \
        "$impl_dir/spotless-plugin-gradle-$ver.jar" >/dev/null || true
      curl_http_get \
        "$MAVEN_CENTRAL_MIRROR/com/diffplug/spotless/spotless-plugin-gradle/$ver/spotless-plugin-gradle-$ver.pom" \
        "$impl_dir/spotless-plugin-gradle-$ver.pom" >/dev/null || true
      if [[ -s "$impl_dir/spotless-plugin-gradle-$ver.jar" ]]; then
        echo "spotless Gradle plugin $ver warmed in ~/.m2"
        return 0
      fi
    fi
    sleep $((attempt * 8))
  done
  echo "spotless Gradle plugin $ver prefetch failed" >&2
  return 1
}

# Portal plugin markers expose a POM only (no .jar at plugins.gradle.org/m2/...).
fetch_kotlin_jvm_artifacts() {
  local ver="${1:-2.2.0}"
  local portal_pom="https://plugins.gradle.org/m2/org/jetbrains/kotlin/jvm/org.jetbrains.kotlin.jvm.gradle.plugin/${ver}/org.jetbrains.kotlin.jvm.gradle.plugin-${ver}.pom"
  local mc_pom="${MAVEN_CENTRAL_MIRROR}/org/jetbrains/kotlin/kotlin-gradle-plugin/${ver}/kotlin-gradle-plugin-${ver}.pom"
  local portal_code mc_code
  portal_code="$(curl_http_get "$portal_pom" "/tmp/kotlin-jvm-${ver}.pom")"
  mc_code="$(curl_http_get "$mc_pom" "/tmp/kotlin-gradle-plugin-${ver}.pom")"
  if [[ "$portal_code" == "200" ]]; then
    echo "kotlin-jvm plugin $ver portal POM reachable"
  elif [[ "$portal_code" == "429" ]]; then
    echo "kotlin-jvm portal POM rate-limited (429)" >&2
    return 2
  fi
  if [[ "$mc_code" == "200" ]]; then
    echo "kotlin-gradle-plugin $ver Maven Central POM reachable"
    return 0
  fi
  if [[ "$mc_code" == "429" ]]; then
    echo "kotlin-gradle-plugin POM rate-limited (429)" >&2
    return 2
  fi
  if curl -fsSL "$mc_pom" -o "/tmp/kotlin-gradle-plugin-${ver}.pom" 2>/dev/null; then
    echo "kotlin-gradle-plugin $ver Maven Central POM reachable (curl retry)"
    return 0
  fi
  echo "kotlin prefetch failed (portal HTTP $portal_code, central HTTP $mc_code)" >&2
  return 1
}

# Best-effort DNS/cache warmup — must not fail CI when portal flakes (Gradle may still resolve).
ensure_kotlin_jvm_plugin() {
  local ver="${1:-2.2.0}"
  local attempt
  local require="${GRADLE_REQUIRE_KOTLIN_PREFETCH:-}"
  for attempt in 1 2 3 4 5 6 7 8; do
    local rc=0
    if warm_kotlin_gradle_into_m2 "$ver" && kotlin_gradle_plugin_in_m2 "$ver"; then
      return 0
    fi
    fetch_kotlin_jvm_artifacts "$ver" || rc=$?
    if warm_kotlin_gradle_into_m2 "$ver" && kotlin_gradle_plugin_in_m2 "$ver"; then
      return 0
    fi
    if [[ "$rc" -eq 0 ]] && kotlin_gradle_plugin_in_m2 "$ver"; then
      return 0
    fi
    if [[ "$rc" -eq 2 ]]; then
      local wait_s=$((attempt * 25))
      echo "kotlin-jvm $ver prefetch 429 — backing off ${wait_s}s" >&2
      sleep "$wait_s"
    else
      sleep $((attempt * 10))
    fi
  done
  if [[ "$require" == "1" || "${GITHUB_ACTIONS:-}" == "true" ]]; then
    echo "ERROR: kotlin-jvm $ver prefetch failed; refusing to continue (rate limit / Maven flake)" >&2
    return 1
  fi
  echo "WARN: kotlin-jvm $ver prefetch best-effort failed; continuing to Gradle warmup" >&2
  return 0
}

warm_rn_composite_build() {
  if [[ "${GRADLE_SKIP_COMPOSITE_WARMUP:-}" == "1" ]]; then
    echo "SKIP: composite gradlew warmup (GRADLE_SKIP_COMPOSITE_WARMUP=1)"
    return 0
  fi
  local plugin_root="$ROOT/node_modules/@react-native/gradle-plugin"
  if [[ ! -x "$plugin_root/gradlew" ]]; then
    echo "WARN: missing $plugin_root/gradlew — skip composite warmup" >&2
    return 0
  fi
  # shellcheck disable=SC2207
  local init_args=($(gradle_init_args))
  local attempt
  for attempt in 1 2; do
    if (
      cd "$plugin_root"
      ./gradlew help --no-daemon -q "${init_args[@]}" </dev/null
    ); then
      echo "RN @react-native/gradle-plugin composite warmup OK (attempt $attempt)"
      return 0
    fi
    echo "WARN: RN gradle-plugin composite warmup attempt $attempt failed (non-blocking)" >&2
    ensure_kotlin_jvm_plugin "${GRADLE_KOTLIN_JVM_PIN:-2.2.0}"
    sleep $((attempt * 15))
  done
  echo "WARN: composite gradlew help skipped after retries; assemble uses ci-gradle-init resolutionStrategy" >&2
  return 0
}

# Optional JDK toolchain provisioning; not required when the runner already has a JDK (GHA).
strip_foojay_plugin() {
  if grep -q 'foojay-resolver-convention' "$RN_SETTINGS"; then
    sed -i '/foojay-resolver-convention/d' "$RN_SETTINGS"
    echo "Removed optional foojay-resolver-convention plugin from $RN_SETTINGS"
  fi
}

# Composite @react-native/gradle-plugin settings do not inherit root init.gradle — pin Kotlin via mavenLocal + useModule.
patch_rn_kotlin_plugin_management() {
  if grep -q 'com.ncorti.ktfmt.gradle' "$RN_SETTINGS" 2>/dev/null \
    && grep -q 'kotlin-gradle-plugin' "$RN_SETTINGS" 2>/dev/null; then
    echo "RN gradle-plugin settings already patched (Kotlin + ktfmt)"
    return 0
  fi
  cat > "$RN_SETTINGS" <<'KTS'
/*
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

pluginManagement {
  repositories {
    maven { url = uri("https://cache-redirector.jetbrains.com/repo1.maven.org/maven2/") }
    mavenLocal()
    mavenCentral()
    google()
    gradlePluginPortal()
  }
  resolutionStrategy {
    eachPlugin {
      if (requested.id.id == "org.jetbrains.kotlin.jvm") {
        useModule("org.jetbrains.kotlin:kotlin-gradle-plugin:${requested.version}")
      }
      if (requested.id.id == "com.ncorti.ktfmt.gradle") {
        useModule("com.ncorti.ktfmt.gradle:plugin:${requested.version}")
      }
    }
  }
}


include(
    ":react-native-gradle-plugin",
    ":settings-plugin",
    ":shared",
    ":shared-testutil",
)

rootProject.name = "gradle-plugin-root"
KTS
  echo "Patched $RN_SETTINGS for Kotlin composite resolution (CI)"
}

if [[ "${GRADLE_STRIP_FOOJAY:-}" == "1" ]]; then
  strip_foojay_plugin
  exit 0
fi

# GHA often serves the foojay POM to curl while Gradle Plugin Portal resolution still fails.
if [[ "${GITHUB_ACTIONS:-}" == "true" && "${GRADLE_KEEP_FOOJAY:-}" != "1" ]]; then
  install_gradle_init_script
  strip_foojay_plugin
  patch_rn_kotlin_plugin_management
  KOTLIN_PIN="${GRADLE_KOTLIN_JVM_PIN:-2.2.0}"
  KTFMT_PIN="${GRADLE_KTFMT_PIN:-0.22.0}"
  ensure_kotlin_jvm_plugin "$KOTLIN_PIN"
  if ! warm_ktfmt_gradle_plugin "$KTFMT_PIN"; then
    echo "ERROR: ktfmt Gradle plugin $KTFMT_PIN prefetch failed (RN composite build)" >&2
    exit 1
  fi
  SPOTLESS_PIN="${GRADLE_SPOTLESS_PIN:-8.1.0}"
  if ! warm_spotless_gradle_plugin "$SPOTLESS_PIN"; then
    echo "ERROR: spotless Gradle plugin $SPOTLESS_PIN prefetch failed (react-native-worklets)" >&2
    exit 1
  fi
  if [[ "${GRADLE_SKIP_COMPOSITE_WARMUP:-0}" != "1" ]]; then
    warm_rn_composite_build
  else
    echo "SKIP: composite gradlew warmup (GRADLE_SKIP_COMPOSITE_WARMUP=1)"
  fi
  exit 0
fi

if [[ -n "${GRADLE_FOOJAY_PIN:-}" ]]; then
  ensure_version "$GRADLE_FOOJAY_PIN"
  pin_foojay_version "$GRADLE_FOOJAY_PIN"
  exit 0
fi

if ensure_version "1.0.0"; then
  exit 0
fi

echo "Gradle Plugin Portal did not serve foojay 1.0.0; trying 0.9.0" >&2
ensure_version "0.9.0"
pin_foojay_version "0.9.0"