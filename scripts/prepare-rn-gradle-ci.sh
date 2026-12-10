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

fetch_kotlin_jvm_artifacts() {
  local ver="${1:-2.2.0}"
  local portal_base="https://plugins.gradle.org/m2/org/jetbrains/kotlin/jvm/org.jetbrains.kotlin.jvm.gradle.plugin"
  local mc_base="https://repo1.maven.org/maven2/org/jetbrains/kotlin/kotlin-gradle-plugin/${ver}"
  curl -fsSL "$portal_base/$ver/org.jetbrains.kotlin.jvm.gradle.plugin-$ver.pom" -o "/tmp/kotlin-jvm-${ver}.pom"
  curl -fsSL "$portal_base/$ver/org.jetbrains.kotlin.jvm.gradle.plugin-$ver.jar" -o "/tmp/kotlin-jvm-${ver}.jar"
  curl -fsSL "$mc_base/kotlin-gradle-plugin-${ver}.pom" -o "/tmp/kotlin-gradle-plugin-${ver}.pom"
  curl -fsSL "$mc_base/kotlin-gradle-plugin-${ver}.jar" -o "/tmp/kotlin-gradle-plugin-${ver}.jar"
}

ensure_kotlin_jvm_plugin() {
  local ver="${1:-2.2.0}"
  local attempt
  for attempt in 1 2 3 4 5; do
    if fetch_kotlin_jvm_artifacts "$ver"; then
      echo "kotlin-jvm plugin $ver artifacts reachable (portal + maven central)"
      return 0
    fi
    echo "kotlin-jvm $ver warmup attempt $attempt failed, retrying..." >&2
    sleep $((attempt * 5))
  done
  return 1
}

warm_rn_composite_build() {
  local ver="${1:-2.2.0}"
  local plugin_root="$ROOT/node_modules/@react-native/gradle-plugin"
  if [[ ! -x "$plugin_root/gradlew" ]]; then
    echo "Missing $plugin_root/gradlew" >&2
    return 1
  fi
  # shellcheck disable=SC2207
  local init_args=($(gradle_init_args))
  local attempt
  for attempt in 1 2 3 4 5; do
    ensure_kotlin_jvm_plugin "$ver" || true
    if (
      cd "$plugin_root"
      ./gradlew help --no-daemon -q "${init_args[@]}" </dev/null
    ); then
      echo "RN @react-native/gradle-plugin composite warmup OK (attempt $attempt)"
      return 0
    fi
    echo "RN gradle-plugin composite warmup attempt $attempt failed" >&2
    sleep $((attempt * 8))
  done
  return 1
}

# Optional JDK toolchain provisioning; not required when the runner already has a JDK (GHA).
strip_foojay_plugin() {
  if grep -q 'foojay-resolver-convention' "$RN_SETTINGS"; then
    sed -i '/foojay-resolver-convention/d' "$RN_SETTINGS"
    echo "Removed optional foojay-resolver-convention plugin from $RN_SETTINGS"
  fi
}

if [[ "${GRADLE_STRIP_FOOJAY:-}" == "1" ]]; then
  strip_foojay_plugin
  exit 0
fi

# GHA often serves the foojay POM to curl while Gradle Plugin Portal resolution still fails.
if [[ "${GITHUB_ACTIONS:-}" == "true" && "${GRADLE_KEEP_FOOJAY:-}" != "1" ]]; then
  strip_foojay_plugin
  KOTLIN_PIN="${GRADLE_KOTLIN_JVM_PIN:-2.2.0}"
  ensure_kotlin_jvm_plugin "$KOTLIN_PIN"
  warm_rn_composite_build "$KOTLIN_PIN"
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