import { h, sv, L, S, num, kv, chip, icon, spark, lineChart, f1, f2, bytesFmt, ts, sleep, nat, natSync, hasNative, reg, go, onLeave, addHistory, getHistory, toast, store, confirmBox } from './core.js';
import * as M from './netmath.js';

var CF = 'https://speed.cloudflare.com';

// ================= speed test engine =================
function fetchRtt(n) {
  var out = [], i = 0;
  function one() {
    if (i >= n) return Promise.resolve(out);
    var t0 = performance.now(); i++;
    return fetch(CF + '/__down?bytes=0&r=' + Math.random(), { cache: 'no-store' }).then(function (r) { return r.arrayBuffer(); })
      .then(function () { out.push(performance.now() - t0); }, function () { out.push(null); }).then(one);
  }
  return one();
}

// generic throughput meter: start(addBytes) returns {stop()}; duration & cap in bytes
function meter(kind, durSec, capBytes, onTick, ctl) {
  return new Promise(function (resolve, reject) {
    var bytes = 0, stop = false, t0 = performance.now(), lastT = t0, lastB = 0, series = [], ew = 0, streams = [];
    var failed = 0;
    function finish() {
      if (stop) return; stop = true; clearInterval(iv);
      streams.forEach(function (s) { try { s(); } catch (e) { /* ignore */ } });
      var el = (performance.now() - t0) / 1000, body = series.slice(Math.floor(series.length * 0.2));
      if (!bytes) { reject(new Error('no-data')); return; }
      var avg = body.length ? body.reduce(function (a, b) { return a + b; }, 0) / body.length : bytes * 8 / 1e6 / el;
      resolve({ mbps: avg, max: Math.max.apply(null, series.concat([0])), min: body.length ? Math.min.apply(null, body) : avg, bytes: bytes, series: series, secs: el });
    }
    var iv = setInterval(function () {
      var now = performance.now(), dt = (now - lastT) / 1000; if (dt <= 0) return;
      var inst = (bytes - lastB) * 8 / 1e6 / dt; lastT = now; lastB = bytes;
      ew = ew ? ew * 0.6 + inst * 0.4 : inst; series.push(inst);
      onTick(ew, (now - t0) / (durSec * 1000), bytes);
      if ((now - t0) / 1000 >= durSec || bytes >= capBytes || ctl.cancel) finish();
      if (failed > 6 && !bytes) finish();
    }, 250);
    function dl() {
      var cancelled = false; streams.push(function () { cancelled = true; });
      (function loop() {
        if (stop || cancelled) return;
        fetch(CF + '/__down?bytes=25000000&r=' + Math.random(), { cache: 'no-store' }).then(function (r) {
          if (!r.body || !r.body.getReader) return r.arrayBuffer().then(function (b) { bytes += b.byteLength; });
          var rd = r.body.getReader(); streams.push(function () { rd.cancel(); });
          return (function pump() { return rd.read().then(function (x) { if (x.done || stop) { try { rd.cancel(); } catch (e) { /* ignore */ } return; } bytes += x.value.length; return pump(); }); })();
        }).then(loop, function () { failed++; if (failed <= 6) setTimeout(loop, 300); });
      })();
    }
    var master = null; // upload uses fetch() POST (no CORS preflight, unlike XHR with upload listeners); chunk size adapts to link speed
    function ul() {
      var cancelled = false, size = 262144; streams.push(function () { cancelled = true; });
      (function loop() {
        if (stop || cancelled) return;
        var t = performance.now(), part = master.slice(0, size);
        fetch(CF + '/__up?r=' + Math.random(), { method: 'POST', body: part, cache: 'no-store' }).then(function (r) { return r.arrayBuffer(); }).then(function () {
          if (stop || cancelled) return; bytes += part.size; if (performance.now() - t < 400) size = Math.min(size * 2, 4194304); loop();
        }, function () { failed++; if (failed <= 6) setTimeout(loop, 300); });
      })();
    }
    if (kind === 'down') { for (var i = 0; i < 4; i++) dl(); }
    else { var chunk = new Uint8Array(65536); for (var k = 0; k < 65536; k++) chunk[k] = (k * 131 + 7) & 255; var parts = []; for (var j = 0; j < 64; j++) parts.push(chunk); master = new Blob(parts); for (var u = 0; u < 4; u++) ul(); }
  });
}

