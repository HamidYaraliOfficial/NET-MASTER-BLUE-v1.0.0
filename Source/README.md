<p align="center"><img src="docs/logo.png" width="120" alt="NET MASTER BLUE logo"></p>

<h1 align="center">NET MASTER BLUE — نت مستر</h1>

<p align="center"><b>Network analyzer · Wi-Fi manager · Internet diagnostics · IP toolkit for Android</b><br>
<b>ابزار جامع تحلیل، مدیریت و عیب‌یابی شبکه برای اندروید</b></p>

<p align="center">Android 7.0+ · Persian & English · No ads · No in-app purchases · No accounts<br>
Developers: <b>Hamid Yarali (حمید یارعلی)</b> & <b>Hamed Yarali (حامد یارعلی)</b></p>

---

## فارسی

### معرفی
«نت مستر» یک جعبه‌ابزار شبکه برای اندروید است: تست سرعت با گیج زنده، آنالیزور Wi-Fi با نمودار کانال، پینگ و Traceroute واقعی، ابزارهای DNS، ماشین‌حساب IP/Subnet/VLSM، کشف مجاز شبکهٔ محلی، بازرس TLS، عیب‌یابی هوشمند، طراح نقشهٔ شبکه و مرکز آموزش. اصول طراحی: **دقت، حریم خصوصی، سرعت و کار آفلاین برای ابزارهای محلی**.

### تصاویر
| | | |
|---|---|---|
| ![](docs/screenshots/fa/01_home_fa.jpg) | ![](docs/screenshots/fa/02_wifi_fa.jpg) | ![](docs/screenshots/fa/03_tools_fa.jpg) |
| ![](docs/screenshots/fa/04_ping_fa.jpg) | ![](docs/screenshots/fa/05_dns_fa.jpg) | ![](docs/screenshots/fa/06_trace_fa.jpg) |
| ![](docs/screenshots/fa/07_ip_fa.jpg) | ![](docs/screenshots/fa/08_topo_fa.jpg) | ![](docs/screenshots/fa/09_diag_fa.jpg) |

> تصاویر از رابط واقعی برنامه با پل اندروید شبیه‌سازی‌شده و داده‌های نمونه ساخته شده‌اند (عکس از گوشی واقعی نیستند).

### امکانات (وضعیت واقعی این نسخه ۱٫۰٫۰)
- **تست سرعت**: دانلود، آپلود، تأخیر، جیتر و افت بسته (HTTPS، سرور Cloudflare)، نمایش مصرف داده قبل از تست، تاریخچه.
- **مرکز اطلاعات شبکه**: نوع اتصال، IPv4/IPv6، Gateway، DNS، Subnet Mask، VPN، Private DNS، Metered، Captive Portal، DHCP؛ وضعیت «محدود/نامشخص» به‌جای داده ساختگی.
- **آنالیزور Wi-Fi**: RSSI زنده، فرکانس/کانال، اسکن، نمودار کانال، پیشنهاد کانال کم‌تراکم، نوع امنیت، شاخص کیفیت.
- **پینگ** (ICMP سیستم با بازگشت به TCP)، حالت پیوسته با هشدار قطعی، چندمقصدی؛ **Traceroute** (ICMP/TTL).
- **DNS**: Lookup (DoH: Cloudflare/Google + DNS سیستم)، مقایسه، بنچمارک، بازرس DoH/DoT، راهنمای Private DNS.
- **IP و Subnet**: IPv4، IPv6، تقسیم Subnet، VLSM، تبدیل، MAC، MTU/MSS، زمان انتقال، مرجع پورت‌ها (آفلاین، تست‌شده).
- **شبکهٔ محلی**: بررسی محدودهٔ مجاز (TCP با نرخ محدود)، mDNS/NSD منفعل، فهرست دستگاه‌ها؛ **بررسی پورت** با تأیید مجوز.
- **عیب‌یابی هوشمند** (قواعد آفلاین)، **TLS Inspector**، **پایش ترافیک**، **حریم خصوصی شبکه**، **طراح توپولوژی**، **آموزش شبکه**، **گزارش‌ها** (TXT/CSV/JSON)، **پروفایل‌ها**، **چک‌لیست روتر**.
- جزئیات کامل و موارد «پیاده‌نشده» در [docs/FEATURES.md](docs/FEATURES.md).

### معماری و فناوری
پوستهٔ WebView تک‌Activity (Java) + رابط HTML/CSS/JS (بدون فریم‌ورک، باندل esbuild با هدف Chrome 61) + پل جاوا `NativeBridge` که فقط APIهای رسمی اندروید را صدا می‌زند (ConnectivityManager, WifiManager, NsdManager, TrafficStats, SSLSocket, ping سیستم). هستهٔ محاسبات شبکه (`web/src/netmath.js`) مستقل از UI و تست‌شده است. جزئیات: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### نصب
APK را از بخش Releases دانلود و نصب کنید (نصب از منابع ناشناس را برای مرورگر/مدیر فایل مجاز کنید) یا خودتان بسازید.

