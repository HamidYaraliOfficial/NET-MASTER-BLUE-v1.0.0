# Feature status / وضعیت امکانات (v1.0.0)

Legend: ✅ implemented · 🟡 partial · ❌ not in this version

| Area / بخش | Status | Notes / توضیح |
|---|---|---|
| Speed test (down/up/latency/jitter/loss) | ✅ | HTTPS to Cloudflare; latency here is HTTP-based, not ICMP. Single server (no manual server list). |
| Data-usage estimate & cap | ✅ | Shown on Home; caps configurable in Settings. |
| Speed history, trend, Wi-Fi vs mobile comparison | ✅ | Reports page. |
| Network Information Center | ✅ | Unavailable fields shown as Restricted/Unknown/Not supported. MAC is always "Restricted" (Android hides it). |
| ISP / ASN / public IP | ✅ | Optional, online (Cloudflare `/meta`), location is approximate. |
| Mobile network details (4G/5G, operator, signal) | 🟡 | Only transport type, roaming, metered. No operator/cell data (avoids sensitive SIM data). |
| Wi-Fi analyzer: info, live RSSI, scan, channel graph, recommendation, quality score | ✅ | Needs Location permission; scans are throttled by Android. 6 GHz shown only if the device reports it. |
| Wi-Fi comparison table | ✅ | Scan table (signal, channel, security). |
| Wi-Fi location notes / coverage comparison | ❌ | |
| Ping (single, continuous, multi-target, analysis) | ✅ | System ICMP; automatic TCP fallback (labelled). |
| Traceroute (ICMP/TTL, rDNS, compare with previous, share) | 🟡 | No UDP/TCP traceroute, no IPv6-specific mode. Times approximate if the system ping omits them. |
| DNS lookup (A/AAAA/CNAME/MX/NS/TXT/SOA/CAA/SRV/PTR) | ✅ | Via DoH (Cloudflare, Google). System resolver: A/AAAA only. |
| DNS compare, benchmark, DoH/DoT inspector | ✅ | Quad9/OpenDNS/custom resolvers for lookups: ❌ (DoT reachability check includes Quad9). |
| DNS configuration | 🟡 | Shows current DNS and guides to Android Private DNS (apps cannot change DNS directly). |
| IPv4/IPv6/CIDR/Subnet/VLSM/converters/MAC/MTU/MSS/transfer time | ✅ | Unit-tested core. Subnet CSV/TXT via share sheet. OUI vendor lookup ❌. |
| LAN discovery: range probe, mDNS/NSD, inventory | 🟡 | mDNS lists service names/types only (no IP resolve). Device history (changes over time) ❌. |
| Port diagnostics | ✅ | Authorisation checkbox, max 20 ports, presets. |
| Smart Internet Diagnosis + offline help base | ✅ | Rule-based. Online AI ❌. |
| Wi-Fi security info + router checklist | 🟡 | Security type per scanned AP + 10-item router checklist. Other preset checklists ❌. |
| TLS Inspector | ✅ | Chain, expiry, SAN, hostname, protocol, cipher; standard validation (never bypassed). |
| Network monitor: live traffic, connection history | 🟡 | While the app is open. Per-app traffic, daily/weekly/monthly reports, background monitoring ❌. |
| Privacy center | 🟡 | VPN status, public IP, Private DNS, IPv6 reachability. WebRTC/DNS-leak tests ❌. No VpnService. |
| Topology designer | 🟡 | Drag/connect/label/IP/VLAN/badges, 3 templates, JSON & SVG text export. PNG/PDF export ❌. |
| Learning center | ✅ | 16 lessons, 12-question quiz, flashcards, progress. |
| Reports | 🟡 | TXT/CSV/JSON via share sheet, privacy masking. PDF ❌. |
| Profiles | ✅ | Save/compare current network. |
| Settings | 🟡 | Language, theme (Light/Dark/System/Deep Navy), font size, economy mode, speed caps, privacy toggles, data deletion. |
| Splash/Onboarding screens | ❌ | A short loading screen only. |
| NET MASTER PRO / ads | ❌ | Intentionally none: all features are free, no ads, no purchases. |
| APK | ✅ | Release-signed, offline build. |
| AAB | ❌ locally | Built by the GitHub Actions workflow / Gradle (`bundleRelease`) — not run here. |