// ================= gauge =================
var MARKS = [0, 1, 5, 10, 20, 30, 50, 100, 250, 500, 1000];
function angleFor(v) {
  if (v <= 0) return 135; if (v >= 1000) return 405;
  for (var i = 1; i < MARKS.length; i++) if (v <= MARKS[i]) { var f = (i - 1 + (v - MARKS[i - 1]) / (MARKS[i] - MARKS[i - 1])) / (MARKS.length - 1); return 135 + 270 * f; }
  return 405;
}
function pol(r, a) { var x = 150 + r * Math.cos(a * Math.PI / 180), y = 150 + r * Math.sin(a * Math.PI / 180); return x.toFixed(1) + ' ' + y.toFixed(1); }
function arc(r, a0, a1) { return 'M' + pol(r, a0) + ' A' + r + ' ' + r + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + pol(r, a1); }
export function gauge(onTap) {
  var s = sv('svg', { viewBox: '0 0 300 252', class: 'gauge', style: 'direction:ltr' });
  s.appendChild(sv('defs', null, sv('linearGradient', { id: 'gg', x1: '0', y1: '1', x2: '1', y2: '0' }, sv('stop', { offset: '0', 'stop-color': '#1565D8' }), sv('stop', { offset: '1', 'stop-color': '#42A5F5' })),
    sv('radialGradient', { id: 'kn', cx: '.4', cy: '.35', r: '.8' }, sv('stop', { offset: '0', 'stop-color': '#42A5F5' }), sv('stop', { offset: '1', 'stop-color': '#1565D8' }))));
  s.appendChild(sv('path', { d: arc(112, 135, 405), fill: 'none', stroke: 'currentColor', 'stroke-opacity': '.08', 'stroke-width': '22', 'stroke-linecap': 'round' }));
  var val = sv('path', { d: arc(112, 135, 136), fill: 'none', stroke: 'url(#gg)', 'stroke-width': '22', 'stroke-linecap': 'round' }); s.appendChild(val);
  s.appendChild(sv('circle', { cx: 150, cy: 150, r: 50, fill: 'none', stroke: '#BBD6F7', 'stroke-width': '9', 'stroke-opacity': '.7' }));
  MARKS.forEach(function (m) { var a = angleFor(m), p = pol(80, a).split(' '); s.appendChild(sv('text', { x: p[0], y: +p[1] + 4, 'text-anchor': 'middle', 'font-size': '12', 'font-weight': '700', fill: 'currentColor' }, m)); });
  var needle = sv('g', null, sv('path', { d: 'M150 144 L214 150 L150 156 Z', fill: '#1E88E5' }));
  s.appendChild(needle);
  var knob = sv('circle', { cx: 150, cy: 150, r: 17, fill: 'url(#kn)', style: 'cursor:pointer' }); s.appendChild(knob);
  knob.addEventListener('click', function () { if (onTap) onTap(); });
  function set(v) { var a = angleFor(v); needle.setAttribute('transform', 'rotate(' + a + ' 150 150)'); val.setAttribute('d', arc(112, 135, Math.max(135.5, a))); }
  set(0);
  return { el: s, set: set };
}

