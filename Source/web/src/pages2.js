import { h, sv, clear, L, S, num, kv, chip, icon, lineChart, barChart, f1, f2, ts, sleep, nat, natSync, hasNative, askLocation, reg, go, onLeave, addHistory, getHistory, toast, store, confirmBox, shareText } from './core.js';
import * as M from './netmath.js';
import { ipv4Of, getMeta } from './pages1.js';

var COLORS = ['#1565D8', '#DC3545', '#16A36A', '#F59E0B', '#7357D8', '#00ACC1', '#E91E63', '#8D6E63', '#43A047', '#FF7043'];
function tabsBar(names, cur, on) {
  return h('div', { class: 'tabs' }, names.map(function (n) { return h('button', { class: n[0] === cur ? 'on' : '', onclick: function () { on(n[0]); } }, n[1]); }));
}
function noNative() { return h('div', { class: 'note' }, L('این ابزار از APIهای شبکهٔ اندروید استفاده می‌کند و فقط داخل برنامهٔ نصب‌شده کار می‌کند.', 'This tool uses Android network APIs and only works inside the installed app.')); }
function gateway() { var i = natSync('info'); return (i && i.gateways && i.gateways[0]) || ''; }
function authBox(key) {
  var cb = h('input', { type: 'checkbox', id: key }), box = h('label', { class: 'row', style: 'margin:6px 0;font-size:13px' }, cb, h('span', { class: 'ms8' }, L('تأیید می‌کنم مقصد متعلق به خودم است یا اجازهٔ بررسی آن را دارم.', 'I confirm I own this target or have permission to test it.')));
  box.ok = function () { return cb.checked; }; return box;
}

