import assert from 'node:assert/strict';
import * as m from '../web/src/netmath.js';
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('parseIPv4 valid/invalid', () => {
  assert.equal(m.parseIPv4('192.168.1.1'), 3232235777);
  for (const bad of ['256.1.1.1', '1.2.3', '1.2.3.4.5', 'a.b.c.d', '', '01.2.3.4x']) assert.equal(m.parseIPv4(bad), null);
});
t('fmt/parse roundtrip', () => { assert.equal(m.fmtIPv4(m.parseIPv4('10.20.30.40')), '10.20.30.40'); });
t('calc /24', () => {
  const c = m.calcIPv4(m.parseIPv4('192.168.1.77'), 24);
  assert.equal(m.fmtIPv4(c.network), '192.168.1.0'); assert.equal(m.fmtIPv4(c.broadcast), '192.168.1.255');
  assert.equal(m.fmtIPv4(c.first), '192.168.1.1'); assert.equal(m.fmtIPv4(c.last), '192.168.1.254');
  assert.equal(c.usable, 254); assert.equal(m.fmtIPv4(c.mask), '255.255.255.0'); assert.equal(m.fmtIPv4(c.wildcard), '0.0.0.255');
  assert.equal(c.cls, 'C'); assert.equal(c.kind, 'private');
});
t('calc /30 /31 /32 /0', () => {
  assert.equal(m.calcIPv4(m.parseIPv4('10.0.0.5'), 30).usable, 2);
  assert.equal(m.calcIPv4(m.parseIPv4('10.0.0.5'), 31).usable, 2);
  assert.equal(m.calcIPv4(m.parseIPv4('10.0.0.5'), 32).usable, 1);
  const z = m.calcIPv4(m.parseIPv4('1.2.3.4'), 0); assert.equal(z.total, 4294967296); assert.equal(m.fmtIPv4(z.broadcast), '255.255.255.255');
});
t('mask <-> prefix', () => {
  assert.equal(m.prefixFromMask(m.parseIPv4('255.255.252.0')), 22); assert.equal(m.prefixFromMask(m.parseIPv4('255.0.255.0')), -1);
  assert.equal(m.maskFromPrefix(0), 0); assert.equal(m.fmtIPv4(m.maskFromPrefix(32)), '255.255.255.255');
});
t('parseCidr forms', () => {
  assert.deepEqual(m.parseCidr('10.1.2.3/8'), { ip: m.parseIPv4('10.1.2.3'), prefix: 8 });
  assert.equal(m.parseCidr('10.1.2.3 255.255.255.128').prefix, 25); assert.equal(m.parseCidr('10.1.2.3/33'), null);
});
t('ip kinds', () => {
  const k = s => m.ipKind(m.parseIPv4(s));
  assert.equal(k('172.16.0.1'), 'private'); assert.equal(k('172.32.0.1'), 'public'); assert.equal(k('100.64.1.1'), 'cgnat');
  assert.equal(k('127.0.0.1'), 'loopback'); assert.equal(k('169.254.3.3'), 'linklocal'); assert.equal(k('8.8.8.8'), 'public');
});
t('splitByCount', () => {
  const r = m.splitByCount(m.parseIPv4('192.168.0.0'), 24, 4);
  assert.equal(r.length, 4); assert.equal(r[0].prefix, 26); assert.equal(m.fmtIPv4(r[3].network), '192.168.0.192');
  assert.equal(m.splitByCount(m.parseIPv4('1.1.1.0'), 31, 8), null);
});
t('prefixForHosts', () => {
  assert.equal(m.prefixForHosts(2), 30); assert.equal(m.prefixForHosts(3), 29); assert.equal(m.prefixForHosts(254), 24); assert.equal(m.prefixForHosts(255), 23); assert.equal(m.prefixForHosts(1), 30);
});
t('vlsm classic example', () => {
  const r = m.vlsm(m.parseIPv4('192.168.10.0'), 24, [{ name: 'A', hosts: 100 }, { name: 'B', hosts: 50 }, { name: 'C', hosts: 20 }, { name: 'D', hosts: 2 }]);
  assert.equal(r.rows.length, 4);
  assert.deepEqual(r.rows.map(x => m.fmtIPv4(x.net.network) + '/' + x.net.prefix), ['192.168.10.0/25', '192.168.10.128/26', '192.168.10.192/27', '192.168.10.224/30']);
  assert.equal(r.used, 128 + 64 + 32 + 4); assert.equal(r.free, 256 - 228);
  for (let i = 0; i < r.rows.length; i++) for (let j = i + 1; j < r.rows.length; j++) assert.equal(m.overlaps(r.rows[i].net, r.rows[j].net), false);
});
t('vlsm no space', () => {
  const r = m.vlsm(m.parseIPv4('10.0.0.0'), 24, [{ name: 'X', hosts: 200 }, { name: 'Y', hosts: 200 }]);
  assert.equal(r.error, 'no-space');
});
t('ipv6 parse/compress/expand', () => {
  const g = m.parseIPv6('2001:db8::1'); assert.deepEqual(g, [0x2001, 0xdb8, 0, 0, 0, 0, 0, 1]);
  assert.equal(m.expandIPv6(g), '2001:0db8:0000:0000:0000:0000:0000:0001'); assert.equal(m.compressIPv6(g), '2001:db8::1');
  assert.equal(m.compressIPv6(m.parseIPv6('::')), '::'); assert.equal(m.compressIPv6(m.parseIPv6('::1')), '::1');
  assert.equal(m.compressIPv6(m.parseIPv6('2001:0:0:1:0:0:0:1')), '2001:0:0:1::1');
  assert.deepEqual(m.parseIPv6('::ffff:192.0.2.1'), [0, 0, 0, 0, 0, 0xffff, 0xc000, 0x201]);
  for (const bad of ['1::2::3', '12345::1', 'g::1', '1:2:3:4:5:6:7', ':::']) assert.equal(m.parseIPv6(bad), null);
});
t('ipv6 classify', () => {
  const c = s => m.classifyIPv6(m.parseIPv6(s));
  assert.equal(c('fe80::1'), 'linklocal'); assert.equal(c('2606:4700::1111'), 'global'); assert.equal(c('fd12::1'), 'ula');
  assert.equal(c('ff02::1'), 'multicast'); assert.equal(c('::1'), 'loopback'); assert.equal(c('2001:db8::5'), 'documentation');
});
t('ipv6 prefix', () => {
  const r = m.calcIPv6Prefix(m.parseIPv6('2001:db8:abcd:12::5'), 64);
  assert.equal(m.compressIPv6(r.network), '2001:db8:abcd:12::'); assert.equal(m.compressIPv6(r.last), '2001:db8:abcd:12:ffff:ffff:ffff:ffff');
});
t('convert', () => { assert.deepEqual(m.convertNumber('255', 10), { dec: '255', bin: '11111111', hex: 'FF', ip: '0.0.0.255' }); assert.equal(m.convertNumber('zz', 16), null); });
t('mac', () => {
  const a = m.analyzeMac('02:1A:2b:3c:4d:5e'); assert.equal(a.local, true); assert.equal(a.multicast, false); assert.equal(a.cisco, '021A.2B3C.4D5E');
  assert.equal(m.analyzeMac('00-11-22-33-44-5G'), null); assert.equal(m.analyzeMac('0011.2233.4455').colon, '00:11:22:33:44:55');
});
t('stats/jitter', () => {
  const s = m.stats([10, 20, null, 30]); assert.equal(s.lost, 1); assert.equal(Math.round(s.loss), 25); assert.equal(s.avg, 20); assert.equal(s.median, 20);
  assert.equal(m.jitter([10, 20, 10]).avg, 10); assert.equal(m.stats([null, null]).recv, 0);
});
t('misc calcs', () => {
  assert.equal(m.transferTime(1e6, 8e6), 1); assert.equal(m.mss(1500, false), 1460); assert.equal(m.mss(1500, true), 1440);
  assert.equal(m.signalClass(-50), 'excellent'); assert.equal(m.signalClass(-90), 'veryweak');
  assert.equal(m.wifiChannel(2437), 6); assert.equal(m.wifiChannel(2484), 14); assert.equal(m.wifiChannel(5180), 36); assert.equal(m.wifiChannel(5955), 1);
  assert.equal(m.wifiScore({}), null); assert.ok(m.wifiScore({ rssi: -50, latency: 10, loss: 0, link: 300 }) >= 99);
});
console.log(`\n${n} test groups passed`);