// ================= connection helpers =================
export function connLabel(info) {
  if (!info || !info.connected) return L('قطع', 'Offline');
  var t = info.transports || [];
  if (t.indexOf('vpn') >= 0) return 'VPN' + (t.length > 1 ? ' + ' + t.filter(function (x) { return x !== 'vpn'; })[0] : '');
  if (t.indexOf('wifi') >= 0) return 'Wi-Fi';
  if (t.indexOf('cellular') >= 0) return L('داده همراه', 'Mobile data');
  if (t.indexOf('ethernet') >= 0) return 'Ethernet';
  return t[0] || L('نامشخص', 'Unknown');
}
export function ipv4Of(info) { var a = (info && info.addresses || []).filter(function (x) { return x.ip.indexOf(':') < 0; })[0]; return a || null; }
export function ipv6Of(info) { return (info && info.addresses || []).filter(function (x) { return x.ip.indexOf(':') >= 0; }); }
export function getMeta() {
  return fetch(CF + '/meta', { cache: 'no-store' }).then(function (r) { return r.json(); });
}
export function estimate() { var k = S.ecoMode ? 0.5 : 1; return Math.round((S.dlMB + S.ulMB) * k + 1); }

// ================= HOME =================
reg('home', {
  title: function () { return L('تست سرعت', 'Speed Test'); },
  render: function () {
    var ctl = { cancel: false, running: false }, past = getHistory('speed').slice(-12).map(function (e) { return e.data; }), hist = { down: past.map(function (d) { return d.down; }), up: past.map(function (d) { return d.up; }), ping: past.map(function (d) { return d.ping; }), jit: past.map(function (d) { return d.jitter; }) };
    var k = S.ecoMode ? 0.5 : 1, durD = (S.dlSec || 8) * k, durU = Math.max(4, (S.dlSec || 8) * 0.7 * k);
    var g = gauge(function () { start(); });
    var big = h('span', { class: 'big num' }, '0.0'), unit = h('span', { class: 'hint' }, ' Mbps'), phase = h('div', { class: 'hint', style: 'text-align:center;min-height:20px' }, L('برای شروع ضربه بزنید', 'Tap to start'));
    var bar = h('div', { class: 'prog', style: 'margin:8px 24px;visibility:hidden' }, h('div'));
    var btn = h('button', { class: 'btn', style: 'display:block;margin:8px auto 4px', onclick: function () { ctl.running ? (ctl.cancel = true) : start(); } }, L('شروع تست', 'Start test'));
    var est = h('div', { class: 'hint', style: 'text-align:center' }, L('مصرف تقریبی این تست تا ', 'This test uses up to about '), num('~' + estimate() + ' MB'), L(' اینترنت است (بدون نیاز به تأیید جداگانه).', ' of data.'));
    var cd = h('div', { class: 'mcard blue' }), cu = h('div', { class: 'mcard' }), cp = h('div', { class: 'mcard' }), cj = h('div', { class: 'mcard' });
    function card(el, label, ic, v, u, series, color) {
      while (el.firstChild) el.removeChild(el.firstChild);
      el.appendChild(h('div', { class: 'lb' }, h('i', null, icon(ic)), label));
      el.appendChild(h('div', { class: 'v' }, num(v), h('span', { class: 'u' }, ' ' + u)));
      el.appendChild(spark(series, color || '#42A5F5'));
    }
    var last = getHistory('speed').slice(-1)[0];
    function paint(d) { card(cd, L('دانلود', 'Download'), 'down', d.down == null ? '—' : f2(d.down), 'Mbps', hist.down, '#fff'); card(cu, L('آپلود', 'Upload'), 'up', d.up == null ? '—' : f2(d.up), 'Mbps', hist.up); card(cp, L('تأخیر (HTTP)', 'Latency (HTTP)'), 'ping', d.ping == null ? '—' : f1(d.ping), 'ms', hist.ping); card(cj, L('جیتر', 'Jitter'), 'chart', d.jit == null ? '—' : f1(d.jit), 'ms', hist.jit); }
    paint(last ? { down: last.data.down, up: last.data.up, ping: last.data.ping, jit: last.data.jitter } : {});
    if (window.__demoGauge != null) { g.set(window.__demoGauge); big.textContent = f1(window.__demoGauge); phase.textContent = L('تست کامل شد', 'Test complete'); } // screenshot-only hook
    var res = { down: null, up: null, ping: null, jit: null }, loss = h('span', null, '—'), server = h('span', null, '—');
    function setPhase(t, p) { phase.textContent = t; bar.style.visibility = p == null ? 'hidden' : 'visible'; if (p != null) bar.firstChild.style.width = Math.min(100, p * 100) + '%'; }
    function start() {
      if (ctl.running) return; ctl.running = true; ctl.cancel = false; btn.textContent = L('توقف', 'Stop'); btn.className = 'btn danger';
      hist.down = []; hist.up = []; hist.ping = []; hist.jit = []; res = { down: null, up: null, ping: null, jit: null };
      setPhase(L('بررسی تأخیر…', 'Measuring latency…'), 0.05); g.set(0); big.textContent = '0.0'; unit.textContent = ' ms';
      var lat, st;
      fetchRtt(11).then(function (r) {
        st = M.stats(r.slice(1)); lat = st; res.ping = st.avg; res.jit = st.jitter; hist.ping = r.slice(1).filter(Boolean);
        hist.jit = hist.ping.map(function (v, i, a) { return i ? Math.abs(v - a[i - 1]) : 0; });
        loss.textContent = f1(st.loss) + '%'; paint(res);
        if (st.recv === 0) throw new Error('offline');
        if (ctl.cancel) throw new Error('cancel');
        unit.textContent = ' Mbps'; setPhase(L('در حال دانلود…', 'Downloading…'), 0);
        return meter('down', durD, S.dlMB * k * 1e6, function (v, p) { g.set(v); big.textContent = f1(v); hist.down.push(v); setPhase(L('در حال دانلود…', 'Downloading…'), p); card(cd, L('دانلود', 'Download'), 'down', f2(v), 'Mbps', hist.down, '#fff'); }, ctl);
      }).then(function (d) {
        res.down = d.mbps; paint(res); if (ctl.cancel) throw new Error('cancel'); g.set(0); setPhase(L('در حال آپلود…', 'Uploading…'), 0);
        return meter('up', durU, S.ulMB * k * 1e6, function (v, p) { g.set(v); big.textContent = f1(v); hist.up.push(v); setPhase(L('در حال آپلود…', 'Uploading…'), p); card(cu, L('آپلود', 'Upload'), 'up', f2(v), 'Mbps', hist.up); }, ctl);
      }).then(function (u) {
        res.up = u.mbps; paint(res); g.set(res.down); big.textContent = f1(res.down); unit.textContent = ' Mbps ↓';
        var info = natSync('info'), meta = null;
        return getMeta().then(function (m) { meta = m; }, function () { }).then(function () {
          server.textContent = meta ? (meta.colo || '') + (meta.country ? ' · ' + meta.country : '') : 'Cloudflare';
          addHistory('speed', { down: res.down, up: res.up, ping: res.ping, jitter: res.jit, loss: st.loss, server: 'Cloudflare ' + (meta ? meta.colo : ''), conn: connLabel(info), ip: S.saveIp && meta ? meta.clientIp : null });
          setPhase(L('تست کامل شد', 'Test complete'), null);
        });
      }).catch(function (e) {
        var m = e && e.message;
        setPhase(m === 'cancel' ? L('تست متوقف شد', 'Test stopped') : L('تست ناموفق بود: اتصال اینترنت یا سرور تست در دسترس نیست. نتیجهٔ ناقص ذخیره نشد.', 'Test failed: no internet or the test server is unreachable. Partial results were not saved.'), null);
      }).then(function () { ctl.running = false; btn.textContent = L('شروع تست', 'Start test'); btn.className = 'btn'; });
    }
    onLeave(function () { ctl.cancel = true; });

    // connection summary
    var sum = h('div', { class: 'card' }), pubBtn;
    function fillSum() {
      while (sum.firstChild) sum.removeChild(sum.firstChild);
      var info = natSync('info'), w = natSync('wifi'), v4 = ipv4Of(info);
      sum.appendChild(h('h3', null, L('وضعیت اتصال', 'Connection')));
      if (info.error) { sum.appendChild(h('div', { class: 'note' }, L('اطلاعات سیستمی فقط در نسخهٔ اندروید در دسترس است.', 'System info is only available inside the Android app.'))); return; }
      sum.appendChild(kv(L('نوع اتصال', 'Type'), connLabel(info), info.connected ? chip(info.validated ? L('اینترنت فعال', 'Internet OK') : L('بدون تأیید اینترنت', 'Not validated'), info.validated ? 'ok' : 'warn') : chip(L('قطع', 'Offline'), 'bad')));
      if (w && w.connected) sum.appendChild(kv('Wi-Fi', w.ssid || L('محدود (نیاز به مجوز موقعیت)', 'Restricted (needs location permission)'), chip(w.rssi + ' dBm', 'ok')));
      sum.appendChild(kv(L('IP داخلی', 'Local IP'), v4 ? num(v4.ip) : '—'));
      sum.appendChild(kv('Gateway', num((info.gateways || [])[0] || '—')));
      sum.appendChild(kv('DNS', num((info.dns || []).slice(0, 2).join(', ') || '—')));
      var pubRow = h('div', { class: 'kv' }, h('span', { class: 'k' }, L('IP عمومی / ISP', 'Public IP / ISP')), h('span', { class: 'vv', id: 'pubv' }, pubBtn = h('button', { class: 'btn sec sm', onclick: loadPub }, L('بررسی آنلاین', 'Check online'))));
      sum.appendChild(pubRow);
    }
    function loadPub() { pubBtn.disabled = true; getMeta().then(function (m) { var e = document.getElementById('pubv'); if (e) { e.textContent = ''; e.appendChild(num(m.clientIp)); e.appendChild(h('div', { class: 'hint' }, 'AS' + m.asn + ' ' + (m.asOrganization || ''))); } }, function () { toast(L('دریافت IP عمومی ممکن نشد', 'Could not fetch public IP')); pubBtn.disabled = false; }); }
    fillSum();
    var qa = h('div', { class: 'row wrap' }, [['ping', 'ping', L('پینگ', 'Ping')], ['diag', 'diag', L('عیب‌یابی', 'Diagnosis')], ['dns', 'dns', 'DNS'], ['trace', 'route', 'Traceroute'], ['ip', 'calc', L('ماشین‌حساب IP', 'IP Calc')], ['lan', 'lan', L('شبکه محلی', 'LAN')]].map(function (x) {
      return h('button', { class: 'btn sec sm', style: 'margin:3px', onclick: function () { go(x[0]); } }, x[2]);
    }));
    return h('div', null, g.el, h('div', { style: 'text-align:center;margin-top:-6px;direction:ltr' }, big, unit), phase, bar, btn, est,
      h('div', { class: 'grid2', style: 'margin-top:12px' }, cd, cu, cp, cj),
      h('div', { class: 'card', style: 'margin-top:12px' }, h('div', { class: 'row sp' }, h('span', null, L('افت بسته (HTTP)', 'Loss (HTTP)')), loss), h('div', { class: 'row sp', style: 'margin-top:4px' }, h('span', null, L('سرور تست', 'Test server')), server),
        h('div', { class: 'hint', style: 'margin-top:6px' }, L('تأخیر و جیتر این صفحه با درخواست HTTPS سنجیده می‌شود؛ برای پینگ ICMP واقعی از ابزار «پینگ» استفاده کنید.', 'Latency/jitter here is measured over HTTPS. Use the Ping tool for real ICMP.'))),
      sum, qa, h('div', { class: 'hint', style: 'text-align:center;margin-top:8px' }, L('نتایج در «گزارش‌ها» ذخیره می‌شوند.', 'Results are stored under Reports.')));
  }
});

