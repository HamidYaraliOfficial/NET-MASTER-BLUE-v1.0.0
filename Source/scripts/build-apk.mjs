// Offline APK build WITHOUT Gradle / Google Maven. Uses: JDK 17+, aapt, dx (dalvik-exchange) or d8, zipalign, apksigner, android.jar.
// On Ubuntu:  sudo apt install openjdk-21-jdk-headless aapt zipalign apksigner dalvik-exchange android-sdk-platform-23
// Or point env vars at a normal Android SDK build-tools folder (AAPT, ZIPALIGN, APKSIGNER, D8/DX, ANDROID_JAR).
// Release signing is mandatory: this script REFUSES to sign with a debug key.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const [maj, min, pat] = pkg.version.split('.').map(Number);
const versionCode = maj * 10000 + min * 100 + pat;
const env = process.env;
const ANDROID_JAR = env.ANDROID_JAR || '/usr/lib/android-sdk/platforms/android-23/android.jar';
const AAPT = env.AAPT || 'aapt', ZIPALIGN = env.ZIPALIGN || 'zipalign', APKSIGNER = env.APKSIGNER || 'apksigner';
const DX = env.DX || 'dalvik-exchange';
const KS = env.KEYSTORE || path.join(root, '../Keystore/netmasterblue-release.jks');
const PROPS = env.KEYSTORE_PROPS || path.join(root, '../Keystore/keystore.properties');
const OUTDIR = env.OUT_DIR || path.join(root, '../APK');
const run = (c, a, o = {}) => execFileSync(c, a, { stdio: 'inherit', ...o });

if (!fs.existsSync(KS) || !fs.existsSync(PROPS)) { console.error('Release keystore not found. Run scripts/make-keystore.sh first (never sign with a debug key).'); process.exit(1); }
const props = Object.fromEntries(fs.readFileSync(PROPS, 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));

const work = fs.mkdtempSync('/tmp/nmb-build-');
const main = path.join(root, 'android/app/src/main');
console.log('1/6 bundling web assets'); run('node', [path.join(root, 'scripts/bundle.mjs')]);
console.log('2/6 compiling Java (Java 8 bytecode)'); fs.mkdirSync(path.join(work, 'classes'));
const javas = fs.readdirSync(path.join(main, 'java/com/hamidyarali/netmasterblue')).map(f => path.join(main, 'java/com/hamidyarali/netmasterblue', f));
run('javac', ['--release', '8', '-Xlint:-options', '-cp', ANDROID_JAR, '-d', path.join(work, 'classes'), ...javas]);
console.log('3/6 dexing'); run(DX, ['--dex', '--min-sdk-version=24', `--output=${path.join(work, 'classes.dex')}`, path.join(work, 'classes')]);
console.log('4/6 packaging resources'); const unsigned = path.join(work, 'unsigned.apk');
run(AAPT, ['package', '-f', '-M', path.join(main, 'AndroidManifest.xml'), '-S', path.join(main, 'res'), '-A', path.join(main, 'assets'), '-I', ANDROID_JAR,
  '--min-sdk-version', '24', '--target-sdk-version', '34', '--version-code', String(versionCode), '--version-name', pkg.version, '-F', unsigned]);
run(AAPT, ['add', unsigned, 'classes.dex'], { cwd: work });
console.log('5/6 zipalign'); const aligned = path.join(work, 'aligned.apk'); run(ZIPALIGN, ['-p', '-f', '4', unsigned, aligned]);
console.log('6/6 signing (v1+v2+v3, release key)'); fs.mkdirSync(OUTDIR, { recursive: true });
const name = `netmasterblue-${pkg.version}-release.apk`, out = path.join(OUTDIR, name);
run(APKSIGNER, ['sign', '--ks', KS, '--ks-key-alias', props.keyAlias, '--ks-pass', 'pass:' + props.storePassword, '--key-pass', 'pass:' + props.keyPassword,
  '--v1-signing-enabled', 'true', '--v2-signing-enabled', 'true', '--v3-signing-enabled', 'true', '--v4-signing-enabled', 'false', '--out', out, aligned]);
const cert = execFileSync(APKSIGNER, ['verify', '--verbose', '--print-certs', out]).toString();
if (/Android Debug/i.test(cert) || !/Verified using v2 scheme \(APK Signature Scheme v2\): true/.test(cert)) { fs.rmSync(out); console.error('Build FAILED: debug certificate or missing v2 signature'); process.exit(2); }
fs.writeFileSync(path.join(OUTDIR, 'CERTIFICATE.txt'), cert);
const sha = execFileSync('sha256sum', [out]).toString().split(' ')[0]; fs.writeFileSync(out + '.sha256', `${sha}  ${name}\n`);
fs.rmSync(work, { recursive: true, force: true }); console.log('OK ->', out, 'versionCode', versionCode, 'sha256', sha);