// ================= WI-FI =================
function secType(c) { c = c || ''; if (/SAE|WPA3/.test(c)) return 'WPA3'; if (/WPA2|RSN/.test(c)) return 'WPA2'; if (/WPA/.test(c)) return 'WPA'; if (/WEP/.test(c)) return 'WEP'; return 'OPEN'; }
function widthMHz(w) { return [20, 40, 80, 160, 80][w] || 20; }
function channelGraph(aps, band) {
  var W = 330, H = 190, pl = 30, pb = 22, pt = 8, pr = 6, lo = band === '2.4' ? 2400 : Infinity, hi = band === '2.4' ? 2495 : -Infinity;
  if (band !== '2.4') { aps.forEach(function (a) { lo = Math.min(lo, a.center - a.bw / 2 - 10); hi = Math.max(hi, a.center + a.bw / 2 + 10); }); if (!isFinite(lo)) { lo = band === '5' ? 5150 : 5925; hi = band === '5' ? 5850 : 6500; } }
  var X = function (f) { return pl + (f - lo) / (hi - lo) * (W - pl - pr); }, Y = function (d) { return pt + (-20 - d) / 80 * (H - pt - pb); };
  var s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;direction:ltr' });
  for (var d = -100; d <= -20; d += 20) { s.appendChild(sv('line', { x1: pl, x2: W - pr, y1: Y(d), y2: Y(d), stroke: 'currentColor', 'stroke-opacity': '.12' })); s.appendChild(sv('text', { x: pl - 3, y: Y(d) + 3, 'text-anchor': 'end', 'font-size': '9', fill: 'currentColor', 'fill-opacity': '.6' }, d)); }
  var step = band === '2.4' ? 1 : 4, chs = band === '2.4' ? [1, 14] : null;
  if (band === '2.4') { for (var c = 1; c <= 13; c++) { var fx = X(2407 + c * 5); s.appendChild(sv('text', { x: fx, y: H - 8, 'text-anchor': 'middle', 'font-size': '9', fill: 'currentColor', 'fill-opacity': '.7' }, c)); } }
  else { var seen = {}; aps.forEach(function (a) { var ch = M.wifiChannel(a.freq); if (ch && !seen[ch]) { seen[ch] = 1; s.appendChild(sv('text', { x: X(a.freq), y: H - 8, 'text-anchor': 'middle', 'font-size': '9', fill: 'currentColor', 'fill-opacity': '.7' }, ch)); } }); }
  aps.slice().sort(function (a, b) { return a.level - b.level; }).forEach(function (a, i) {
    var col = COLORS[a.idx % COLORS.length], pts = [], half = a.bw / 2;
    for (var k = 0; k <= 24; k++) { var f = a.center - half + a.bw * k / 24, t = (f - a.center) / half, lv = -100 + (a.level + 100) * (1 - t * t); pts.push(X(f).toFixed(1) + ',' + Y(Math.max(-100, lv)).toFixed(1)); }
    s.appendChild(sv('polygon', { points: pts.join(' '), fill: col, 'fill-opacity': '.18', stroke: col, 'stroke-width': '1.6' }));
    s.appendChild(sv('text', { x: X(a.center), y: Y(a.level) - 3, 'text-anchor': 'middle', 'font-size': '8.5', fill: col, 'font-weight': '700' }, (a.ssid || '(hidden)').slice(0, 12)));
  });
  return s;
}
reg('wifi', {
  title: function () { return L('آنالیزور Wi-Fi', 'Wi-Fi Analyzer'); },
  render: function () {
    if (!hasNative()) return h('div', null, noNative());
    var root = h('div'), sig = [], band = '2.4', scanData = null, lastLat = null, lastLoss = null;
    var cur = h('div', { class: 'card' }), live = h('div', { class: 'card' }), qual = h('div', { class: 'card' }), scanC = h('div', { class: 'card' }), perm = h('div');
    function drawCur() {
      var w = natSync('wifi'); clear(cur); cur.appendChild(h('h3', null, L('اتصال فعلی', 'Current connection')));
      if (!w.enabled) { cur.appendChild(h('div', { class: 'note' }, L('Wi-Fi خاموش است.', 'Wi-Fi is off.'))); return w; }
      if (!w.connected) { cur.appendChild(h('div', { class: 'note' }, L('به هیچ شبکهٔ Wi-Fi متصل نیستید.', 'Not connected to a Wi-Fi network.'))); return w; }
      var cls = M.signalClass(w.rssi), names = { excellent: L('عالی', 'Excellent'), good: L('خوب', 'Good'), fair: L('متوسط', 'Fair'), weak: L('ضعیف', 'Weak'), veryweak: L('خیلی ضعیف', 'Very weak') };
      cur.appendChild(kv('SSID', w.ssid || L('محدود (نیاز به مجوز موقعیت)', 'Restricted (location permission)'))); cur.appendChild(kv('BSSID', w.bssid ? num(w.bssid) : L('محدود', 'Restricted')));
      cur.appendChild(kv('RSSI', num(w.rssi + ' dBm'), chip(names[cls], cls === 'excellent' || cls === 'good' ? 'ok' : cls === 'fair' ? 'warn' : 'bad')));
      cur.appendChild(kv(L('فرکانس / باند / کانال', 'Frequency / band / channel'), num(w.frequency + ' MHz · ' + M.wifiBand(w.frequency) + ' GHz · ch ' + M.wifiChannel(w.frequency))));
      cur.appendChild(kv('Link speed', num(w.linkSpeed + ' Mbps'))); if (w.txSpeed) cur.appendChild(kv('Tx / Rx', num(w.txSpeed + ' / ' + (w.rxSpeed || '?') + ' Mbps')));
      return w;
    }
    function drawLive() {
      var w = natSync('wifi'); if (w.connected) { sig.push(w.rssi); if (sig.length > 60) sig.shift(); }
      clear(live); live.appendChild(h('h3', null, L('نمودار زندهٔ قدرت سیگنال', 'Live signal strength'))); live.appendChild(lineChart([{ vals: sig, color: '#1565D8' }], { min: -100, max: -30 }));
    }
    function drawQual(msg) {
      var w = natSync('wifi'), sc = M.wifiScore({ rssi: w.connected ? w.rssi : null, latency: lastLat, loss: lastLoss, link: w.connected ? w.linkSpeed : null });
      clear(qual); qual.appendChild(h('h3', null, L('شاخص کیفیت Wi-Fi', 'Wi-Fi quality meter')));
      qual.appendChild(h('div', { class: 'row sp' }, h('div', { class: 'big num' }, sc == null ? '—' : sc + '/100'), h('button', { class: 'btn sm', onclick: measure }, L('اندازه‌گیری با پینگ به Gateway', 'Measure (ping gateway)'))));
      qual.appendChild(h('div', { class: 'hint' }, msg || L('وزن‌ها: سیگنال ۴۰٪، تأخیر ۲۵٪، افت بسته ۲۰٪، سرعت لینک ۱۵٪؛ بخش‌هایی که اندازه‌گیری نشده‌اند کنار گذاشته می‌شوند. این عدد سرعت اینترنت نیست.', 'Weights: signal 40%, latency 25%, loss 20%, link speed 15%; unmeasured parts are left out. This is not internet speed.')));
    }
    function measure() {
      var gw = gateway(); if (!gw) { toast(L('Gateway پیدا نشد', 'No gateway found')); return; }
      drawQual(L('در حال اندازه‌گیری…', 'Measuring…')); var s = [], i = 0;
      (function nx() { if (i++ >= 8) { var st = M.stats(s); lastLat = st.avg == null ? null : st.avg; lastLoss = st.loss; drawQual(); return; } nat('ping', { host: gw, timeout: 1 }).then(function (r) { s.push(r.ok ? r.ms : null); return sleep(150); }).then(nx); })();
    }
    function drawScan() {
      clear(scanC); scanC.appendChild(h('h3', null, L('اسکن شبکه‌های اطراف', 'Nearby networks')));
      var b = h('button', { class: 'btn', onclick: doScan }, L('اسکن', 'Scan')); scanC.appendChild(b);
      if (!scanData) { scanC.appendChild(h('div', { class: 'hint', style: 'margin-top:6px' }, L('اندروید تعداد اسکن‌ها را محدود می‌کند؛ اگر نتیجهٔ تازه نیامد، چند دقیقه بعد دوباره تلاش کنید.', 'Android throttles scans; if no fresh result arrives, try again in a few minutes.'))); return; }
      if (scanData.error) { scanC.appendChild(h('div', { class: 'note bad' }, scanData.error === 'perm' ? L('مجوز موقعیت داده نشده است.', 'Location permission is not granted.') : scanData.error === 'wifi-off' ? L('Wi-Fi خاموش است.', 'Wi-Fi is off.') : L('اسکن ناموفق: ', 'Scan failed: ') + scanData.error)); return; }
      var list = scanData.results.map(function (r, i) { var bw = widthMHz(r.width); return { ssid: r.ssid, bssid: r.bssid, level: r.level, freq: r.freq, center: r.width > 0 && r.c0 ? r.c0 : r.freq, bw: M.wifiBand(r.freq) === '2.4' ? 22 : bw, caps: r.caps, idx: i }; });
      if (!scanData.locationOn && !list.length) scanC.appendChild(h('div', { class: 'note' }, L('سرویس موقعیت‌یابی دستگاه خاموش است؛ در اندروید ۱۲ و قدیمی‌تر برای دیدن نتیجهٔ اسکن باید روشن باشد.', 'Device location is off; Android 12 and older need it on to return scan results.')));
      if (!scanData.fresh) scanC.appendChild(h('div', { class: 'note' }, L('نتیجهٔ تازه‌ای دریافت نشد؛ لیست زیر آخرین اسکن سیستم است.', 'No fresh result arrived; the list below is the system’s last scan.')));
      var bands = ['2.4', '5', '6'].filter(function (x) { return list.some(function (a) { return M.wifiBand(a.freq) === x; }); }); if (bands.indexOf(band) < 0 && bands.length) band = bands[0];
      scanC.appendChild(h('div', { class: 'tabs', style: 'margin-top:8px' }, ['2.4', '5', '6'].map(function (x) { return h('button', { class: x === band ? 'on' : '', onclick: function () { band = x; drawScan(); } }, num(x + ' GHz (' + list.filter(function (a) { return M.wifiBand(a.freq) === x; }).length + ')')); })));
      var inb = list.filter(function (a) { return M.wifiBand(a.freq) === band; });
      if (!inb.length) { scanC.appendChild(h('div', { class: 'hint' }, L('در این باند شبکه‌ای دیده نشد (یا دستگاه از آن پشتیبانی نمی‌کند).', 'No networks seen in this band (or the device does not support it).'))); return; }
      scanC.appendChild(channelGraph(inb, band));
      // recommendation
      var cands = band === '2.4' ? [1, 6, 11].map(function (c) { return [c, 2407 + c * 5]; }) : inb.length ? Array.from(new Set(inb.map(function (a) { return M.wifiChannel(a.freq); }))).map(function (c) { return [c, band === '5' ? 5000 + c * 5 : 5950 + c * 5]; }) : [];
      var aps = inb.map(function (a) { return { center: a.center, width: a.bw, level: a.level }; });
      var sc = cands.map(function (c) { return { ch: c[0], v: M.congestion(aps, c[1], 20) }; }).sort(function (a, b) { return a.v - b.v; });
      if (sc.length && band === '2.4') scanC.appendChild(h('div', { class: 'note ok' }, L('کم‌ترین تراکم مشاهده‌شده: کانال ', 'Least congested observed: channel '), num(sc[0].ch), L('. این پیشنهاد فقط بر اساس همین اسکن است و بهبود سرعت را تضمین نمی‌کند.', '. Based only on this scan; it does not guarantee faster speeds.')));
      scanC.appendChild(h('div', { class: 'hint', style: 'margin:6px 0' }, L('تعداد شبکه در هر کانال:', 'APs per channel: ') + Object.entries(inb.reduce(function (m, a) { var c = M.wifiChannel(a.freq); m[c] = (m[c] || 0) + 1; return m; }, {})).map(function (e) { return e[0] + '×' + e[1]; }).join('  ')));
      var tb = h('table', { class: 't' }, h('tr', null, h('th', null, 'SSID'), h('th', null, 'dBm'), h('th', null, 'Ch'), h('th', null, L('امنیت', 'Security'))));
      inb.slice().sort(function (a, b) { return b.level - a.level; }).forEach(function (a) { var sx = secType(a.caps); tb.appendChild(h('tr', null, h('td', null, h('span', { style: 'color:' + COLORS[a.idx % COLORS.length] }, '● '), a.ssid || '(hidden)'), h('td', null, num(a.level)), h('td', null, num(M.wifiChannel(a.freq) + (a.bw > 20 && a.bw !== 22 ? ' / ' + a.bw : ''))), h('td', null, chip(sx, sx === 'OPEN' || sx === 'WEP' ? 'bad' : sx === 'WPA3' ? 'ok' : ''), /WPS/.test(a.caps) ? chip('WPS', 'warn') : null))); });
      scanC.appendChild(h('div', { class: 'scroll-x' }, tb));
      scanC.appendChild(h('div', { class: 'hint', style: 'margin-top:6px' }, L('نوع امنیت از روی اطلاعات تبلیغ‌شدهٔ Access Point خوانده می‌شود و ارزیابی کامل امنیت نیست. رمز هیچ شبکه‌ای خوانده یا حدس زده نمی‌شود.', 'Security type is read from the AP’s advertised capabilities and is not a full assessment. No password is read or guessed.')));
      addHistory('wifiscan', { n: list.length });
    }
    function doScan() { scanC.querySelector('button').disabled = true; nat('scan', {}, 20000).then(function (r) { scanData = r; drawScan(); }); }
    function drawPerm() {
      clear(perm); var p = natSync('hasPerm'); if (p.location) return;
      perm.appendChild(h('div', { class: 'card' }, h('h3', null, L('مجوز موقعیت مکانی', 'Location permission')), h('p', { class: 'hint' }, L('اندروید برای نمایش نام شبکه (SSID) و اسکن Wi-Fi مجوز «موقعیت مکانی» می‌خواهد. برنامه از GPS یا مکان شما استفاده نمی‌کند و چیزی ارسال نمی‌شود. بدون مجوز، سایر بخش‌ها کار می‌کنند.', 'Android requires the Location permission to show the network name (SSID) and scan Wi-Fi. The app does not use your location and nothing is sent. Everything else works without it.')),
        h('button', { class: 'btn', onclick: function () { askLocation().then(function () { drawPerm(); drawCur(); }); } }, L('اجازه دادن', 'Allow'))));
    }
    drawPerm(); drawCur(); drawLive(); drawQual(); drawScan();
    var iv = setInterval(function () { drawLive(); }, 1000), iv2 = setInterval(drawCur, 5000); onLeave(function () { clearInterval(iv); clearInterval(iv2); });
    if (natSync('hasPerm').location) doScan();
    return h('div', null, perm, cur, scanC, live, qual);
  }
});