// ================= TOOLS GRID =================
reg('tools', {
  title: function () { return L('ابزارها', 'Tools'); },
  render: function () {
    var items = [['netinfo', 'info', L('اطلاعات شبکه', 'Network Info')], ['ping', 'ping', L('پینگ', 'Ping')], ['trace', 'route', 'Traceroute'], ['dns', 'dns', 'DNS'], ['ip', 'calc', L('IP و ساب‌نت', 'IP & Subnet')],
      ['lan', 'lan', L('کشف شبکه محلی', 'LAN Discovery')], ['port', 'port', L('بررسی پورت', 'Port Check')], ['diag', 'diag', L('عیب‌یابی هوشمند', 'Smart Diagnosis')], ['tls', 'tls', 'TLS / HTTPS'],
      ['privacy', 'priv', L('حریم خصوصی شبکه', 'Network Privacy')], ['topo', 'topo', L('طراح توپولوژی', 'Topology')], ['learn', 'learn', L('آموزش شبکه', 'Learning')], ['reports', 'report', L('گزارش‌ها', 'Reports')],
      ['checklist', 'check', L('چک‌لیست روتر', 'Router Checklist')], ['profiles', 'user', L('پروفایل‌ها', 'Profiles')], ['monitor', 'chart', L('پایش شبکه', 'Monitor')], ['settings', 'gear', L('تنظیمات', 'Settings')], ['about', 'globe', L('درباره', 'About')]];
    return h('div', { class: 'tools' }, items.map(function (x) { return h('button', { class: 'tool', onclick: function () { go(x[0]); } }, h('i', null, icon(x[1])), x[2]); }));
  }
});

