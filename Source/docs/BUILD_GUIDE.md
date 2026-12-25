# Build guide / راهنمای ساخت

## A) Offline build (no Gradle / no Google Maven) — used for the delivered APK
Requirements: Node 18+, JDK 17+ (`javac`), `aapt` (v1), `dx`/`dalvik-exchange`, `zipalign`, `apksigner`, and an `android.jar`.
```bash
sudo apt install openjdk-21-jdk-headless aapt zipalign apksigner dalvik-exchange android-sdk-platform-23   # Ubuntu 24.04
npm ci
scripts/make-keystore.sh            # creates ../Keystore/netmasterblue-release.jks + keystore.properties (once)
node scripts/build-apk.mjs          # → ../APK/netmasterblue-<version>-release.apk (+ .sha256, CERTIFICATE.txt)
scripts/verify-apk.sh ../APK/netmasterblue-1.0.0-release.apk
```
Env overrides: `ANDROID_JAR AAPT ZIPALIGN APKSIGNER DX KEYSTORE KEYSTORE_PROPS OUT_DIR`. The script refuses to sign without the release key and fails if the certificate is "Android Debug" or v2 is missing.
Note: compiled against the API-23 `android.jar` (newer APIs are called by reflection) with `targetSdkVersion 34` in the manifest; `density` is therefore not in `configChanges`.

## B) GitHub Actions (APK + AAB) — written, not run here
`.github/workflows/android-release.yml` (manual or tag `v*`): Java 17, Gradle 8.9, AGP 8.7.3. Secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Fails when a secret is missing or the certificate is a debug one.
Create the base64: `base64 -w0 netmasterblue-release.jks` (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("netmasterblue-release.jks"))`).

## C) Android Studio / Gradle — written, not run here
Open `android/`. Put `android/keystore.properties` (`storeFile, storePassword, keyAlias, keyPassword`; git-ignored). `gradle assembleRelease bundleRelease` fails without a release key (no debug fallback). No `gradlew` is included because it could not be generated offline; use Android Studio or `gradle` 8.9.
Run `npm run bundle` first (the built web assets in `android/app/src/main/assets/www` are committed, so this is only needed after editing `web/`).

## Versioning
`versionName` = `package.json` version; `versionCode = major*10000 + minor*100 + patch` (1.2.3 → 10203). Increase it for every release and sign with the same key.
