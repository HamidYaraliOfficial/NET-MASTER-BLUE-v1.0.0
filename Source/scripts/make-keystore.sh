#!/usr/bin/env bash
# Creates a NEW release keystore for NET MASTER BLUE (RSA 4096, 30+ years). Never reuse another app's key.
# Usage: scripts/make-keystore.sh [output-dir]   (default: ../Keystore)
set -euo pipefail
OUT="${1:-$(cd "$(dirname "$0")/.." && pwd)/../Keystore}"
mkdir -p "$OUT"
JKS="$OUT/netmasterblue-release.jks"
[ -e "$JKS" ] && { echo "Refusing to overwrite $JKS"; exit 1; }
PASS="$(openssl rand -hex 16)"
ALIAS="netmasterblue"
keytool -genkeypair -v -keystore "$JKS" -storetype JKS -alias "$ALIAS" -keyalg RSA -keysize 4096 -validity 12775 \
  -storepass "$PASS" -keypass "$PASS" -dname "CN=Hamid Yarali, OU=NET MASTER BLUE, O=Hamid Yarali, C=IR" >/dev/null 2>&1
cat > "$OUT/keystore.properties" <<EOP
storeFile=$JKS
storePassword=$PASS
keyAlias=$ALIAS
keyPassword=$PASS
EOP
chmod 600 "$OUT/keystore.properties" "$JKS"
echo "Created $JKS (alias $ALIAS). Back it up: losing it means you can never update the app."