// ================= PING =================
var pingTok = 0;
reg('ping', {
  title: function () { return L('پینگ پیشرفته', 'Advanced Ping'); },
  render: function () {
    if (!hasNative()) return noNative();
    var tab = 'single', root = h('div'), running = false, tok = ++pingTok;
    var gw = gateway(), dns1 = (natSync('info').dns || [])[0] || '';
    var host = h('input', { type: 'text', value: '1.1.1.1', autocapitalize: 'off', autocorrect: 'off' }), cnt = h('input', { type: 'number', value: '10' }), tmo = h('input', { type: 'number', value: '2' }), itv = h('input', { type: 'number', value: '1' });
    var cont = h('input', { type: 'checkbox' }), out = h('div'), chart = h('div'), stat = h('div', { class: 'card' }), btn;
    var samples = [], log = [];
    function drawStats(method) {
      clear(stat); if (!samples.length) return; var s = M.stats(samples); stat.appendChild(h('h3', null, L('آمار', 'Statistics') + (method ? ' (' + (method === 'icmp' ? 'ICMP' : 'TCP connect') + ')' : '')));
      stat.appendChild(kv(L('ارسال / دریافت / گم‌شده', 'Sent / received / lost'), num(s.sent + ' / ' + s.recv + ' / ' + s.lost), chip(f1(s.loss) + '%', s.loss === 0 ? 'ok' : s.loss < 5 ? 'warn' : 'bad')));
      if (s.recv) { stat.appendChild(kv('Min / Avg / Max', num(f1(s.min) + ' / ' + f1(s.avg) + ' / ' + f1(s.max) + ' ms'))); stat.appendChild(kv('Median · Jitter', num(f1(s.median) + ' ms · ' + f1(s.jitter) + ' ms'))); }
      clear(chart); chart.appendChild(lineChart([{ vals: samples, color: '#1565D8' }], { min: 0 }));
      var an = h('div', { class: 'note' });
      if (!s.recv) an.textContent = L('پاسخی دریافت نشد. توجه: بعضی روترها و سرورها به ICMP پاسخ نمی‌دهند؛ این به معنی قطع بودن اینترنت نیست. بررسی پورت ۴۴۳ را امتحان کنید.', 'No reply. Some routers/servers ignore ICMP; that does not prove the internet is down. Try a TCP check on port 443.');
      else if (s.loss >= 5) an.textContent = L('افت بستهٔ قابل‌توجه مشاهده شد.', 'Noticeable packet loss observed.');
      else if (s.jitter > 30) an.textContent = L('نوسان تأخیر زیاد است.', 'High latency variation.');
      else { an.className = 'note ok'; an.textContent = L('ارتباط پایدار به نظر می‌رسد (برای همین نمونه‌ها).', 'Connection looks stable (for these samples).'); }
      stat.appendChild(an);
    }
    function run() {
      if (running) { running = false; return; } var h0 = host.value.trim(); if (!h0) return;
      running = true; samples = []; clear(out); btn.textContent = L('توقف', 'Stop'); btn.className = 'btn danger'; var n = cont.checked ? 1e9 : Math.min(200, +cnt.value || 10), i = 0, method = 'icmp', fails = 0, outage = null;
      (function step() {
        if (!running || tok !== pingTok || i >= n) { running = false; btn.textContent = L('شروع', 'Start'); btn.className = 'btn'; if (samples.length) { var s = M.stats(samples); addHistory('ping', { host: h0, avg: s.avg, loss: s.loss, sent: s.sent }); } return; }
        nat('ping', { host: h0, timeout: +tmo.value || 2 }).then(function (r) {
          i++; method = r.method || method; samples.push(r.ok ? r.ms : null);
          var row = h('div', { class: 'kv' }, h('span', { class: 'k' }, '#' + i), h('span', { class: 'vv' }, r.ok ? num(f1(r.ms) + ' ms' + (r.ttl > 0 ? ' · TTL ' + r.ttl : '')) : chip({ timeout: 'Timeout', dns: 'DNS error', unreachable: 'Unreachable', denied: 'Denied', badhost: 'Bad host' }[r.status] || r.status, 'bad')));
          out.insertBefore(row, out.firstChild); if (out.childNodes.length > 30) out.removeChild(out.lastChild);
          if (!r.ok) { fails++; if (fails === 3 && cont.checked) { outage = Date.now(); toast(L('⚠ قطع ارتباط با ', '⚠ Lost contact with ') + h0); addHistory('conn', { label: L('پینگ قطع شد: ', 'Ping lost: ') + h0 }); } } else { if (outage) { addHistory('conn', { label: L('پینگ وصل شد (قطعی ', 'Ping back (outage ') + Math.round((Date.now() - outage) / 1000) + 's) ' + h0 }); outage = null; } fails = 0; }
          drawStats(method); return sleep(Math.max(200, (+itv.value || 1) * 1000));
        }).then(step);
      })();
    }
    btn = h('button', { class: 'btn', onclick: run }, L('شروع', 'Start'));
    onLeave(function () { running = false; tok++; });
    function targets() { return [[gw, 'Gateway'], [dns1, 'DNS'], ['1.1.1.1', 'Cloudflare'], ['8.8.8.8', 'Google']].filter(function (x) { return x[0]; }); }
    var multi = h('div', { class: 'card', style: 'display:none' });
    function runMulti() {
      var mb = multi.querySelector('button'); mb.disabled = true; var T = targets(), res = T.map(function () { return []; }), r = 0, box = multi.querySelector('.mbox'); clear(box);
      (function round() { if (r++ >= 8) { mb.disabled = false; return; } Promise.all(T.map(function (t, i) { return nat('ping', { host: t[0], timeout: 2 }).then(function (x) { res[i].push(x.ok ? x.ms : null); }); })).then(function () { clear(box); box.appendChild(barChart(T.map(function (t, i) { var s = M.stats(res[i]); return { label: t[1], value: s.avg == null ? 0 : s.avg, color: COLORS[i] }; }), ' ms')); T.forEach(function (t, i) { var s = M.stats(res[i]); box.appendChild(kv(t[1] + ' · ' + t[0], num(s.avg == null ? '—' : f1(s.avg) + ' ms'), chip(f1(s.loss) + '% loss', s.loss ? 'warn' : 'ok'))); }); return sleep(300); }).then(round); })();
    }
    multi.appendChild(h('h3', null, L('مقایسهٔ هم‌زمان چند مقصد', 'Multi-target comparison'))); multi.appendChild(h('button', { class: 'btn', onclick: runMulti }, L('اجرا (۸ دور)', 'Run (8 rounds)'))); multi.appendChild(h('div', { class: 'mbox', style: 'margin-top:8px' }));
    var single = h('div', null, h('div', { class: 'card' },
      h('div', { class: 'row wrap' }, [[gw, 'Gateway'], [dns1, 'DNS'], ['1.1.1.1', '1.1.1.1'], ['8.8.8.8', '8.8.8.8']].filter(function (x) { return x[0]; }).map(function (x) { return h('button', { class: 'btn sec sm', style: 'margin:2px', onclick: function () { host.value = x[0]; } }, x[1]); })),
      h('label', { class: 'f' }, L('دامنه یا IP', 'Domain or IP')), host,
      h('div', { class: 'grid3' }, h('div', null, h('label', { class: 'f' }, L('تعداد', 'Count')), cnt), h('div', null, h('label', { class: 'f' }, 'Timeout (s)'), tmo), h('div', null, h('label', { class: 'f' }, 'Interval (s)'), itv)),
      h('label', { class: 'row', style: 'margin:4px 0' }, cont, h('span', { class: 'ms8' }, L('حالت پیوسته (تا توقف دستی؛ هشدار قطعی)', 'Continuous (until stopped; outage alert)'))), btn,
      h('div', { class: 'hint', style: 'margin-top:6px' }, L('از ICMP واقعی سیستم استفاده می‌شود؛ اگر دستگاه اجازه ندهد، به اتصال TCP (پورت ۴۴۳/۸۰) برمی‌گردد و در آمار مشخص می‌شود.', 'Uses the system’s real ICMP ping; if the device blocks it, it falls back to TCP connect timing (port 443/80) and says so.'))), chart, stat, h('div', { class: 'card' }, out));
    function setTab(t) { tab = t; single.style.display = t === 'single' ? 'block' : 'none'; multi.style.display = t === 'multi' ? 'block' : 'none'; Array.prototype.forEach.call(tb.querySelectorAll('button'), function (b, i) { b.className = (i === 0) === (t === 'single') ? 'on' : ''; }); }
    var tb = h('div', { class: 'tabs' }, h('button', { class: 'on', onclick: function () { setTab('single'); } }, L('پینگ', 'Ping')), h('button', { onclick: function () { setTab('multi'); } }, L('چند مقصد', 'Multi-target')));
    return h('div', null, tb, single, multi);
  }
});

