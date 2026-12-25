// NET MASTER BLUE - network math core (no UI, no BigInt, ES2017 safe)
// IPv4 values are unsigned 32-bit numbers; IPv6 values are arrays of 8 x 16-bit groups.

export function parseIPv4(s) {
  if (typeof s !== 'string') return null;
  var p = s.trim().split('.');
  if (p.length !== 4) return null;
  var n = 0;
  for (var i = 0; i < 4; i++) {
    if (!/^\d{1,3}$/.test(p[i])) return null;
    var v = parseInt(p[i], 10);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}
export function fmtIPv4(n) {
  return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join('.');
}
export function maskFromPrefix(p) {
  if (p <= 0) return 0;
  return (0xFFFFFFFF << (32 - p)) >>> 0;
}
export function prefixFromMask(m) {
  var bits = (m >>> 0).toString(2).padStart(32, '0');
  if (!/^1*0*$/.test(bits)) return -1;
  return bits.indexOf('0') === -1 ? 32 : bits.indexOf('0');
}
export function toBin32(n) {
  var b = (n >>> 0).toString(2).padStart(32, '0');
  return [b.slice(0, 8), b.slice(8, 16), b.slice(16, 24), b.slice(24)].join('.');
}
// "192.168.1.10/24" or "192.168.1.10 255.255.255.0" -> {ip, prefix} | null
export function parseCidr(s) {
  s = String(s || '').trim();
  var m = s.match(/^([\d.]+)\s*\/\s*(\d{1,2})$/);
  if (m) {
    var ip = parseIPv4(m[1]), pf = parseInt(m[2], 10);
    if (ip === null || pf > 32) return null;
    return { ip: ip, prefix: pf };
  }
  m = s.match(/^([\d.]+)\s+([\d.]+)$/);
  if (m) {
    var ip2 = parseIPv4(m[1]), mk = parseIPv4(m[2]);
    if (ip2 === null || mk === null) return null;
    var pf2 = prefixFromMask(mk);
    if (pf2 < 0) return null;
    return { ip: ip2, prefix: pf2 };
  }
  return null;
}
export function calcIPv4(ip, prefix) {
  var mask = maskFromPrefix(prefix);
  var net = (ip & mask) >>> 0;
  var wild = (~mask) >>> 0;
  var bc = (net | wild) >>> 0;
  var total = Math.pow(2, 32 - prefix);
  var usable, first, last;
  if (prefix === 32) { usable = 1; first = net; last = net; }
  else if (prefix === 31) { usable = 2; first = net; last = bc; }
  else { usable = total - 2; first = net + 1; last = bc - 1; }
  return {
    ip: ip, prefix: prefix, mask: mask, wildcard: wild, network: net, broadcast: bc,
    first: first, last: last, total: total, usable: usable, cls: ipClass(ip), kind: ipKind(ip)
  };
}
export function ipClass(ip) {
  var a = Math.floor(ip / 16777216);
  if (a < 128) return 'A'; if (a < 192) return 'B'; if (a < 224) return 'C'; if (a < 240) return 'D'; return 'E';
}
export function ipKind(ip) {
  var a = Math.floor(ip / 16777216), b = Math.floor(ip / 65536) % 256;
  if (a === 10) return 'private';
  if (a === 172 && b >= 16 && b <= 31) return 'private';
  if (a === 192 && b === 168) return 'private';
  if (a === 127) return 'loopback';
  if (a === 169 && b === 254) return 'linklocal';
  if (a === 100 && b >= 64 && b <= 127) return 'cgnat';
  if (a >= 224 && a <= 239) return 'multicast';
  if (a === 0) return 'unspecified';
  if (a >= 240) return 'reserved';
  return 'public';
}
// Split a network into N equal subnets (N rounded up to power of two)
export function splitByCount(ip, prefix, count) {
  var bits = Math.ceil(Math.log(Math.max(1, count)) / Math.LN2);
  var np = prefix + bits;
  if (np > 32) return null;
  var base = (ip & maskFromPrefix(prefix)) >>> 0, step = Math.pow(2, 32 - np), out = [];
  for (var i = 0; i < Math.pow(2, bits); i++) out.push(calcIPv4((base + i * step) >>> 0, np));
  return out;
}
export function prefixForHosts(hosts) { // textbook rule: usable = 2^(32-p) - 2 (smallest block is /30)
  for (var p = 30; p >= 0; p--) if (Math.pow(2, 32 - p) - 2 >= hosts) return p;
  return 0;
}
// VLSM: reqs=[{name,hosts}] inside parent ip/prefix. Largest first, aligned.
export function vlsm(ip, prefix, reqs) {
  var base = (ip & maskFromPrefix(prefix)) >>> 0;
  var end = base + Math.pow(2, 32 - prefix);
  var sorted = reqs.map(function (r, i) { return { name: r.name || ('Net' + (i + 1)), hosts: r.hosts }; })
    .sort(function (a, b) { return b.hosts - a.hosts; });
  var cur = base, rows = [], usedAddrs = 0;
  for (var i = 0; i < sorted.length; i++) {
    var p = prefixForHosts(sorted[i].hosts);
    if (p < prefix) return { error: 'too-big', rows: rows };
    var size = Math.pow(2, 32 - p);
    if (cur % size !== 0) cur = Math.ceil(cur / size) * size;
    if (cur + size > end) return { error: 'no-space', rows: rows, failed: sorted[i].name };
    var c = calcIPv4(cur >>> 0, p);
    rows.push({ name: sorted[i].name, need: sorted[i].hosts, net: c });
    usedAddrs += size; cur += size;
  }
  return { rows: rows, used: usedAddrs, total: end - base, free: end - base - usedAddrs, nextFree: cur < end ? cur : null };
}
export function overlaps(a, b) { // calcIPv4 results
  return !(a.broadcast < b.network || b.broadcast < a.network);
}

// ---------- IPv6 ----------
export function parseIPv6(s) {
  if (typeof s !== 'string') return null;
  s = s.trim().replace(/%.*$/, '').toLowerCase();
  if (!s || s.indexOf(':::') >= 0) return null;
  var v4 = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    var n = parseIPv4(v4[1]); if (n === null) return null;
    s = s.slice(0, s.length - v4[1].length) + ((n >>> 16) & 0xffff).toString(16) + ':' + (n & 0xffff).toString(16);
  }
  var dbl = s.split('::');
  if (dbl.length > 2) return null;
  var head = dbl[0] ? dbl[0].split(':') : [], tail = dbl.length === 2 && dbl[1] ? dbl[1].split(':') : [];
  var groups;
  if (dbl.length === 2) {
    var miss = 8 - head.length - tail.length; if (miss < 1) return null;
    groups = head.concat(new Array(miss + 1).join('0,').split(',').slice(0, miss), tail);
  } else groups = head;
  if (groups.length !== 8) return null;
  var out = [];
  for (var i = 0; i < 8; i++) {
    if (!/^[0-9a-f]{1,4}$/.test(groups[i])) return null;
    out.push(parseInt(groups[i], 16));
  }
  return out;
}
export function expandIPv6(g) { return g.map(function (x) { return x.toString(16).padStart(4, '0'); }).join(':'); }
export function compressIPv6(g) {
  var bestS = -1, bestL = 0, s = -1, l = 0;
  for (var i = 0; i <= 8; i++) {
    if (i < 8 && g[i] === 0) { if (s < 0) { s = i; l = 0; } l++; }
    else { if (l > bestL) { bestL = l; bestS = s; } s = -1; l = 0; }
  }
  var parts = g.map(function (x) { return x.toString(16); });
  if (bestL < 2) return parts.join(':');
  var left = parts.slice(0, bestS).join(':'), right = parts.slice(bestS + bestL).join(':');
  return left + '::' + right;
}
export function classifyIPv6(g) {
  var all0 = function (a) { return a.every(function (x) { return x === 0; }); };
  if (all0(g)) return 'unspecified';
  if (all0(g.slice(0, 7)) && g[7] === 1) return 'loopback';
  if ((g[0] & 0xffc0) === 0xfe80) return 'linklocal';
  if ((g[0] & 0xfe00) === 0xfc00) return 'ula';
  if ((g[0] & 0xff00) === 0xff00) return 'multicast';
  if (all0(g.slice(0, 5)) && g[5] === 0xffff) return 'v4mapped';
  if (g[0] === 0x2001 && g[1] === 0x0db8) return 'documentation';
  if ((g[0] & 0xe000) === 0x2000) return 'global';
  return 'reserved';
}
export function calcIPv6Prefix(g, prefix) {
  var net = g.slice(), last = g.slice();
  for (var i = 0; i < 8; i++) {
    var bits = Math.max(0, Math.min(16, prefix - i * 16));
    var m = bits === 0 ? 0 : (0xffff << (16 - bits)) & 0xffff;
    net[i] = g[i] & m; last[i] = (g[i] & m) | (~m & 0xffff);
  }
  return { network: net, last: last, hostBits: 128 - prefix, subnets64: prefix <= 64 ? Math.pow(2, 64 - prefix) : 0 };
}