// ================= NETWORK INFO CENTER =================
function fld(label, val, state) {
  var st = state || (val == null || val === '' ? 'unknown' : 'ok');
  var map = { ok: [L('در دسترس', 'Available'), 'ok'], restricted: [L('محدود', 'Restricted'), 'warn'], unsupported: [L('پشتیبانی نمی‌شود', 'Not supported'), 'na'], unknown: [L('نامشخص', 'Unknown'), 'na'] };
  return kv(label, st === 'ok' ? (typeof val === 'string' || typeof val === 'number' ? num(val) : val) : '', st === 'ok' ? null : chip(map[st][0], map[st][1]));
}
reg('netinfo', {
  title: function () { return L('مرکز اطلاعات شبکه', 'Network Information Center'); },
  render: function () {
    var info = natSync('info'), w = natSync('wifi'), root = h('div');
    if (info.error) return h('div', { class: 'card' }, h('div', { class: 'note' }, L('این صفحه از APIهای اندروید استفاده می‌کند و فقط داخل برنامهٔ نصب‌شده کار می‌کند.', 'This page uses Android APIs and works only inside the installed app.')));
    var v4 = ipv4Of(info), v6 = ipv6Of(info), pf = v4 ? v4.prefix : null;
    var c1 = h('div', { class: 'card' }, h('h3', null, L('اتصال', 'Connection')),
      fld(L('نوع', 'Type'), connLabel(info)), fld(L('وضعیت', 'State'), info.connected ? L('متصل', 'Connected') : L('قطع', 'Disconnected')),
      fld(L('دسترسی اینترنت (تأییدشده)', 'Internet (validated)'), info.validated ? L('بله', 'Yes') : L('خیر / تأیید نشده', 'No / not validated')),
      fld(L('پورتال ورود (Captive)', 'Captive portal'), info.captive ? L('بله', 'Yes') : L('خیر', 'No')),
      fld('Metered', info.metered ? L('بله', 'Yes') : L('خیر', 'No')), fld('Roaming', info.roaming == null ? null : (info.roaming ? L('بله', 'Yes') : L('خیر', 'No'))),
      fld('VPN', (info.transports || []).indexOf('vpn') >= 0 ? L('فعال', 'Active') : L('غیرفعال', 'Inactive')),
      fld(L('پهنای باند تخمینی سیستم', 'System est. bandwidth'), info.downKbps ? Math.round(info.downKbps / 1000) + '↓ / ' + Math.round(info.upKbps / 1000) + '↑ Mbps' : null));
    var c2 = h('div', { class: 'card' }, h('h3', null, 'IP'),
      fld('IPv4', v4 && v4.ip), fld('Prefix', pf == null ? null : '/' + pf),
      fld('Subnet mask', pf == null ? null : M.fmtIPv4(M.maskFromPrefix(pf))),
      fld('Broadcast', v4 ? M.fmtIPv4(M.calcIPv4(M.parseIPv4(v4.ip), pf).broadcast) : null),
      fld('Private/Public', v4 ? M.ipKind(M.parseIPv4(v4.ip)) : null),
      fld('IPv6', v6.length ? v6.map(function (a) { return a.ip + '/' + a.prefix; }).join('\n') : null, v6.length ? 'ok' : 'unknown'),
      fld('Gateway', (info.gateways || []).join(', ')), fld('DNS', (info.dns || []).join('\n')));
    var c3 = h('div', { class: 'card' }, h('h3', null, L('اطلاعات فنی', 'Technical')),
      fld('Interface', info.iface), fld('MTU', info.mtu, info.mtu ? 'ok' : 'unsupported'),
      fld('Private DNS', info.privateDns == null ? null : (info.privateDns ? 'ON ' + (info.privateDnsName || '') : 'OFF'), info.privateDns == null ? 'unsupported' : 'ok'),
      fld('DNS domains', info.domains), fld('Proxy', info.proxy || L('ندارد', 'None')),
      fld('MAC', null, 'restricted'), h('div', { class: 'hint' }, L('اندروید ۶ به بالا MAC واقعی را برای برنامه‌ها پنهان می‌کند؛ مقدار ساختگی نمایش داده نمی‌شود.', 'Android 6+ hides the real MAC from apps; no fake value is shown.')));
    var c4 = null;
    if (w && !w.error && w.dhcp) c4 = h('div', { class: 'card' }, h('h3', null, 'Wi-Fi / DHCP'),
      fld('SSID', w.ssid, w.connected && !w.ssid ? 'restricted' : (w.ssid ? 'ok' : 'unknown')), fld('BSSID', w.bssid, w.connected && !w.bssid ? 'restricted' : 'ok'),
      fld('RSSI', w.rssi != null ? w.rssi + ' dBm' : null), fld('Link speed', w.linkSpeed > 0 ? w.linkSpeed + ' Mbps' : null), fld(L('فرکانس', 'Frequency'), w.frequency ? w.frequency + ' MHz (ch ' + M.wifiChannel(w.frequency) + ')' : null),
      fld('DHCP server', w.dhcp.server), fld('Netmask', w.dhcp.netmask), fld('Lease', w.dhcp.lease ? w.dhcp.lease + ' s' : null));
    var isp = h('div', { class: 'card' }, h('h3', null, L('ISP و IP عمومی (آنلاین، اختیاری)', 'ISP & public IP (online, optional)')), h('div', { id: 'ispbox' }, h('button', { class: 'btn sec', onclick: function () {
      getMeta().then(function (m) { var b = document.getElementById('ispbox'); b.textContent = ''; [['IP', m.clientIp], ['ASN', 'AS' + m.asn], ['Organization', m.asOrganization], [L('کشور (تقریبی)', 'Country (approx.)'), m.country], [L('منطقه (تقریبی)', 'Region (approx.)'), m.region || m.city], [L('زمان بررسی', 'Checked at'), ts()]].forEach(function (r) { if (r[1]) b.appendChild(kv(r[0], num(r[1]))); });
        b.appendChild(h('div', { class: 'hint' }, L('موقعیت از روی IP فقط تقریبی است و مکان دقیق شما نیست. منبع: Cloudflare', 'IP-based location is approximate, not your exact position. Source: Cloudflare')));
        nat('rdns', { ip: m.clientIp }).then(function (r) { if (r.name) b.appendChild(kv('Reverse DNS', num(r.name))); }); }, function () { toast(L('خطا در دریافت اطلاعات', 'Request failed')); });
    } }, L('دریافت اطلاعات', 'Fetch info'))));
    return h('div', null, c1, c2, c3, c4, isp, h('button', { class: 'btn sec', style: 'width:100%', onclick: function () { go('profiles', { save: true }); } }, L('ذخیره به‌عنوان پروفایل شبکه', 'Save as network profile')));
  }
});