// ================= TRACEROUTE =================
reg('trace', {
  title: function () { return 'Traceroute'; },
  render: function () {
    if (!hasNative()) return noNative();
    var running = false, host = h('input', { type: 'text', value: '1.1.1.1', autocapitalize: 'off' }), maxh = h('input', { type: 'number', value: '20' }), tbl = h('table', { class: 't' }), btn, info = h('div'), rows = [];
    function run() {
      if (running) { running = false; return; } var dst = host.value.trim(); if (!dst) return; running = true; btn.textContent = L('توقف', 'Stop'); btn.className = 'btn danger'; clear(tbl); clear(info); rows = [];
      tbl.appendChild(h('tr', null, h('th', null, 'Hop'), h('th', null, 'IP'), h('th', null, L('زمان‌ها (ms)', 'RTTs (ms)'))));
      var ttl = 0, max = Math.min(30, +maxh.value || 20), reached = false, silent = 0;
      (function hop() {
        if (!running || reached || ttl >= max) { running = false; btn.textContent = L('شروع', 'Start'); btn.className = 'btn'; finish(reached); return; }
        ttl++; var probes = [], fromIp = '', k = 0;
        (function pr() {
          if (k++ >= 2) { var tr = h('tr', null, h('td', null, num(ttl)), h('td', null, fromIp ? num(fromIp) : '*'), h('td', null, num(probes.map(function (p) { return p == null ? '*' : f1(p); }).join('  ')))); tbl.appendChild(tr); rows.push({ hop: ttl, ip: fromIp, rtt: probes });
            if (fromIp) { nat('rdns', { ip: fromIp }).then(function (r) { if (r.name) tr.children[1].appendChild(h('div', { class: 'hint' }, r.name)); }); silent = 0; } else silent++; if (silent >= 5) running = false; hop(); return; }
          nat('ping', { host: dst, ttl: ttl, timeout: 2 }).then(function (r) { if (r.from) fromIp = r.from; if (r.status === 'reply') reached = true; probes.push(r.ok || r.status === 'ttl_exceeded' ? (r.ms >= 0 ? r.ms : null) : null); if (r.status === 'denied') { running = false; } pr(); });
        })();
      })();
    }
    function finish(reached) {
      clear(info); info.appendChild(h('div', { class: reached ? 'note ok' : 'note' }, reached ? L('مقصد در ' + rows.length + ' hop به‌دست آمد.', 'Destination reached in ' + rows.length + ' hops.') : L('به مقصد نرسید یا متوقف شد. * به معنی نبود پاسخ است؛ فایروال‌ها و اپراتورها معمولاً به بعضی hopها پاسخ نمی‌دهند و این به‌تنهایی خرابی مسیر نیست. زمان‌ها تقریبی‌اند (اگر ping زمان چاپ نکند، زمان کل اجرا اندازه‌گیری می‌شود).', 'Destination not reached or stopped. * means no reply; firewalls and carriers often drop probes for some hops and that alone is not a path failure. Times are approximate.')));
      var key = 'trace:' + host.value.trim(), prev = store.get(key, null);
      if (prev && rows.length) { var diff = rows.filter(function (r, i) { return prev[i] && prev[i].ip !== r.ip; }).length; info.appendChild(h('div', { class: 'hint' }, L('مقایسه با ردیابی قبلی همین مقصد: ' + diff + ' hop متفاوت.', 'Vs previous trace of this host: ' + diff + ' differing hops.'))); }
      if (rows.length) { store.set(key, rows); addHistory('trace', { host: host.value.trim(), hops: rows.length, reached: reached, route: rows.map(function (r) { return r.ip || '*'; }) }); info.appendChild(h('button', { class: 'btn sec sm', onclick: function () { shareText('Traceroute ' + host.value, rows.map(function (r) { return r.hop + '  ' + (r.ip || '*') + '  ' + r.rtt.map(function (p) { return p == null ? '*' : f1(p) + 'ms'; }).join(' '); }).join('\n')); } }, L('اشتراک‌گذاری گزارش', 'Share report'))); }
    }
    btn = h('button', { class: 'btn', onclick: run }, L('شروع', 'Start')); onLeave(function () { running = false; });
    return h('div', null, h('div', { class: 'card' }, h('label', { class: 'f' }, L('مقصد', 'Destination')), host, h('label', { class: 'f' }, 'Max hops'), maxh, btn, h('div', { class: 'hint', style: 'margin-top:6px' }, L('روش: ICMP با TTL افزایشی (از ابزار ping سیستم). UDP/TCP traceroute در این نسخه نیست.', 'Method: ICMP with increasing TTL (via the system ping). UDP/TCP traceroute is not in this version.'))), h('div', { class: 'card scroll-x' }, tbl), info);
  }
});

