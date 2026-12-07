#!/usr/bin/env bash
# CI: ensure @react-native/gradle-plugin can resolve the foojay toolchain convention
# (transient Gradle Plugin Portal failures broke preview.18 GHA while preview.17 succeeded).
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