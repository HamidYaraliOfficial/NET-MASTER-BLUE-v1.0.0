# Permissions / مجوزها

| Permission | Why / چرا | When asked |
|---|---|---|
| `INTERNET` | Speed test, DoH, public IP, ping/TCP/TLS tools | install-time |
| `ACCESS_NETWORK_STATE` | Connection type, link properties, VPN/captive/metered flags | install-time |
| `ACCESS_WIFI_STATE` | RSSI, link speed, frequency, DHCP info | install-time |
| `CHANGE_WIFI_STATE` | Ask Android to refresh the Wi-Fi scan list | install-time |
| `ACCESS_FINE_LOCATION` | Android requires it to reveal SSID/BSSID and Wi-Fi scan results. Location is **not** read or stored by the app. | runtime, only in Wi-Fi Analyzer, after an explanation; if denied everything else still works |

Not used: `MANAGE_EXTERNAL_STORAGE`, `PACKAGE_USAGE_STATS` (per-app traffic not implemented), `NEARBY_WIFI_DEVICES`, `ACCESS_LOCAL_NETWORK` (needed only for apps targeting API 37+; this app targets API 34), `VpnService`.

Android notes: Android 13+ can also use `NEARBY_WIFI_DEVICES`; this version uses `ACCESS_FINE_LOCATION` on all versions for simplicity. On Android ≤12, device location services must be ON for scan results. Scans are throttled (about 4 per 2 minutes in the foreground). Android 6+ hides the real MAC address.