// ================= DNS =================
var RES = { cf: ['Cloudflare', 'https://cloudflare-dns.com/dns-query'], gg: ['Google', 'https://dns.google/resolve'], sys: [L('سیستم (DNS فعلی)', 'System (current DNS)'), null] };
var RT = { 1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 12: 'PTR', 15: 'MX', 16: 'TXT', 28: 'AAAA', 33: 'SRV', 257: 'CAA' };
var RCODES = { 0: ['NOERROR', L('پاسخ موفق', 'Success')], 1: ['FORMERR', L('درخواست نامعتبر', 'Malformed query')], 2: ['SERVFAIL', L('سرور DNS نتوانست پاسخ بدهد (مشکل از سرور دامنه، DNSSEC یا Resolver). Resolver دیگری امتحان کنید.', 'The resolver failed (zone, DNSSEC or resolver problem). Try another resolver.')], 3: ['NXDOMAIN', L('دامنه وجود ندارد؛ املای نام را بررسی کنید.', 'Domain does not exist; check the spelling.')], 5: ['REFUSED', L('سرور از پاسخ‌دادن خودداری کرد (محدودیت دسترسی).', 'The server refused to answer (access policy).')] };
function doh(res, name, type) {
  var t0 = performance.now(), url = RES[res][1] + '?name=' + encodeURIComponent(name) + '&type=' + type;
  return fetch(url, { headers: { accept: 'application/dns-json' }, cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { return { ok: true, ms: performance.now() - t0, status: j.Status, answers: j.Answer || [], authority: j.Authority || [] }; }, function (e) { return { ok: false, ms: performance.now() - t0, error: 'timeout/network' }; });
}
function sysLookup(name) { return nat('resolve', { host: name }).then(function (r) { var ans = (r.v4 || []).map(function (a) { return { name: name, type: 1, TTL: '—', data: a }; }).concat((r.v6 || []).map(function (a) { return { name: name, type: 28, TTL: '—', data: a }; })); return { ok: !r.error && r.ok !== false || r.status === 'nxdomain', ms: r.ms, status: r.ok ? 0 : (r.status === 'nxdomain' ? 3 : 2), answers: ans, error: r.error }; }); }
function lookup(res, name, type) { return res === 'sys' ? sysLookup(name) : doh(res, name, type); }
function ansTable(answers) {
  var tb = h('table', { class: 't' }, h('tr', null, h('th', null, L('نوع', 'Type')), h('th', null, 'TTL'), h('th', null, L('مقدار', 'Value'))));
  answers.forEach(function (a) { tb.appendChild(h('tr', null, h('td', null, RT[a.type] || a.type), h('td', null, num(a.TTL)), h('td', { style: 'word-break:break-all' }, num(a.data)))); }); return h('div', { class: 'scroll-x' }, tb);
}
reg('dns', {
  title: function () { return 'DNS Master'; },
  render: function () {
    var tab = 'lookup', root = h('div'), name = h('input', { type: 'text', value: 'example.com', autocapitalize: 'off' }), type = h('select', null, ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA', 'SRV', 'PTR'].map(function (t) { return h('option', { value: t }, t); })), rs = h('select', null, Object.keys(RES).map(function (k) { return h('option', { value: k }, RES[k][0]); })), out = h('div'), body = h('div');
    function show() {
      clear(body); clear(out);
      if (tab === 'lookup') {
        body.appendChild(h('div', { class: 'card' }, h('label', { class: 'f' }, L('دامنه', 'Domain')), name, h('div', { class: 'grid2' }, h('div', null, h('label', { class: 'f' }, L('نوع رکورد', 'Record type')), type), h('div', null, h('label', { class: 'f' }, 'Resolver'), rs)), h('button', { class: 'btn', onclick: runLookup }, L('جست‌وجو', 'Lookup')), h('div', { class: 'hint', style: 'margin-top:6px' }, L('Cloudflare و Google با DNS-over-HTTPS (رمزگذاری‌شده) پرسیده می‌شوند. «سیستم» فقط A/AAAA را از DNS فعلی دستگاه می‌گیرد. Quad9/OpenDNS در این نسخه نیستند.', 'Cloudflare and Google are queried via DNS-over-HTTPS (encrypted). “System” returns A/AAAA from the device’s current DNS. Quad9/OpenDNS are not in this version.')))); body.appendChild(out);
      } else if (tab === 'compare') {
        body.appendChild(h('div', { class: 'card' }, h('label', { class: 'f' }, L('دامنه', 'Domain')), name, h('button', { class: 'btn', onclick: runCompare }, L('مقایسهٔ Resolverها', 'Compare resolvers')))); body.appendChild(out);
      } else if (tab === 'bench') {
        body.appendChild(h('div', { class: 'card' }, h('p', { class: 'hint' }, L('۵ دامنهٔ معروف × ۳ بار روی هر Resolver (حدود ۳۰ درخواست کوچک).', '5 popular domains × 3 runs per resolver (~30 tiny requests).')), h('button', { class: 'btn', onclick: runBench }, L('شروع بنچمارک', 'Start benchmark')))); body.appendChild(out);
      } else if (tab === 'cfg') {
        var i = natSync('info'); body.appendChild(h('div', { class: 'card' }, h('h3', null, L('DNS فعلی', 'Current DNS')), kv('DNS', num((i.dns || []).join(', ') || '—')), kv('Private DNS', i.privateDns == null ? L('نامشخص', 'Unknown') : i.privateDns ? 'ON ' + (i.privateDnsName || '') : 'OFF'),
          h('p', { class: 'hint' }, L('برنامه‌ها طبق قوانین اندروید نمی‌توانند DNS سیستم را مستقیم عوض کنند. روش رسمی: تنظیمات ← شبکه و اینترنت ← Private DNS (DNS خصوصی) و وارد کردن یکی از نام‌ها:', 'Android does not let apps change system DNS directly. Official way: Settings → Network & internet → Private DNS, then enter one of:')),
          h('div', null, ['one.one.one.one', 'dns.google', 'dns.quad9.net'].map(function (n) { return h('button', { class: 'btn sec sm', style: 'margin:3px', onclick: function () { nat('copy', { text: n }); toast(L('کپی شد', 'Copied')); } }, n); })),
          h('button', { class: 'btn', style: 'margin-top:8px', onclick: function () { nat('settings', { kind: 'network' }); } }, L('باز کردن تنظیمات شبکه', 'Open network settings')),
          h('p', { class: 'hint' }, L('بعد از تغییر، تب «مقایسه» را اجرا کنید تا عملکرد را ببینید.', 'After changing it, run the Compare tab to check results.')))); 
      } else {
        body.appendChild(h('div', { class: 'card' }, h('h3', null, 'DNS over HTTPS / TLS'), h('button', { class: 'btn', onclick: runDoX }, L('بررسی DoH و DoT', 'Inspect DoH & DoT')), h('p', { class: 'hint' }, L('DoH: تأخیر و وضعیت. DoT: اتصال TLS به پورت ۸۵۳ و بررسی گواهی با اعتبارسنجی استاندارد.', 'DoH: latency and status. DoT: TLS connect to port 853 with standard certificate validation.')))); body.appendChild(out);
      }
    }
    function runLookup() {
      clear(out); out.appendChild(h('div', { class: 'card' }, '…')); var n = name.value.trim(), t = type.value, r = rs.value;
      if (r === 'sys' && t !== 'A' && t !== 'AAAA') { clear(out); out.appendChild(h('div', { class: 'note' }, L('Resolver سیستم فقط A و AAAA را پشتیبانی می‌کند؛ Cloudflare یا Google را انتخاب کنید.', 'The system resolver only supports A/AAAA; choose Cloudflare or Google.'))); return; }
      lookup(r, n, t).then(function (x) {
        clear(out); var c = h('div', { class: 'card' }); out.appendChild(c);
        if (!x.ok) { c.appendChild(h('div', { class: 'note bad' }, L('خطا: پاسخی از Resolver دریافت نشد (Timeout یا قطع اینترنت).', 'Error: no answer from the resolver (timeout or no internet).'))); return; }
        var rc = RCODES[x.status] || ['RCODE ' + x.status, '']; c.appendChild(kv(L('وضعیت', 'Status'), rc[0], chip(f1(x.ms) + ' ms', ''))); c.appendChild(kv('Resolver', RES[r][0]));
        if (x.status !== 0) c.appendChild(h('div', { class: 'note bad' }, rc[1])); else if (!x.answers.length) c.appendChild(h('div', { class: 'note' }, L('پاسخ موفق اما رکوردی از این نوع وجود ندارد (NODATA).', 'Success, but no records of this type (NODATA).')));
        else { var chain = x.answers.filter(function (a) { return a.type === 5; }); if (chain.length) c.appendChild(h('div', { class: 'hint' }, 'CNAME: ' + chain.map(function (a) { return a.name + ' → ' + a.data; }).join(' | '))); c.appendChild(ansTable(x.answers)); }
        addHistory('dns', { name: n, type: t, resolver: r, status: rc[0], ms: x.ms });
      });
    }
    function runCompare() {
      clear(out); var n = name.value.trim(), c = h('div', { class: 'card' }, '…'); out.appendChild(c);
      Promise.all(Object.keys(RES).map(function (k) { return lookup(k, n, 'A').then(function (x) { return [k, x]; }); })).then(function (rs2) {
        clear(c); c.appendChild(barChart(rs2.map(function (e, i) { return { label: RES[e[0]][0].slice(0, 12), value: e[1].ok ? e[1].ms : 0, color: COLORS[i] }; }), ' ms'));
        var sets = {};
        rs2.forEach(function (e) { var x = e[1], ips = x.answers.filter(function (a) { return a.type === 1; }).map(function (a) { return a.data; }).sort(); sets[e[0]] = ips; c.appendChild(kv(RES[e[0]][0], num(x.ok ? ips.join(', ') || '—' : L('خطا', 'Error')), chip(x.ok ? (RCODES[x.status] || [x.status])[0] : 'ERR', x.ok && x.status === 0 ? 'ok' : 'bad'))); });
        var same = Object.keys(sets).every(function (k) { return sets[k].join() === sets[Object.keys(sets)[0]].join(); });
        c.appendChild(h('div', { class: same ? 'note ok' : 'note' }, same ? L('پاسخ‌ها یکسان‌اند.', 'Answers are identical.') : L('پاسخ‌ها متفاوت‌اند؛ برای دامنه‌های دارای CDN یا Load Balancing این طبیعی است.', 'Answers differ; this is normal for CDN / load-balanced domains.')));
      });
    }
    function runBench() {
      clear(out); var domains = ['google.com', 'cloudflare.com', 'wikipedia.org', 'github.com', 'example.com'], c = h('div', { class: 'card' }, h('div', { class: 'prog' }, h('div'))); out.appendChild(c); var keys = Object.keys(RES), data = {}, total = keys.length * domains.length * 3, done = 0;
      keys.forEach(function (k) { data[k] = []; });
      var jobs = []; keys.forEach(function (k) { domains.forEach(function (d) { for (var i = 0; i < 3; i++) jobs.push([k, d]); }); });
      (function nx() { if (!jobs.length) { clear(c); c.appendChild(h('h3', null, L('نتیجهٔ بنچمارک', 'Benchmark result'))); keys.forEach(function (k, i) { var s = M.stats(data[k]); c.appendChild(kv(RES[k][0], num(s.avg == null ? '—' : 'avg ' + f1(s.avg) + ' · med ' + f1(s.median) + ' ms'), chip(f1(s.loss) + '% timeout', s.loss ? 'warn' : 'ok'))); }); c.appendChild(h('div', { class: 'hint' }, L('نمونه‌های بعدی ممکن است از کش استفاده کنند؛ این عدد تقریبی است.', 'Later samples may be cached; numbers are indicative.'))); return; }
        var j = jobs.shift(); lookup(j[0], j[1], 'A').then(function (x) { data[j[0]].push(x.ok && x.status === 0 ? x.ms : null); done++; c.firstChild.firstChild.style.width = done / total * 100 + '%'; }).then(nx); })();
    }
    function runDoX() {
      clear(out); var c = h('div', { class: 'card' }, '…'); out.appendChild(c);
      Promise.all([doh('cf', 'example.com', 'A'), doh('gg', 'example.com', 'A')].concat(['one.one.one.one', 'dns.google', 'dns.quad9.net'].map(function (hn) { return nat('tls', { host: hn, port: 853 }, 15000); }))).then(function (r) {
        clear(c); c.appendChild(h('h3', null, 'DoH')); [['Cloudflare', r[0]], ['Google', r[1]]].forEach(function (e) { c.appendChild(kv(e[0], e[1].ok ? num(f1(e[1].ms) + ' ms') : L('ناموفق', 'Failed'), chip(e[1].ok ? 'HTTPS ✓' : 'ERR', e[1].ok ? 'ok' : 'bad'))); });
        c.appendChild(h('h3', { style: 'margin-top:10px' }, 'DoT (853)')); ['one.one.one.one', 'dns.google', 'dns.quad9.net'].forEach(function (hn, i) { var x = r[2 + i]; c.appendChild(kv(hn, x.ok ? num(x.protocol + ' · TLS ' + f1(x.tlsMs) + ' ms') : (x.error || 'error'), chip(x.ok ? (x.hostnameOk ? 'cert ✓' : 'hostname ✗') : 'ERR', x.ok && x.hostnameOk ? 'ok' : 'bad'))); });
        c.appendChild(h('div', { class: 'hint' }, L('خطا می‌تواند به‌خاطر بسته بودن پورت ۸۵۳ توسط شبکه باشد.', 'Failures may simply mean the network blocks port 853.')));
      });
    }
    function paint() { clear(root); root.appendChild(tabsBar([['lookup', 'Lookup'], ['compare', L('مقایسه', 'Compare')], ['bench', 'Benchmark'], ['cfg', L('تنظیم', 'Config')], ['dox', 'DoH/DoT']], tab, function (t) { tab = t; paint(); })); root.appendChild(body); show(); }
    paint(); return root;
  }
});

// ================= PORT CHECK =================
var PORTS = [['HTTP', 80], ['HTTPS', 443], ['SSH', 22], ['DNS', 53], ['FTP', 21], ['SMTP', 25], ['IMAP', 143], ['POP3', 110], ['RDP', 3389], ['SMB', 445], ['MySQL', 3306], ['PostgreSQL', 5432], ['Redis', 6379], ['MQTT', 1883], ['DHCP', 67]];
reg('port', {
  title: function () { return L('بررسی اتصال پورت', 'Port Diagnostics'); },
  render: function () {
    if (!hasNative()) return noNative();
    var host = h('input', { type: 'text', value: gateway() || '192.168.1.1', autocapitalize: 'off' }), ports = h('input', { type: 'text', value: '80,443' }), tmo = h('input', { type: 'number', value: '3' }), out = h('div', { class: 'card' }), auth = authBox('pauth'), running = false, btn;
    function names(p) { var f = PORTS.filter(function (x) { return x[1] === p; })[0]; return f ? f[0] : ''; }
    function run() {
      if (running) { running = false; return; }
      if (!auth.ok()) { toast(L('ابتدا تأیید مجوز را علامت بزنید', 'Please confirm authorization first')); return; }
      var list = ports.value.split(/[,\s]+/).map(Number).filter(function (p) { return p > 0 && p < 65536; }); if (!list.length) return; if (list.length > 20) { toast(L('حداکثر ۲۰ پورت در هر بررسی', 'Maximum 20 ports per check')); return; }
      running = true; btn.textContent = L('توقف', 'Stop'); btn.className = 'btn danger'; clear(out); var i = 0, h0 = host.value.trim();
      (function nx() { if (!running || i >= list.length) { running = false; btn.textContent = L('بررسی', 'Check'); btn.className = 'btn'; return; } var p = list[i++];
        nat('tcp', { host: h0, port: p, timeout: (+tmo.value || 3) * 1000 }).then(function (r) { var lab = { open: [L('باز / Connected', 'Open / Connected'), 'ok'], closed: [L('بسته / Connection refused (میزبان پاسخ می‌دهد)', 'Closed / Connection refused (host is reachable)'), 'warn'], timeout: [L('Timeout (احتمالاً Filtered یا خاموش)', 'Timed out (possibly filtered or down)'), 'bad'], dns: ['DNS error', 'bad'], unreachable: ['Unreachable', 'bad'] }[r.status] || [r.status, 'bad'];
          out.appendChild(kv('TCP ' + p + ' ' + names(p), num(r.ms ? f1(r.ms) + ' ms' : '—'), chip(lab[0], lab[1]))); addHistory('port', { host: h0, port: p, status: r.status, ms: r.ms }); return sleep(250); }).then(nx); })();
    }
    btn = h('button', { class: 'btn', onclick: run }, L('بررسی', 'Check')); onLeave(function () { running = false; });
    return h('div', null, h('div', { class: 'card' }, h('label', { class: 'f' }, L('میزبان (IP یا دامنه)', 'Host (IP or domain)')), host, h('label', { class: 'f' }, L('پورت‌ها (با کاما، حداکثر ۲۰)', 'Ports (comma separated, max 20)')), ports, h('div', { class: 'row wrap' }, PORTS.map(function (p) { return h('button', { class: 'btn sec sm', style: 'margin:2px', onclick: function () { ports.value = String(p[1]); } }, p[0]); })), h('label', { class: 'f' }, 'Timeout (s)'), tmo, auth, btn),
      h('div', { class: 'note' }, L('فقط برای بررسی سرویس‌های خودتان یا شبکهٔ مجاز. اسکن گستردهٔ اهداف خارجی، حدس رمز یا هر نوع حمله در برنامه وجود ندارد.', 'Only for services you own or are authorised to test. There is no mass scanning, password guessing or attack functionality.')), out);
  }
});

// ================= TLS =================
reg('tls', {
  title: function () { return 'TLS / HTTPS Inspector'; },
  render: function () {
    if (!hasNative()) return noNative();
    var host = h('input', { type: 'text', value: 'example.com', autocapitalize: 'off' }), out = h('div');
    function run() {
      clear(out); var hn = host.value.trim().replace(/^https?:\/\//, '').split('/')[0]; out.appendChild(h('div', { class: 'card' }, '…'));
      nat('tls', { host: hn, port: 443 }, 20000).then(function (r) {
        clear(out); var c = h('div', { class: 'card' }); out.appendChild(c);
        if (!r.ok) { var msg = { expired: L('گواهی منقضی شده است.', 'The certificate has expired.'), notyet: L('گواهی هنوز معتبر نشده است (تاریخ سیستم را بررسی کنید).', 'Certificate is not yet valid (check device date).'), trust: L('زنجیرهٔ اعتماد گواهی معتبر نیست (Issuer ناشناس یا گواهی خودامضا).', 'The certificate chain is not trusted (unknown issuer or self-signed).'), timeout: 'Timeout', connect: L('اتصال TCP برقرار نشد.', 'Could not connect (TCP).'), tls: L('Handshake ناموفق: ', 'Handshake failed: ') + (r.message || ''), badhost: L('نام میزبان نامعتبر', 'Invalid host') }[r.error] || r.error; c.appendChild(h('div', { class: 'note bad' }, msg)); c.appendChild(h('div', { class: 'hint' }, L('اعتبارسنجی استاندارد اندروید اعمال می‌شود و هیچ گواهی نامعتبری پذیرفته نمی‌شود.', 'Standard Android validation applies; no invalid certificate is ever accepted.'))); addHistory('tls', { host: hn, ok: false, error: r.error }); return; }
        c.appendChild(kv('TLS', r.protocol, chip(r.hostnameOk ? L('نام دامنه مطابق است', 'Hostname matches') : L('نام دامنه نامطابق', 'Hostname mismatch'), r.hostnameOk ? 'ok' : 'bad'))); c.appendChild(kv('Cipher', num(r.cipher))); c.appendChild(kv('TCP / TLS handshake', num(f1(r.tcpMs) + ' / ' + f1(r.tlsMs) + ' ms')));
        c.appendChild(h('div', { class: 'note ok' }, L('زنجیرهٔ گواهی با ذخیرهٔ اعتماد سیستم تأیید شد.', 'Certificate chain validated against the system trust store.')));
        r.chain.forEach(function (x, i) { var days = Math.floor((x.to - Date.now()) / 864e5); var cc = h('div', { class: 'card' }, h('h3', null, (i === 0 ? L('گواهی سرور', 'Server certificate') : L('گواهی میانی/ریشه ', 'Intermediate/root ') + i)), kv('Subject', num(x.subject)), kv('Issuer', num(x.issuer)), kv('Valid from', num(ts(x.from))), kv('Expires', num(ts(x.to)), chip(days < 0 ? L('منقضی', 'Expired') : days < 30 ? L('کمتر از ۳۰ روز', '< 30 days') + ' (' + days + ')' : days + ' ' + L('روز', 'days'), days < 0 ? 'bad' : days < 30 ? 'warn' : 'ok')), kv(L('کلید', 'Key'), num(x.keyAlg + (x.keyBits ? ' ' + x.keyBits : ''))), kv('Signature', num(x.sigAlg)), kv('SHA-256', num(x.sha256))); if (x.sans && x.sans.length) cc.appendChild(kv('SAN', num(x.sans.join(', ')))); out.appendChild(cc); });
        addHistory('tls', { host: hn, ok: true, protocol: r.protocol, expires: r.chain[0] && r.chain[0].to });
      });
    }
    return h('div', null, h('div', { class: 'card' }, h('label', { class: 'f' }, L('دامنه', 'Domain')), host, h('button', { class: 'btn', onclick: run }, L('بررسی', 'Inspect'))), out);
  }
});

// ================= LAN =================
function expandRange(cidr) {
  var c = M.parseCidr(cidr); if (!c || c.prefix < 24 || c.prefix > 30) return null; var n = M.calcIPv4(c.ip, c.prefix), out = []; for (var a = n.first; a <= n.last; a++) out.push(M.fmtIPv4(a)); return out;
}
reg('lan', {
  title: function () { return L('کشف دستگاه‌های شبکه محلی', 'LAN Discovery'); },
  render: function () {
    if (!hasNative()) return noNative();
    var info = natSync('info'), v4 = ipv4Of(info), tab = 'range', root = h('div'), body = h('div'), running = false, out = h('div'), auth = authBox('lauth');
    var cidr = h('input', { type: 'text', value: v4 ? M.fmtIPv4(M.calcIPv4(M.parseIPv4(v4.ip), Math.max(24, v4.prefix)).network) + '/' + Math.max(24, v4.prefix) : '192.168.1.0/24' });
    function inv() { return store.get('inv', {}); }
    function saveDev(d) { var s = inv(), k = d.ip; s[k] = Object.assign(s[k] || {}, d, { last: Date.now() }); store.set('inv', s); }
    function range() {
      var ips = expandRange(cidr.value); if (!ips) { toast(L('محدوده باید بین /24 تا /30 باشد (حداکثر ۲۵۴ آدرس)', 'Range must be /24–/30 (max 254 hosts)')); return; }
      if (!auth.ok()) { toast(L('ابتدا تأیید مجوز را علامت بزنید', 'Please confirm authorization first')); return; }
      if (running) { running = false; return; } running = true; clear(out); var prog = h('div', { class: 'prog' }, h('div')), found = h('div'), done = 0, pending = ips.slice(), alive = 0, btn2 = body.querySelector('.runbtn'); btn2.textContent = L('توقف', 'Stop'); btn2.className = 'btn danger runbtn';
      out.appendChild(h('div', { class: 'card' }, prog, found));
      function probe(ip) { var ports = [80, 443, 22], open = [], seen = false, i = 0; return (function nx() { if (i >= ports.length || !running) return Promise.resolve(); return nat('tcp', { host: ip, port: ports[i++], timeout: 500 }).then(function (r) { if (r.status === 'open') { open.push(ports[i - 1]); seen = true; } else if (r.status === 'closed') seen = true; }).then(nx); })().then(function () { done++; prog.firstChild.style.width = done / ips.length * 100 + '%'; if (seen) { alive++; var row = h('div', { class: 'kv' }, h('span', { class: 'k' }, num(ip)), h('span', { class: 'vv' }, open.length ? 'TCP ' + open.join(',') : L('پاسخ می‌دهد', 'responds'))); found.appendChild(row); saveDev({ ip: ip, ports: open }); nat('rdns', { ip: ip }).then(function (x) { if (x.name) { row.firstChild.appendChild(h('div', { class: 'hint' }, x.name)); saveDev({ ip: ip, host: x.name }); } }); } }); }
      var workers = 0, W = S.ecoMode ? 3 : 6;
      function pump() { if (!running || !pending.length) { if (workers === 0) { running = false; btn2.textContent = L('شروع بررسی محدوده', 'Scan range'); btn2.className = 'btn runbtn'; out.appendChild(h('div', { class: 'note' }, L(alive + ' میزبان پاسخ‌دهنده یافت شد. توجه: نبودن پاسخ به معنی خاموش بودن دستگاه نیست (فایروال یا نبود سرویس روی پورت‌های بررسی‌شده).', alive + ' responding hosts found. No reply does not prove a device is off (firewalls, or no service on the probed ports).'))); addHistory('lan', { range: cidr.value, alive: alive }); } return; } while (workers < W && pending.length && running) { workers++; probe(pending.shift()).then(function () { workers--; return sleep(15); }).then(pump); } }
      pump();
    }
    function nsd() {
      if (!auth.ok()) { toast(L('ابتدا تأیید مجوز را علامت بزنید', 'Please confirm authorization first')); return; } clear(out); var c = h('div', { class: 'card' }, L('در حال شنود سرویس‌های mDNS (۵ ثانیه)…', 'Listening for mDNS services (5 s)…')); out.appendChild(c);
      nat('nsd', { duration: 5000, types: ['_http._tcp.', '_https._tcp.', '_ipp._tcp.', '_printer._tcp.', '_airplay._tcp.', '_googlecast._tcp.', '_smb._tcp.', '_ssh._tcp.', '_workstation._tcp.', '_hap._tcp.', '_spotify-connect._tcp.', '_adb._tcp.'] }, 20000).then(function (r) {
        clear(c); if (r.error) { c.appendChild(h('div', { class: 'note bad' }, L('کشف ناموفق: ', 'Discovery failed: ') + r.error)); return; } if (!r.services.length) { c.appendChild(h('div', { class: 'note' }, L('سرویسی دیده نشد. بعضی شبکه‌ها (مثل Guest) mDNS را مسدود می‌کنند.', 'No services seen. Some networks (e.g. guest Wi-Fi) block mDNS.'))); return; }
        var cat = function (t) { return /ipp|printer/.test(t) ? 'Printer' : /airplay|googlecast|spotify/.test(t) ? 'Media / TV' : /smb/.test(t) ? 'Computer / NAS' : /hap/.test(t) ? 'IoT' : /ssh|workstation|adb/.test(t) ? 'Computer' : 'Unknown (web service)'; };
        r.services.forEach(function (s) { c.appendChild(kv(s.name, num(s.type.replace(/\.$/, '')), chip(cat(s.type), 'na'))); saveDev({ ip: 'mdns:' + s.name, host: s.name, type: s.type }); });
        c.appendChild(h('div', { class: 'hint' }, L('نوع دستگاه از روی نوع سرویس حدس زده شده و قطعی نیست.', 'Device category is inferred from the advertised service and is not definitive.')));
      });
    }
    function invView() {
      var s = inv(), keys = Object.keys(s), c = h('div', { class: 'card' }, h('h3', null, L('فهرست دستگاه‌ها (Inventory)', 'Network inventory')));
      if (!keys.length) c.appendChild(h('div', { class: 'hint' }, L('هنوز دستگاهی ثبت نشده. نتایج کشف اینجا ذخیره می‌شوند.', 'Nothing yet. Discovery results are saved here.')));
      keys.forEach(function (k) { var d = s[k], nm = h('input', { type: 'text', value: d.label || '', placeholder: L('نام دلخواه…', 'Custom name…'), onchange: function (e) { s[k].label = e.target.value; store.set('inv', s); } }); c.appendChild(h('div', { class: 'kv', style: 'display:block' }, h('div', { class: 'row sp' }, num(k), h('span', { class: 'hint' }, ts(d.last))), d.host ? h('div', { class: 'hint' }, d.host) : null, nm)); });
      if (keys.length) c.appendChild(h('button', { class: 'btn sec sm', onclick: function () { store.set('inv', {}); paint(); } }, L('پاک‌کردن فهرست', 'Clear list')));
      return c;
    }
    function paint() {
      clear(root); clear(body); root.appendChild(tabsBar([['range', L('محدودهٔ IP', 'IP range')], ['mdns', 'mDNS / NSD'], ['inv', L('فهرست', 'Inventory')]], tab, function (t) { tab = t; paint(); })); root.appendChild(body);
      if (tab === 'inv') { body.appendChild(invView()); return; }
      body.appendChild(h('div', { class: 'card' }, tab === 'range' ? [h('label', { class: 'f' }, L('محدودهٔ مجاز (CIDR، حداکثر /24)', 'Authorised range (CIDR, max /24)')), cidr] : h('p', { class: 'hint' }, L('فقط شنود غیرفعال سرویس‌هایی که دستگاه‌ها خودشان اعلام می‌کنند (mDNS).', 'Passive listening for services devices advertise themselves (mDNS).')), auth,
        h('button', { class: 'btn runbtn', onclick: tab === 'range' ? range : nsd }, tab === 'range' ? L('شروع بررسی محدوده', 'Scan range') : L('شروع کشف', 'Start discovery')),
        tab === 'range' ? h('div', { class: 'hint', style: 'margin-top:6px' }, L('فقط اتصال TCP به پورت‌های ۸۰، ۴۴۳ و ۲۲ با نرخ محدود (شش اتصال هم‌زمان). هیچ اکسپلویت یا حدس رمزی وجود ندارد.', 'Only rate-limited TCP connects to ports 80, 443 and 22 (six at a time). No exploits or password guessing.')) : null));
      body.appendChild(out);
    }
    onLeave(function () { running = false; }); paint(); return root;
  }
});
