/* Test/screenshot stub for window.NMNative (simulates the Android bridge). NOT shipped in the APK. */
(function () {
  var t0 = Date.now(), rx = 5e8, tx = 1e8, scanN = 0;
  var info = { connected: true, transports: ['wifi'], internet: true, validated: true, captive: false, metered: false, roaming: false, downKbps: 433000, upKbps: 433000, iface: 'wlan0',
    addresses: [{ ip: '192.168.1.23', prefix: 24 }, { ip: 'fe80::a1b2:c3ff:fe00:1', prefix: 64 }], gateways: ['192.168.1.1'], dns: ['192.168.1.1', '1.1.1.1'], domains: '', proxy: '', mtu: 1500, privateDns: false };
  var wifi = { enabled: true, hasLocation: true, connected: true, ssid: 'Home-5G', bssid: 'AA:BB:CC:11:22:33', rssi: -52, linkSpeed: 433, frequency: 5180, ip: '192.168.1.23', txSpeed: 433, rxSpeed: 390,
    dhcp: { ip: '192.168.1.23', gateway: '192.168.1.1', netmask: '255.255.255.0', dns1: '192.168.1.1', dns2: '1.1.1.1', server: '192.168.1.1', lease: 86400 } };
  function aps() { var j = (scanN++ % 3) - 1; return [['Home-5G', 5180, -52, 1, 5190, '[WPA2-PSK-CCMP][ESS]'], ['dlink_RM4', 2427, -40, 0, 2427, '[WPA2-PSK-CCMP][WPS][ESS]'], ['ITREE450', 2457, -44, 0, 2457, '[WPA2-PSK-CCMP][ESS]'], ['Verizon-3025', 2432, -66, 0, 2432, '[WPA2-PSK][ESS]'], ['LearnTree', 2412, -58, 0, 2412, '[ESS]'], ['AGECW', 2417, -77, 0, 2417, '[WPA2-PSK-CCMP][ESS]'], ['Office-AP', 5220, -63, 1, 5230, '[RSN-SAE-CCMP][ESS]'], ['Cafe-Guest', 2462, -71 + j, 0, 2462, '[ESS]'], ['Neighbor5', 5745, -80, 1, 5755, '[WPA2-PSK-CCMP][ESS]']].map(function (a, i) { return { ssid: a[0], bssid: '00:11:22:33:44:' + (10 + i), level: a[2], freq: a[1], caps: a[5], width: a[3], c0: a[4], c1: 0 }; }); }
  var hops = ['192.168.1.1', '10.20.0.1', '172.16.9.5', '', '62.115.1.8', '1.1.1.1'];
  var ops = {
    info: function () { return info; }, wifi: function () { return wifi; }, device: function () { return { brand: 'Test', model: 'Emulated', android: '14', sdk: 34 }; },
    hasPerm: function () { return { location: true, locationOn: true }; }, reqPerm: function () { return { ok: true }; },
    scan: function () { return { results: aps(), started: true, fresh: true, locationOn: true }; },
    ping: function (a) { if (a.ttl) { var h = hops[a.ttl - 1]; if (a.ttl >= 6) return { ok: true, ms: 12 + a.ttl, ttl: 57, from: '1.1.1.1', status: 'reply', method: 'icmp' }; return h ? { ok: false, ms: 3 + a.ttl * 2.5, status: 'ttl_exceeded', from: h, method: 'icmp' } : { ok: false, ms: -1, status: 'timeout', method: 'icmp' }; } return { ok: true, ms: 9 + Math.random() * 9, ttl: 57, from: a.host, status: 'reply', method: 'icmp' }; },
    resolve: function (a) { return /nope/.test(a.host) ? { ok: false, status: 'nxdomain', ms: 20 } : { ok: true, v4: ['93.184.216.34'], v6: [], ms: 14 }; }, rdns: function (a) { return { name: a.ip === '192.168.1.1' ? 'router.lan' : null }; },
    tcp: function (a) { return { open: a.port === 80 || a.port === 443, status: a.port === 80 || a.port === 443 ? 'open' : 'closed', ms: 4.2 }; },
    tls: function (a) { return { ok: true, protocol: 'TLSv1.3', cipher: 'TLS_AES_128_GCM_SHA256', tcpMs: 12, tlsMs: 38, hostnameOk: true, chain: [{ subject: 'CN=' + a.host, issuer: 'CN=R11,O=Let\'s Encrypt,C=US', from: Date.now() - 30 * 864e5, to: Date.now() + 60 * 864e5, serial: 'abcd', sigAlg: 'SHA256withRSA', keyAlg: 'RSA', keyBits: 2048, sha256: 'AA:BB:CC', sans: [a.host, 'www.' + a.host] }] }; },
    traffic: function () { rx += 6e5 + Math.random() * 4e5; tx += 1.5e5; return { rx: rx, tx: tx, mrx: 1e8, mtx: 2e7, t: Date.now() }; },
    nsd: function () { return { services: [{ name: 'Living Room TV', type: '_googlecast._tcp.' }, { name: 'HP LaserJet', type: '_ipp._tcp.' }, { name: 'NAS-01', type: '_smb._tcp.' }] }; },
    share: function () { return { ok: true }; }, copy: function () { return { ok: true }; }, settings: function () { return { ok: true }; }
  };
  window.NMNative = {
    call: function (op, args, cb) { var a = JSON.parse(args || '{}'); setTimeout(function () { var r = ops[op] ? ops[op](a) : { error: 'unknown-op' }; window.__ic.cb(cb, JSON.stringify(r)); }, 25); },
    sync: function (op, args) { return JSON.stringify(ops[op] ? ops[op](JSON.parse(args || '{}')) : { error: 'unknown-op' }); }
  };
})();
