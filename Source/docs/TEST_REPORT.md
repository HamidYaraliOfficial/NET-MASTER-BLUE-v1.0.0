# Test report / گزارش تست — NET MASTER BLUE 1.0.0

**Honest summary / خلاصهٔ صادقانه:** automated tests passed, but the app has **not** been run on a physical Android phone or an Android emulator by the build author (none was available). Android-specific bridge features (Wi-Fi, ping, traceroute, NSD, TLS, traffic) are compiled and unit-checked only where noted; their runtime behaviour on real devices is **untested**. The live Cloudflare/Google endpoints were **not** contacted during tests (they were simulated).

## What was run
| Test | Result | Scope |
|---|---|---|
| `npm test` → `tests/netmath.test.mjs` | 18 groups passed | IPv4/IPv6 parsing, CIDR, /30–/32 rules, subnet split, VLSM (+overlap), IPv6 compress/expand/classify/prefix, converters, MAC, stats/jitter, wifi channel/score |
| `tests/PingParserTest.java` (JVM) | 9 checks passed | Parsing of ping output: reply, hostname+IP, TTL exceeded, unreachable, unknown host, timeout, IPv6, permission denied |
| `tests/e2e.py` (Playwright Chromium) | **230 checks passed, 0 failed** | see below |
| `es-check es2018` on `app.js` | passed | bundle is ES2018 (target chrome61) |
| Java compile | passed | `javac --release 8` against API-23 `android.jar`, dexed with `dx` |
| APK inspection (`scripts/verify-apk.sh`) | passed | v1+v2+v3 signed, Owner `CN=Hamid Yarali…`, not debuggable, 5 permissions, minSdk 24, targetSdk 34, versionCode 10000 |
| Reproducible rebuild | identical | Clean copy of `Source` (fresh `npm ci`) rebuilt to a byte-identical APK (same SHA-256) |

### e2e details
Served from `https://appassets.androidplatform.net/` (same origin as the Android shell), simulated Android bridge (`tests/stub-native.js`), mocked Cloudflare/Google responses.
- Viewports 851×393, 640×360, 393×851 × Persian (RTL) and English (LTR): boots, direction correct, Back returns `exit` on Home, all 18 tool pages render with no horizontal overflow, bottom bar/header do not overlap, speed test completes and saves, Wi-Fi scan draws the channel graph, no JS/console errors (CSP violations would show as errors), no requests outside `appassets`, `speed.cloudflare.com`, `cloudflare-dns.com`, `dns.google`.
- Old-engine run: `Array.flat/flatMap/at`, `Object.fromEntries`, `String.replaceAll/at`, `Promise.allSettled`, `replaceChildren`, `WeakRef`, `FinalizationRegistry`, `globalThis` removed → app still boots.
- Flows: IPv4/VLSM/IPv6 calculators, DoH lookup + NXDOMAIN, ping, traceroute (hops + silent hop `*`), port check (refuses without authorisation), TLS inspector, diagnosis, mDNS list, topology add, quiz, language switch to RTL.
- Boot error screen: with `app.js` deliberately broken, `boot.js` prints the error, WebView/Chrome version and screen size.
- Browser without bridge: native-only tools explain themselves instead of showing fake data.

## Not tested (please test on a real phone)
Install/launch, WebView back button, runtime permission dialog, real Wi-Fi scan/RSSI, real `/system/bin/ping` & traceroute output on your device, NSD, TLS against real servers, live speed-test endpoints (CORS from the WebView origin), battery/RAM, Android 7–14 differences, old-WebView CSS (checked only by avoiding newer CSS features; no Chrome 64 browser was available).
If anything fails, send a screenshot of the status screen (it prints the stage, error, WebView version and screen size).
