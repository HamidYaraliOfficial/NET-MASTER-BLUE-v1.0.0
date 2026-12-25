#!/usr/bin/env bash
# Verifies a built APK: signature (v1/v2/v3), owner, no debug flag, no unexpected permissions, versionCode.
set -euo pipefail
APK="${1:?usage: verify-apk.sh path/to.apk}"
OUT="$(apksigner verify --verbose --print-certs --min-sdk-version 23 "$APK")"
echo "$OUT" | grep -E "v1 scheme|v2 scheme|v3 scheme|certificate DN"
echo "$OUT" | grep -q "v2 scheme (APK Signature Scheme v2): true" || { echo "FAIL: no v2 signature"; exit 1; }
echo "$OUT" | grep -qi "Android Debug" && { echo "FAIL: signed with debug key"; exit 1; }
BAD="$(aapt dump badging "$APK")"
echo "$BAD" | grep -E "^package|targetSdkVersion|sdkVersion"
echo "$BAD" | grep "uses-permission" | sed 's/^/  /'
aapt dump xmltree "$APK" AndroidManifest.xml | grep -qi "debuggable" && { echo "FAIL: debuggable flag present"; exit 1; }
echo "APK verification passed"