### ساخت (Build)
```bash
npm ci && npm test            # تست‌ها + esbuild
scripts/make-keystore.sh      # فقط یک‌بار؛ کلید ریلیز اختصاصی (در ../Keystore)
node scripts/build-apk.mjs    # ساخت آفلاین بدون Gradle (نیازمند JDK، aapt، dx، zipalign، apksigner)
```
روش Android Studio/Gradle و GitHub Actions: [docs/BUILD_GUIDE.md](docs/BUILD_GUIDE.md). **هرگز کلید (`*.jks`) یا `keystore.properties` را کامیت نکنید.**

### محدودیت‌های اندروید
اندروید MAC واقعی را پنهان می‌کند، اسکن Wi-Fi را محدود (throttle) می‌کند و برای خواندن SSID/اسکن به مجوز موقعیت نیاز دارد؛ ping/traceroute به ابزار سیستم وابسته‌اند. هرجا داده در دسترس نباشد، برنامه «محدود/نامشخص» نشان می‌دهد. جزئیات: [docs/PERMISSIONS.md](docs/PERMISSIONS.md).

### حریم خصوصی
بدون تبلیغ، حساب کاربری و ردیاب؛ داده‌ها فقط روی دستگاه. [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md)

---

## English

### Overview
**NET MASTER BLUE** is a network toolkit for Android: live speed-test gauge, Wi-Fi analyzer with channel graph, real ping and traceroute, DNS tools, IP/Subnet/VLSM calculators, authorised LAN discovery, TLS inspector, smart diagnosis, topology designer and a learning center. Principles: **accuracy, privacy, performance, and offline operation for local tools**.

### Screenshots
| | | |
|---|---|---|
| ![](docs/screenshots/en/01_home_en.jpg) | ![](docs/screenshots/en/02_wifi_en.jpg) | ![](docs/screenshots/en/03_tools_en.jpg) |
| ![](docs/screenshots/en/04_ping_en.jpg) | ![](docs/screenshots/en/05_dns_en.jpg) | ![](docs/screenshots/en/06_trace_en.jpg) |
| ![](docs/screenshots/en/07_ip_en.jpg) | ![](docs/screenshots/en/08_topo_en.jpg) | ![](docs/screenshots/en/09_diag_en.jpg) |

> Images are rendered from the real app UI using a simulated Android bridge and sample data (not photos of a physical phone).

### Features (actual status of v1.0.0)
- **Speed test**: download, upload, latency, jitter, loss (HTTPS, Cloudflare), data-usage estimate before each test, history.
- **Network Information Center**: connection type, IPv4/IPv6, gateway, DNS, subnet mask, VPN, Private DNS, metered, captive portal, DHCP; "Restricted/Unknown" instead of fake values.
- **Wi-Fi Analyzer**: live RSSI, frequency/channel, scan, channel graph, least-congested hint, security type, quality score.
- **Ping** (system ICMP with TCP fallback), continuous mode with outage alerts, multi-target; **Traceroute** (ICMP/TTL).
- **DNS**: lookup (DoH: Cloudflare/Google + system resolver), compare, benchmark, DoH/DoT inspector, Private DNS guide.
- **IP & Subnet**: IPv4, IPv6, subnet split, VLSM, converters, MAC, MTU/MSS, transfer time, port reference (offline, unit-tested).
- **LAN**: authorised range probe (rate-limited TCP), passive mDNS/NSD, inventory; **port check** with authorisation confirmation.
- **Smart diagnosis** (offline rules), **TLS inspector**, **traffic monitor**, **network privacy**, **topology designer**, **learning center**, **reports** (TXT/CSV/JSON), **profiles**, **router checklist**.
- Full list including what is **not** implemented: [docs/FEATURES.md](docs/FEATURES.md).

### Architecture & tech
Single-Activity WebView shell (Java) + HTML/CSS/JS UI (no framework, esbuild bundle targeting Chrome 61) + a Java `NativeBridge` using official Android APIs only (ConnectivityManager, WifiManager, NsdManager, TrafficStats, SSLSocket, system ping). The network math core (`web/src/netmath.js`) is UI-independent and tested. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Install
Download the APK from Releases and install it (allow installs from the browser/file manager), or build it yourself.

### Build
```bash
npm ci && npm test            # tests + esbuild
scripts/make-keystore.sh      # once; dedicated release key (written to ../Keystore)
node scripts/build-apk.mjs    # offline build without Gradle (needs JDK, aapt, dx, zipalign, apksigner)
```
Android Studio/Gradle and GitHub Actions: [docs/BUILD_GUIDE.md](docs/BUILD_GUIDE.md). **Never commit `*.jks` or `keystore.properties`.**

### Android limitations
Android hides the real MAC address, throttles Wi-Fi scans, requires the Location permission to read SSID/scan results, and ping/traceroute depend on the system ping tool. Where data is unavailable the app shows "Restricted/Unknown". See [docs/PERMISSIONS.md](docs/PERMISSIONS.md).

### Privacy
No ads, accounts or trackers; data stays on the device. [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md)

### Status
Version 1.0.0 was verified with unit tests, Chromium end-to-end tests and APK inspection. It has **not** been run on a physical Android device or emulator by the authors of this build; see [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

### License
MIT — see [LICENSE](LICENSE). Vazirmatn font: SIL OFL 1.1.

### Developers
**Hamid Yarali – حمید یارعلی** · **Hamed Yarali – حامد یارعلی**