// ================= MONITOR =================
reg('monitor', {
  title: function () { return L('پایش لحظه‌ای شبکه', 'Real-time Monitor'); },
  render: function () {
    var rxs = [], txs = [], prev = null, base = null, rate = h('div', { class: 'big num' }, '0'), tot = h('div'), chartBox = h('div'), conn = h('div', { class: 'card' });
    function tick() {
      var t = natSync('traffic'); if (t.error) { chartBox.textContent = L('فقط در برنامهٔ اندروید', 'Android app only'); return; }
      if (!base) base = t; if (prev) { var dt = (t.t - prev.t) / 1000; if (dt > 0) { rxs.push(Math.max(0, (t.rx - prev.rx) * 8 / 1e6 / dt)); txs.push(Math.max(0, (t.tx - prev.tx) * 8 / 1e6 / dt)); if (rxs.length > 60) { rxs.shift(); txs.shift(); } } }
      prev = t; var r = rxs.slice(-1)[0] || 0, u = txs.slice(-1)[0] || 0;
      rate.textContent = '↓ ' + f2(r) + '   ↑ ' + f2(u) + ' Mbps';
      while (chartBox.firstChild) chartBox.removeChild(chartBox.firstChild); chartBox.appendChild(lineChart([{ vals: rxs, color: '#1565D8' }, { vals: txs, color: '#7357D8' }], { min: 0 }));
      while (tot.firstChild) tot.removeChild(tot.firstChild);
      tot.appendChild(kv(L('دریافت (از ابتدای باز شدن صفحه)', 'Received (since opened)'), bytesFmt(t.rx - base.rx))); tot.appendChild(kv(L('ارسال', 'Sent'), bytesFmt(t.tx - base.tx)));
      tot.appendChild(kv(L('داده همراه از آخرین راه‌اندازی دستگاه', 'Mobile data since boot'), t.mrx < 0 ? L('پشتیبانی نمی‌شود', 'Not supported') : bytesFmt(t.mrx + t.mtx)));
    }
    tick(); var iv = setInterval(tick, 1000); onLeave(function () { clearInterval(iv); });
    var hs = getHistory('conn').slice(-12).reverse();
    conn.appendChild(h('h3', null, L('تاریخچهٔ اتصال', 'Connection history')));
    if (!hs.length) conn.appendChild(h('div', { class: 'hint' }, L('تغییرات اتصال هنگام باز بودن برنامه اینجا ثبت می‌شود.', 'Connection changes are logged here while the app is open.')));
    hs.forEach(function (e) { conn.appendChild(kv(ts(e.t), e.data.label)); });
    return h('div', null, h('div', { class: 'card' }, h('div', { style: 'text-align:center' }, rate), chartBox, h('div', { class: 'hint' }, L('آبی: دریافت · بنفش: ارسال (کل دستگاه، Mbps)', 'Blue: download · purple: upload (whole device, Mbps)'))), h('div', { class: 'card' }, tot,
      h('div', { class: 'hint' }, L('مصرف هر برنامه، گزارش روزانه/ماهانه و پایش پس‌زمینه در این نسخه وجود ندارد (نیاز به مجوز Usage Access و سرویس پس‌زمینه).', 'Per-app usage, daily/monthly reports and background monitoring are not in this version (they need Usage Access and a background service).'))), conn);
  }
});

// connection change logger (only while app is open)
export function startWatcher() {
  var last = null;
  setInterval(function () {
    if (!S.history || !hasNative()) return;
    var i = natSync('info'); if (i.error) return;
    var sig = (i.connected ? connLabel(i) : 'offline') + '|' + (i.validated ? 1 : 0) + '|' + (ipv4Of(i) ? ipv4Of(i).ip : '');
    if (last !== null && sig !== last) addHistory('conn', { label: i.connected ? connLabel(i) + (i.validated ? '' : ' (' + L('بدون اینترنت', 'no internet') + ')') : L('قطع اتصال', 'Disconnected') });
    last = sig;
  }, 5000);
}