// ---------- converters & misc ----------
export function convertNumber(str, base) { // base 2/10/16 -> all forms
  var v = parseInt(String(str).trim().replace(/^0x/i, ''), base);
  if (isNaN(v) || v < 0 || v > 4294967295) return null;
  return { dec: String(v), bin: v.toString(2), hex: v.toString(16).toUpperCase(), ip: fmtIPv4(v) };
}
export function analyzeMac(s) {
  var h = String(s || '').replace(/[^0-9a-fA-F]/g, '');
  if (h.length !== 12 || /[^0-9a-fA-F]/.test(String(s).replace(/[:.\-\s]/g, ''))) return null;
  var b0 = parseInt(h.slice(0, 2), 16);
  var up = h.toUpperCase();
  return {
    colon: up.match(/../g).join(':'), dash: up.match(/../g).join('-'), cisco: up.match(/..../g).join('.'),
    oui: up.slice(0, 6).match(/../g).join(':'),
    multicast: !!(b0 & 1), local: !!(b0 & 2)
  };
}
export function transferTime(bytes, bitsPerSec) { return bytes * 8 / bitsPerSec; }
export function mss(mtu, v6) { return mtu - (v6 ? 60 : 40); }
export function jitter(samples) {
  var ok = samples.filter(function (x) { return x != null; });
  if (ok.length < 2) return { avg: 0, max: 0 };
  var d = [];
  for (var i = 1; i < ok.length; i++) d.push(Math.abs(ok[i] - ok[i - 1]));
  return { avg: d.reduce(function (a, b) { return a + b; }, 0) / d.length, max: Math.max.apply(null, d) };
}
export function stats(samples) { // null = lost
  var ok = samples.filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; });
  var n = samples.length, r = { sent: n, recv: ok.length, lost: n - ok.length, loss: n ? (n - ok.length) * 100 / n : 0 };
  if (!ok.length) return r;
  r.min = ok[0]; r.max = ok[ok.length - 1];
  r.avg = ok.reduce(function (a, b) { return a + b; }, 0) / ok.length;
  r.median = ok.length % 2 ? ok[(ok.length - 1) / 2] : (ok[ok.length / 2 - 1] + ok[ok.length / 2]) / 2;
  var j = jitter(samples); r.jitter = j.avg; r.jitterMax = j.max;
  return r;
}
export function signalClass(dbm) {
  if (dbm >= -55) return 'excellent'; if (dbm >= -67) return 'good'; if (dbm >= -75) return 'fair'; if (dbm >= -85) return 'weak'; return 'veryweak';
}
// Wi-Fi quality score 0..100: RSSI 40%, latency 25%, loss 20%, link speed 15% (missing parts are re-weighted)
export function wifiScore(m) {
  var parts = [];
  if (m.rssi != null) parts.push([40, Math.max(0, Math.min(1, (m.rssi + 90) / 40))]);
  if (m.latency != null) parts.push([25, Math.max(0, Math.min(1, 1 - (m.latency - 10) / 190))]);
  if (m.loss != null) parts.push([20, Math.max(0, Math.min(1, 1 - m.loss / 10))]);
  if (m.link != null) parts.push([15, Math.max(0, Math.min(1, m.link / 300))]);
  if (!parts.length) return null;
  var w = parts.reduce(function (a, p) { return a + p[0]; }, 0), s = parts.reduce(function (a, p) { return a + p[0] * p[1]; }, 0);
  return Math.round(s / w * 100);
}
export function wifiChannel(freq) {
  if (freq === 2484) return 14;
  if (freq >= 2412 && freq <= 2472) return (freq - 2407) / 5;
  if (freq >= 5160 && freq <= 5885) return (freq - 5000) / 5;
  if (freq >= 5955 && freq <= 7115) return (freq - 5950) / 5;
  return 0;
}
export function wifiBand(freq) { return freq < 3000 ? '2.4' : freq < 5900 ? '5' : '6'; }
// congestion score for candidate center freq with 20MHz width: sum of overlap-weighted power
export function congestion(aps, centerFreq, width) {
  var s = 0;
  aps.forEach(function (a) {
    var half = (a.width || 20) / 2 + width / 2, d = Math.abs(a.center - centerFreq);
    if (d < half) s += (1 - d / half) * Math.pow(10, (a.level + 100) / 20) / 100;
  });
  return s;
}
