import { h, sv, clear, L, S, VERSION, saveSettings, num, kv, chip, icon, lineChart, f1, f2, ts, nat, natSync, hasNative, reg, go, addHistory, getHistory, toast, store, confirmBox, shareText, onLeave } from './core.js';
import * as M from './netmath.js';
import { ipv4Of, connLabel } from './pages1.js';

// ================= TOPOLOGY DESIGNER =================
var TYPES = { wan: ['WAN', '#1E88E5'], router: ['Router', '#1565D8'], switch: ['Switch', '#071F42'], ap: ['AP', '#00ACC1'], server: ['Server', '#7357D8'], pc: ['PC', '#546E7A'], printer: ['Printer', '#8D6E63'], firewall: ['Firewall', '#DC3545'], iot: ['IoT', '#16A36A'] };
function tpl(name) {
  var n = function (id, type, label, x, y, extra) { return Object.assign({ id: id, type: type, label: label, ip: '', x: x, y: y, vlan: '', badge: '' }, extra || {}); };
  if (name === 'home') return { nodes: [n(1, 'wan', 'Internet', 180, 50), n(2, 'router', 'Router', 180, 140, { ip: '192.168.1.1' }), n(3, 'ap', 'AP', 80, 250), n(4, 'pc', 'PC', 180, 250, { ip: '192.168.1.20' }), n(5, 'printer', 'Printer', 280, 250, { ip: '192.168.1.30' })], edges: [[1, 2], [2, 3], [2, 4], [2, 5]] };
  if (name === 'office') return { nodes: [n(1, 'wan', 'WAN', 180, 40), n(2, 'firewall', 'Firewall', 180, 110), n(3, 'router', 'Router', 180, 180, { ip: '10.0.0.1' }), n(4, 'switch', 'Switch', 180, 250, { badge: '24' }), n(5, 'server', 'Server', 60, 350, { ip: '10.0.10.10', vlan: '10' }), n(6, 'pc', 'PC-1', 140, 350, { vlan: '20' }), n(7, 'pc', 'PC-2', 220, 350, { vlan: '20' }), n(8, 'ap', 'AP', 300, 350)], edges: [[1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [4, 7], [4, 8]] };
  if (name === 'campus') return { nodes: [n(1, 'wan', 'WAN', 180, 40), n(2, 'switch', 'Core', 180, 130, { badge: '28' }), n(3, 'switch', 'SW-A', 60, 240, { badge: '17' }), n(4, 'switch', 'SW-B', 180, 240, { badge: '20' }), n(5, 'switch', 'SW-C', 300, 240, { badge: '12' }), n(6, 'switch', 'SW-A2', 60, 350, { badge: '27' })], edges: [[1, 2], [2, 3], [2, 4], [2, 5], [3, 6]] };
  return { nodes: [], edges: [] };
}
reg('topo', {
  title: function () { return L('طراح نقشهٔ شبکه', 'Topology Designer'); },
  render: function () {
    var st = store.get('topo', null) || tpl('home'), sel = null, connecting = false, svg = sv('svg', { class: 'topo', viewBox: '0 0 360 420', preserveAspectRatio: 'xMidYMid meet' }), panel = h('div', { class: 'card' });
    function save() { store.set('topo', st); }
    function nid() { return st.nodes.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1; }
    function pt(e) { var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
    function draw() {
      clear(svg);
      st.edges.forEach(function (e) { var a = byId(e[0]), b = byId(e[1]); if (a && b) svg.appendChild(sv('path', { d: 'M' + a.x + ' ' + a.y + ' C' + a.x + ' ' + (a.y + b.y) / 2 + ' ' + b.x + ' ' + (a.y + b.y) / 2 + ' ' + b.x + ' ' + b.y, fill: 'none', stroke: '#42A5F5', 'stroke-width': '2', 'stroke-opacity': '.8' })); });
      st.nodes.forEach(function (n) {
        var t = TYPES[n.type], g = sv('g', { transform: 'translate(' + n.x + ' ' + n.y + ')', style: 'cursor:grab' });
        if (n.type === 'wan') g.appendChild(sv('circle', { r: 20, fill: t[1] })); else g.appendChild(sv('rect', { x: -30, y: -16, width: 60, height: 32, rx: 8, fill: t[1] }));
        g.appendChild(sv('text', { y: 4, 'text-anchor': 'middle', 'font-size': '10', 'font-weight': '700', fill: '#fff' }, n.type === 'wan' ? 'WAN' : t[0]));
        g.appendChild(sv('text', { y: 32, 'text-anchor': 'middle', 'font-size': '9.5', fill: 'currentColor' }, n.label));
        var sub = [n.ip, n.vlan ? 'VLAN ' + n.vlan : ''].filter(Boolean).join(' · '); if (sub) g.appendChild(sv('text', { y: 43, 'text-anchor': 'middle', 'font-size': '8', fill: 'currentColor', 'fill-opacity': '.65' }, sub));
        if (n.badge) { g.appendChild(sv('circle', { cx: 28, cy: -16, r: 9, fill: '#2196F3' })); g.appendChild(sv('text', { x: 28, y: -13, 'text-anchor': 'middle', 'font-size': '9', 'font-weight': '700', fill: '#fff' }, n.badge)); }
        if (sel === n.id) g.appendChild(sv('rect', { x: -34, y: -20, width: 68, height: 40, rx: 10, fill: 'none', stroke: '#F59E0B', 'stroke-width': '2', 'stroke-dasharray': '4 3' }));
        g.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          if (connecting && sel && sel !== n.id) { if (!st.edges.some(function (x) { return (x[0] === sel && x[1] === n.id) || (x[1] === sel && x[0] === n.id); })) st.edges.push([sel, n.id]); connecting = false; save(); draw(); drawPanel(); return; }
          sel = n.id; var p0 = pt(e), ox = n.x - p0.x, oy = n.y - p0.y, moved = false; g.setPointerCapture(e.pointerId);
          g.onpointermove = function (ev) { var p = pt(ev); n.x = Math.max(25, Math.min(335, p.x + ox)); n.y = Math.max(20, Math.min(390, p.y + oy)); moved = true; g.setAttribute('transform', 'translate(' + n.x + ' ' + n.y + ')'); };
          g.onpointerup = function () { g.onpointermove = null; g.onpointerup = null; save(); draw(); drawPanel(); };
          drawPanel();
        });
        svg.appendChild(g);
      });
    }
    function byId(id) { return st.nodes.filter(function (n) { return n.id === id; })[0]; }
    function field(label, key, n) { return h('div', null, h('label', { class: 'f' }, label), h('input', { type: 'text', value: n[key] || '', onchange: function (e) { n[key] = e.target.value; save(); draw(); } })); }
    function drawPanel() {
      clear(panel); var n = byId(sel);
      panel.appendChild(h('div', { class: 'row wrap' }, Object.keys(TYPES).map(function (k) { return h('button', { class: 'btn sec sm', style: 'margin:2px', onclick: function () { var id = nid(); st.nodes.push({ id: id, type: k, label: TYPES[k][0] + ' ' + id, ip: '', x: 180, y: 200, vlan: '', badge: '' }); sel = id; save(); draw(); drawPanel(); } }, h('span', { class: 'ltr' }, '+ ' + TYPES[k][0])); })));
      if (n) {
        panel.appendChild(h('div', { class: 'grid2', style: 'margin-top:8px' }, field(L('نام', 'Label'), 'label', n), field('IP', 'ip', n), field('VLAN', 'vlan', n), field(L('نشان (عدد)', 'Badge'), 'badge', n)));
        panel.appendChild(h('div', { class: 'row wrap' }, h('button', { class: 'btn sm', onclick: function () { connecting = true; toast(L('گرهٔ مقصد را لمس کنید', 'Tap the target node')); } }, L('اتصال به…', 'Connect to…')), h('button', { class: 'btn danger sm', onclick: function () { st.nodes = st.nodes.filter(function (x) { return x.id !== n.id; }); st.edges = st.edges.filter(function (e) { return e[0] !== n.id && e[1] !== n.id; }); sel = null; save(); draw(); drawPanel(); } }, L('حذف', 'Delete')), h('button', { class: 'btn sec sm', onclick: function () { st.edges = st.edges.filter(function (e) { return e[0] !== n.id && e[1] !== n.id; }); save(); draw(); } }, L('حذف اتصال‌ها', 'Unlink'))));
      } else panel.appendChild(h('div', { class: 'hint', style: 'margin-top:6px' }, L('یک دستگاه را لمس کنید تا ویرایش شود؛ برای جابه‌جایی بکشید.', 'Tap a device to edit it; drag to move.')));
      panel.appendChild(h('div', { class: 'row wrap', style: 'margin-top:8px' }, [['home', L('خانه', 'Home')], ['office', L('دفتر کوچک', 'Small office')], ['campus', L('دانشگاه', 'Campus')]].map(function (t) { return h('button', { class: 'btn sec sm', style: 'margin:2px', onclick: function () { st = tpl(t[0]); sel = null; save(); draw(); drawPanel(); } }, L('الگو: ', 'Template: ') + t[1]); }),
        h('button', { class: 'btn sec sm', style: 'margin:2px', onclick: function () { shareText('topology.json', JSON.stringify(st, null, 1)); } }, 'JSON'), h('button', { class: 'btn sec sm', style: 'margin:2px', onclick: function () { svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); shareText('topology.svg', new XMLSerializer().serializeToString(svg)); } }, 'SVG'),
        h('button', { class: 'btn sec sm', style: 'margin:2px', onclick: function () { st = tpl('none'); sel = null; save(); draw(); drawPanel(); } }, L('پاک‌کردن', 'Clear'))));
    }
    draw(); drawPanel();
    return h('div', null, svg, h('div', { style: 'height:10px' }), panel, h('div', { class: 'hint' }, L('نقشه آفلاین ذخیره می‌شود. خروجی PNG/PDF در این نسخه نیست؛ JSON و SVG (متن) قابل اشتراک‌گذاری است.', 'The map is saved offline. PNG/PDF export is not in this version; JSON and SVG (text) can be shared.')));
  }
});

// ================= LEARNING CENTER =================
var TOP = [
  ['TCP/IP', L('مجموعهٔ پروتکل‌های اینترنت در چهار لایه: Link، Internet، Transport و Application. IP آدرس‌دهی و مسیریابی را انجام می‌دهد و TCP/UDP انتقال را.', 'The internet protocol suite in four layers: Link, Internet, Transport and Application. IP does addressing and routing; TCP/UDP do transport.')],
  ['OSI', L('مدل مرجع هفت‌لایه: فیزیکی، پیوند داده، شبکه، انتقال، نشست، ارائه، کاربرد. ابزاری برای فهم و عیب‌یابی لایه‌به‌لایه است.', 'A seven-layer reference model: physical, data link, network, transport, session, presentation, application. A tool for layer-by-layer troubleshooting.')],
  ['IPv4', L('آدرس ۳۲ بیتی (مثل 192.168.1.10). حدود ۴.۳ میلیارد آدرس دارد و به همین دلیل از NAT استفاده می‌شود.', '32-bit addresses (e.g. 192.168.1.10). About 4.3 billion exist, which is why NAT is widely used.')],
  ['IPv6', L('آدرس ۱۲۸ بیتی به‌صورت هگزادسیمال (2001:db8::1). فضای آدرس عملاً بی‌پایان و بدون نیاز به NAT.', '128-bit hexadecimal addresses (2001:db8::1). A practically unlimited space that needs no NAT.')],
  ['Subnetting', L('تقسیم یک شبکه به شبکه‌های کوچک‌تر با تغییر طول Prefix. در /24 تعداد ۲۵۴ میزبان قابل‌استفاده وجود دارد.', 'Splitting a network into smaller ones by changing the prefix length. A /24 has 254 usable hosts.')],
  ['DNS', L('سامانهٔ نام‌گذاری که نام دامنه را به IP تبدیل می‌کند. رکوردهای مهم: A، AAAA، CNAME، MX، NS، TXT.', 'The naming system that maps domain names to IPs. Key records: A, AAAA, CNAME, MX, NS, TXT.')],
  ['DHCP', L('پروتکل اعطای خودکار IP، Gateway و DNS به دستگاه‌ها (مراحل Discover، Offer، Request، Ack).', 'Automatically hands out IP, gateway and DNS to devices (Discover, Offer, Request, Ack).')],
  ['HTTP / TLS', L('HTTP پروتکل وب است؛ HTTPS همان HTTP روی TLS است که رمزگذاری و احراز هویت سرور را با گواهی فراهم می‌کند.', 'HTTP is the web protocol; HTTPS is HTTP over TLS, adding encryption and server authentication through certificates.')],
  ['TCP vs UDP', L('TCP اتصال‌گرا، مطمئن و مرتب است؛ UDP بدون اتصال و سریع‌تر است و برای صدا/تصویر و DNS مناسب است.', 'TCP is connection-oriented, reliable and ordered; UDP is connectionless and lighter, good for voice/video and DNS.')],
  ['ICMP', L('پروتکل پیام‌های کنترلی؛ ping و traceroute از آن استفاده می‌کنند. بسیاری از فایروال‌ها آن را می‌بندند.', 'The control-message protocol behind ping and traceroute. Many firewalls filter it.')],
  ['ARP', L('در شبکهٔ محلی IPv4، آدرس MAC مربوط به یک IP را پیدا می‌کند.', 'On a local IPv4 network it finds the MAC address that belongs to an IP.')],
  ['NAT', L('ترجمهٔ آدرس‌های خصوصی به یک آدرس عمومی؛ روتر خانگی شما همین کار را می‌کند.', 'Translates private addresses to a public one; your home router does this.')],
  ['VLAN', L('جداسازی منطقی شبکه روی یک سوئیچ فیزیکی با برچسب 802.1Q.', 'Logical network separation on one physical switch using 802.1Q tags.')],
  ['Wi-Fi', L('شبکهٔ بی‌سیم 802.11 در باندهای 2.4، 5 و 6 گیگاهرتز. 2.4GHz بُرد بیشتر و تداخل بیشتر دارد؛ 5GHz سریع‌تر و کم‌بُردتر است. WPA3 امن‌ترین گزینه است.', '802.11 wireless in 2.4, 5 and 6 GHz bands. 2.4 GHz has more range and more interference; 5 GHz is faster with less range. WPA3 is the strongest option.')],
  ['VPN', L('تونل رمزگذاری‌شده بین دستگاه و یک سرور؛ ترافیک شما از دید شبکهٔ محلی پنهان می‌شود، اما به ارائه‌دهندهٔ VPN اعتماد لازم است.', 'An encrypted tunnel between a device and a server; hides traffic from the local network, but you must trust the VPN provider.')],
  ['MTU / MSS', L('MTU بزرگ‌ترین اندازهٔ بسته (معمولاً 1500). MSS = MTU − 40 برای IPv4 TCP.', 'MTU is the largest packet size (typically 1500). MSS = MTU − 40 for IPv4 TCP.')],
  ['Routing', L('مسیر ایستا را مدیر تعریف می‌کند؛ OSPF داخل یک سازمان و BGP بین ISPها مسیر را یاد می‌گیرند.', 'Static routes are set by an admin; OSPF learns routes inside an organisation and BGP between ISPs.')]
];
var QZ = [
  [L('طول Prefix شبکهٔ 255.255.255.0 چیست؟', 'What prefix length is 255.255.255.0?'), ['/16', '/24', '/26', '/30'], 1],
  [L('تعداد میزبان قابل‌استفاده در /26 چند است؟', 'How many usable hosts in a /26?'), ['30', '62', '126', '64'], 1],
  [L('کدام آدرس خصوصی (RFC 1918) است؟', 'Which address is private (RFC 1918)?'), ['172.32.0.1', '192.169.1.1', '172.16.5.4', '100.10.0.1'], 2],
  [L('کدام پروتکل برای ping استفاده می‌شود؟', 'Which protocol does ping use?'), ['TCP', 'ICMP', 'ARP', 'DHCP'], 1],
  [L('پورت پیش‌فرض HTTPS؟', 'Default HTTPS port?'), ['80', '8080', '443', '22'], 2],
  [L('کدام رکورد DNS آدرس IPv6 می‌دهد؟', 'Which DNS record returns an IPv6 address?'), ['A', 'AAAA', 'MX', 'TXT'], 1],
  [L('DHCP چه چیزی را به‌صورت خودکار می‌دهد؟', 'What does DHCP provide automatically?'), [L('IP، Gateway و DNS', 'IP, gateway and DNS'), L('فقط رمز Wi-Fi', 'Only the Wi-Fi password'), L('گواهی TLS', 'TLS certificates'), L('مسیر BGP', 'BGP routes')], 0],
  [L('کدام پروتکل بدون اتصال است؟', 'Which protocol is connectionless?'), ['TCP', 'UDP', 'TLS', 'SSH'], 1],
  [L('MSS در IPv4 با MTU برابر 1500 چقدر است؟', 'MSS for IPv4 with MTU 1500?'), ['1500', '1480', '1460', '1440'], 2],
  [L('NAT چه می‌کند؟', 'What does NAT do?'), [L('رمزگذاری ترافیک', 'Encrypts traffic'), L('ترجمهٔ آدرس خصوصی به عمومی', 'Translates private to public addresses'), L('تقسیم VLAN', 'Splits VLANs'), L('تبدیل نام به IP', 'Maps names to IPs')], 1],
  [L('آدرس ::1 در IPv6 چیست؟', 'What is ::1 in IPv6?'), ['Link-local', 'Multicast', 'Loopback', 'Global'], 2],
  [L('در Wi-Fi کدام RSSI قوی‌تر است؟', 'Which Wi-Fi RSSI is stronger?'), ['-80 dBm', '-60 dBm', '-90 dBm', '-70 dBm'], 1]
];
reg('learn', {
  title: function () { return L('مرکز آموزش شبکه', 'Network Learning Center'); },
  render: function () {
    var tab = 'lessons', root = h('div'), body = h('div'), prog = store.get('learn', { read: {}, best: 0 });
    function lessons() { body.appendChild(h('div', { class: 'card' }, h('div', { class: 'prog' }, h('div', { style: 'width:' + Object.keys(prog.read).length / TOP.length * 100 + '%' })), h('div', { class: 'hint' }, L('پیشرفت: ', 'Progress: ') + Object.keys(prog.read).length + '/' + TOP.length))); TOP.forEach(function (t, i) { var d = h('p', { style: 'display:none;margin:6px 0' }, t[1]); body.appendChild(h('div', { class: 'card' }, h('button', { class: 'btn sec sm', style: 'width:100%;text-align:start', onclick: function () { d.style.display = d.style.display === 'none' ? 'block' : 'none'; prog.read[i] = 1; store.set('learn', prog); } }, (prog.read[i] ? '✓ ' : '') + t[0]), d)); }); }
    function quiz() {
      var i = 0, score = 0, box = h('div', { class: 'card' }); body.appendChild(box);
      (function q() { clear(box); if (i >= QZ.length) { prog.best = Math.max(prog.best, score); store.set('learn', prog); box.appendChild(h('h3', null, L('نتیجه: ', 'Score: ') + score + '/' + QZ.length)); box.appendChild(h('div', { class: 'hint' }, L('بهترین نتیجه: ', 'Best: ') + prog.best)); box.appendChild(h('button', { class: 'btn', onclick: function () { clear(body); quiz(); } }, L('شروع دوباره', 'Restart'))); return; }
        var it = QZ[i], answered = false; box.appendChild(h('div', { class: 'hint' }, (i + 1) + '/' + QZ.length)); box.appendChild(h('h3', null, it[0]));
        it[1].forEach(function (o, k) { var b = h('button', { class: 'qopt', onclick: function () { if (answered) return; answered = true; if (k === it[2]) { score++; b.className = 'qopt right'; } else { b.className = 'qopt wrong'; box.querySelectorAll('.qopt')[it[2]].className = 'qopt right'; } box.appendChild(h('button', { class: 'btn sm', style: 'margin-top:8px', onclick: function () { i++; q(); } }, L('بعدی', 'Next'))); } }, h('span', { class: 'ltr' }, o)); box.appendChild(b); }); })();
    }
    function cards() { var i = 0, flip = false, box = h('div', { class: 'card' }); body.appendChild(box); (function show() { clear(box); var t = TOP[i]; box.appendChild(h('div', { class: 'fcard', onclick: function () { flip = !flip; show(); } }, flip ? h('span', { style: 'font-weight:400;font-size:14px' }, t[1]) : t[0])); box.appendChild(h('div', { class: 'row sp' }, h('button', { class: 'btn sec sm', onclick: function () { i = (i + TOP.length - 1) % TOP.length; flip = false; show(); } }, '‹'), h('span', { class: 'hint' }, (i + 1) + '/' + TOP.length + ' · ' + L('برای برگرداندن لمس کنید', 'tap to flip')), h('button', { class: 'btn sec sm', onclick: function () { i = (i + 1) % TOP.length; flip = false; show(); } }, '›'))); })(); }
    function paint() { clear(root); root.appendChild(h('div', { class: 'tabs' }, [['lessons', L('درس‌ها', 'Lessons')], ['quiz', L('آزمون', 'Quiz')], ['cards', L('فلش‌کارت', 'Flashcards')]].map(function (t) { return h('button', { class: t[0] === tab ? 'on' : '', onclick: function () { tab = t[0]; paint(); } }, t[1]); }))); clear(body); root.appendChild(body); ({ lessons: lessons, quiz: quiz, cards: cards })[tab](); }
    paint(); return root;
  }
});

// ================= REPORTS =================
reg('reports', {
  title: function () { return L('گزارش‌ها و تاریخچه', 'Reports & History'); },
  render: function () {
    var all = getHistory(), priv = h('input', { type: 'checkbox' }), box = h('div'), kinds = {};
    all.forEach(function (e) { kinds[e.kind] = (kinds[e.kind] || 0) + 1; });
    var sp = getHistory('speed');
    var chart = sp.length > 1 ? h('div', { class: 'card' }, h('h3', null, L('روند سرعت (Mbps)', 'Speed trend (Mbps)')), lineChart([{ vals: sp.map(function (e) { return e.data.down; }), color: '#1565D8' }, { vals: sp.map(function (e) { return e.data.up; }), color: '#7357D8' }], { min: 0 }), h('div', { class: 'hint' }, L('آبی دانلود · بنفش آپلود', 'Blue download · purple upload'))) : null;
    var cmp = null;
    if (sp.length) { var g = {}; sp.forEach(function (e) { var k = e.data.conn || '?'; (g[k] = g[k] || []).push(e.data); }); cmp = h('div', { class: 'card' }, h('h3', null, L('مقایسه بر اساس نوع اتصال', 'Comparison by connection type')), Object.keys(g).map(function (k) { var a = g[k]; return kv(k + ' (' + a.length + ')', num('↓ ' + f1(a.reduce(function (s, x) { return s + x.down; }, 0) / a.length) + ' · ↑ ' + f1(a.reduce(function (s, x) { return s + x.up; }, 0) / a.length) + ' Mbps')); })); }
    function maskRow(d) { var c = JSON.parse(JSON.stringify(d)); if (priv.checked) { ['ip', 'ssid', 'host'].forEach(function (k) { if (c[k]) c[k] = '[hidden]'; }); } return c; }
    function build(fmt) {
      var rows = all.map(function (e) { return { time: ts(e.t), tool: e.kind, data: maskRow(e.data) }; }), dev = natSync('device'), info = natSync('info');
      if (fmt === 'json') return JSON.stringify({ app: 'NET MASTER BLUE ' + VERSION, generated: ts(), device: dev.error ? null : dev, connection: info.error ? null : connLabel(info), limitations: 'HTTP-based latency is not ICMP; scans are Android-throttled; results reflect only the moment tested.', results: rows }, null, 1);
      if (fmt === 'csv') return 'time,tool,data\n' + rows.map(function (r) { return [r.time, r.tool, '"' + JSON.stringify(r.data).replace(/"/g, '""') + '"'].join(','); }).join('\n');
      return ['NET MASTER BLUE ' + VERSION + ' — ' + L('گزارش شبکه', 'Network report'), ts(), (dev.error ? '' : dev.brand + ' ' + dev.model + ' · Android ' + dev.android), info.error ? '' : L('اتصال: ', 'Connection: ') + connLabel(info), '', L('محدودیت‌ها: تأخیر HTTP همان ICMP نیست؛ اسکن Wi-Fi توسط اندروید محدود می‌شود؛ نتایج فقط برای لحظهٔ آزمون معتبرند.', 'Limitations: HTTP latency is not ICMP; Wi-Fi scans are throttled by Android; results are valid only for the moment tested.'), ''].concat(rows.map(function (r) { return r.time + '  [' + r.tool + ']  ' + JSON.stringify(r.data); })).join('\n');
    }
    function exp(fmt) { if (!all.length) { toast(L('هنوز داده‌ای ثبت نشده', 'No data yet')); return; } shareText('NET MASTER BLUE report.' + fmt, build(fmt)); }
    var hist = h('div', { class: 'card' }, h('h3', null, L('تاریخچه', 'History')), Object.keys(kinds).map(function (k) { return kv(k, num(kinds[k])); }));
    if (!all.length) hist.appendChild(h('div', { class: 'hint' }, L('هنوز چیزی ثبت نشده است. هر ابزاری که اجرا کنید (اگر ذخیرهٔ تاریخچه روشن باشد) اینجا می‌آید.', 'Nothing yet. Tools you run appear here (if history is enabled).')));
    all.slice(-8).reverse().forEach(function (e) { hist.appendChild(h('div', { class: 'hint', style: 'margin-top:4px' }, ts(e.t) + ' · ' + e.kind + ' · ' + JSON.stringify(maskRow(e.data)).slice(0, 90))); });
    return h('div', null, chart, cmp, hist, h('div', { class: 'card' }, h('label', { class: 'row', style: 'margin-bottom:8px' }, priv, h('span', { class: 'ms8' }, L('حذف اطلاعات خصوصی (IP، نام شبکه) از خروجی', 'Hide private info (IP, network name) in exports'))),
      h('div', { class: 'row wrap' }, ['txt', 'csv', 'json'].map(function (f) { return h('button', { class: 'btn sm', style: 'margin:3px', onclick: function () { exp(f); } }, L('خروجی ', 'Export ') + f.toUpperCase()); }), h('button', { class: 'btn danger sm', style: 'margin:3px', onclick: function () { confirmBox(L('حذف تاریخچه', 'Delete history'), L('همهٔ تاریخچه پاک شود؟', 'Delete all history?'), L('حذف', 'Delete')).then(function (ok) { if (ok) { store.set('hist', []); go('reports', null, true); } }); } }, L('حذف تاریخچه', 'Delete history'))),
      h('div', { class: 'hint' }, L('خروجی PDF در این نسخه نیست. خروجی از طریق منوی اشتراک‌گذاری اندروید ارسال می‌شود.', 'PDF export is not in this version. Exports go through Android’s share sheet.'))));
  }
});

// ================= ROUTER CHECKLIST =================
var CHK = [
  [L('تغییر رمز پیش‌فرض پنل مدیریت روتر', 'Change the router admin default password')], [L('به‌روزرسانی Firmware روتر', 'Update router firmware')], [L('استفاده از WPA2-AES یا WPA3', 'Use WPA2-AES or WPA3')], [L('رمز Wi-Fi قوی (۱۲ نویسه یا بیشتر)', 'Strong Wi-Fi password (12+ characters)')],
  [L('غیرفعال‌کردن WPS در صورت عدم نیاز', 'Disable WPS if not needed')], [L('غیرفعال‌کردن Remote Administration', 'Disable remote administration')], [L('غیرفعال‌کردن UPnP در صورت عدم نیاز', 'Disable UPnP if not needed')], [L('استفاده از Guest Network برای مهمان‌ها', 'Use a guest network for visitors')],
  [L('بررسی تنظیمات DNS روتر', 'Review the router’s DNS settings')], [L('بررسی فهرست دستگاه‌های متصل و حذف ناشناس‌ها', 'Review connected devices and remove unknown ones')]
];
reg('checklist', {
  title: function () { return L('چک‌لیست امنیت روتر', 'Router Security Checklist'); },
  render: function () {
    var st = store.get('chk', {}), cnt = h('div', { class: 'hint' }), box = h('div', { class: 'card' });
    function upd() { var n = Object.keys(st).filter(function (k) { return st[k]; }).length; cnt.textContent = n + '/' + CHK.length; }
    CHK.forEach(function (c, i) { var cb = h('input', { type: 'checkbox', onchange: function (e) { st[i] = e.target.checked; store.set('chk', st); upd(); } }); cb.checked = !!st[i]; box.appendChild(h('label', { class: 'step', style: 'align-items:center' }, cb, h('span', { class: 'ms10' }, c[0]))); });
    upd(); return h('div', null, h('div', { class: 'card' }, h('div', { class: 'prog' }, h('div')), cnt, h('div', { class: 'hint' }, L('این چک‌لیست آموزشی است؛ مواردی را که خودتان در پنل روتر بررسی کرده‌اید علامت بزنید. برنامه نمی‌تواند تنظیمات روتر را بخواند.', 'Educational checklist: tick what you verified yourself in the router. The app cannot read router settings.'))), box);
  }
});

// ================= PROFILES =================
reg('profiles', {
  title: function () { return L('پروفایل‌های شبکه', 'Network Profiles'); },
  render: function (p) {
    var list = store.get('prof', []), box = h('div'), info = natSync('info'), w = natSync('wifi'), v4 = ipv4Of(info);
    var name = h('input', { type: 'text', value: (w && w.ssid) || '', placeholder: L('نام پروفایل', 'Profile name') }), loc = h('input', { type: 'text', placeholder: L('محل (دستی، اختیاری)', 'Place (manual, optional)') }), note = h('input', { type: 'text', placeholder: L('یادداشت روتر/ISP', 'Router / ISP notes') });
    function draw() {
      clear(box); if (!list.length) box.appendChild(h('div', { class: 'hint' }, L('پروفایلی ذخیره نشده است.', 'No profiles saved.')));
      list.forEach(function (pr, i) { box.appendChild(h('div', { class: 'card' }, h('div', { class: 'row sp' }, h('b', null, pr.name), h('button', { class: 'btn danger sm', onclick: function () { list.splice(i, 1); store.set('prof', list); draw(); } }, '×')), kv(L('نوع', 'Type'), pr.type), kv('IP', num(pr.ip || '—')), kv('Gateway', num(pr.gw || '—')), kv('DNS', num(pr.dns || '—')), pr.loc ? kv(L('محل', 'Place'), pr.loc) : null, pr.note ? kv(L('یادداشت', 'Notes'), pr.note) : null, kv(L('ثبت', 'Saved'), ts(pr.t)))); });
      if (list.length > 1) { var a = list[list.length - 2], b = list[list.length - 1]; box.appendChild(h('div', { class: 'card' }, h('h3', null, L('مقایسهٔ دو پروفایل آخر', 'Compare last two profiles')), ['type', 'ip', 'gw', 'dns'].map(function (k) { return kv(k, num((a[k] || '—') + '  ⇄  ' + (b[k] || '—')), chip(a[k] === b[k] ? '=' : '≠', a[k] === b[k] ? 'ok' : 'warn')); }))); }
    }
    var saveCard = h('div', { class: 'card' }, h('h3', null, L('ذخیرهٔ شبکهٔ فعلی', 'Save current network')), name, loc, note, h('button', { class: 'btn', onclick: function () {
      if (info.error) { toast(L('فقط در برنامهٔ اندروید', 'Android app only')); return; }
      list.push({ name: name.value || connLabel(info), type: connLabel(info), ip: v4 ? v4.ip + '/' + v4.prefix : '', gw: (info.gateways || [])[0] || '', dns: (info.dns || []).join(', '), loc: loc.value, note: note.value, t: Date.now() });
      store.set('prof', list); draw(); toast(L('ذخیره شد', 'Saved'));
    } }, L('ذخیره', 'Save')));
    draw();
    return h('div', null, saveCard, box, h('div', { class: 'hint' }, L('پروفایل‌ها فقط روی همین دستگاه ذخیره می‌شوند.', 'Profiles stay on this device only.')));
  }
});

// ================= SETTINGS =================
function toggle(label, key, extra) { var sw = h('span', { class: 'sw' + (S[key] ? ' on' : '') }); return h('div', { class: 'kv', style: 'align-items:center', onclick: function () { S[key] = !S[key]; sw.className = 'sw' + (S[key] ? ' on' : ''); saveSettings(); } }, h('span', null, label, extra ? h('div', { class: 'hint' }, extra) : null), sw); }
function choose(label, key, opts, after) { var sel = h('select', { onchange: function (e) { var v = e.target.value; S[key] = isNaN(+v) ? v : +v; saveSettings(); if (after) after(); } }, opts.map(function (o) { var op = h('option', { value: o[0] }, o[1]); if (String(S[key]) === String(o[0])) op.selected = true; return op; })); return h('div', null, h('label', { class: 'f' }, label), sel); }
reg('settings', {
  title: function () { return L('تنظیمات', 'Settings'); },
  render: function () {
    return h('div', null, h('div', { class: 'card' }, h('h3', null, L('عمومی', 'General')),
      choose(L('زبان', 'Language'), 'lang', [['fa', 'فارسی'], ['en', 'English']], function () { location.reload(); }),
      choose(L('تم', 'Theme'), 'theme', [['system', L('سیستم', 'System')], ['light', L('روشن', 'Light')], ['dark', L('تیره', 'Dark')], ['navy', 'Deep Navy']]),
      choose(L('اندازهٔ فونت', 'Font size'), 'font', [[90, L('کوچک', 'Small')], [100, L('معمولی', 'Normal')], [115, L('بزرگ', 'Large')]]), toggle(L('حالت اقتصادی (درخواست کمتر)', 'Economy mode (fewer requests)'), 'ecoMode')),
    h('div', { class: 'card' }, h('h3', null, L('تست سرعت', 'Speed test')), choose(L('سقف دانلود (MB)', 'Download cap (MB)'), 'dlMB', [[10, '10'], [25, '25'], [40, '40'], [100, '100']]), choose(L('سقف آپلود (MB)', 'Upload cap (MB)'), 'ulMB', [[5, '5'], [12, '12'], [25, '25']]), choose(L('مدت دانلود (ثانیه)', 'Download duration (s)'), 'dlSec', [[5, '5'], [8, '8'], [12, '12']]), h('div', { class: 'hint' }, L('مصرف تقریبی قبل از هر تست در صفحهٔ اصلی نشان داده می‌شود. سرور: Cloudflare.', 'Estimated usage is shown before each test on Home. Server: Cloudflare.'))),
    h('div', { class: 'card' }, h('h3', null, L('حریم خصوصی', 'Privacy')), toggle(L('ذخیرهٔ تاریخچه', 'Save history'), 'history'), toggle(L('ذخیرهٔ IP عمومی در نتایج', 'Store public IP in results'), 'saveIp'),
      h('div', { class: 'row wrap', style: 'margin-top:8px' }, h('button', { class: 'btn sec sm', style: 'margin:3px', onclick: function () { nat('settings', { kind: 'app' }); } }, L('مدیریت مجوزها', 'Manage permissions')), h('button', { class: 'btn danger sm', style: 'margin:3px', onclick: function () { confirmBox(L('حذف همهٔ داده‌ها', 'Delete all data'), L('تاریخچه، پروفایل‌ها، فهرست دستگاه‌ها و نقشه حذف می‌شوند.', 'History, profiles, inventory and the map will be deleted.'), L('حذف', 'Delete')).then(function (ok) { if (ok) { ['hist', 'prof', 'inv', 'topo', 'chk', 'learn'].forEach(function (k) { store.set(k, k === 'hist' || k === 'prof' ? [] : null); }); toast(L('حذف شد', 'Deleted')); } }); } }, L('حذف همهٔ داده‌ها', 'Delete all data')))),
    h('button', { class: 'btn sec', style: 'width:100%', onclick: function () { go('about'); } }, L('دربارهٔ برنامه و سیاست حریم خصوصی', 'About & privacy policy')));
  }
});

// ================= ABOUT =================
reg('about', {
  title: function () { return L('دربارهٔ برنامه', 'About'); },
  render: function () {
    return h('div', null, h('div', { class: 'card', style: 'text-align:center' }, h('div', { class: 'big' }, 'NET MASTER BLUE'), h('div', { class: 'hint' }, L('نت مستر — جعبه‌ابزار جامع شبکه', 'A complete network toolkit')), h('div', { style: 'margin:8px 0' }, chip('v' + VERSION, 'ok')),
      h('div', null, L('سازندگان: ', 'Developers: '), h('b', null, 'Hamid & Hamed Yarali')), h('div', { class: 'hint' }, 'حمید و حامد یارعلی')),
    h('div', { class: 'card' }, h('h3', null, L('حریم خصوصی', 'Privacy policy')), h('p', { class: 'hint' }, L('برنامه حساب کاربری، تبلیغ، ردیاب و تحلیل‌گر ندارد. تاریخچه، پروفایل‌ها و نقشه فقط روی دستگاه شما ذخیره می‌شوند. فقط وقتی ابزارهای «آنلاین» را اجرا می‌کنید (تست سرعت، DNS/DoH/DoT، IP عمومی، عیب‌یابی) درخواست به سرورهای عمومی (Cloudflare، Google، Quad9، example.com) یا مقصدی که خودتان وارد می‌کنید ارسال می‌شود. مجوز موقعیت مکانی فقط برای خواندن نام Wi-Fi و اسکن اندروید لازم است و موقعیت شما استفاده یا ذخیره نمی‌شود. ابزارهای شبکهٔ محلی و پورت فقط پس از تأیید شما و با نرخ محدود اجرا می‌شوند.', 'The app has no accounts, ads, trackers or analytics. History, profiles and maps stay on your device. Requests go to public servers (Cloudflare, Google, Quad9, example.com) or to targets you type, only when you run an “online” tool (speed test, DNS/DoH/DoT, public IP, diagnosis). The Location permission is needed only for Android to reveal the Wi-Fi name and scan results; your location is neither used nor stored. LAN and port tools run only after your confirmation and with limited rates.'))),
    h('div', { class: 'card' }, h('h3', null, L('محدودیت‌های این نسخه', 'Limitations of this version')), h('p', { class: 'hint' }, L('• تأخیر صفحهٔ اصلی با HTTPS سنجیده می‌شود (نه ICMP). • پینگ/Traceroute از ابزار ping سیستم استفاده می‌کنند و روی بعضی دستگاه‌ها ممکن است مسدود باشند. • پایش مصرف هر برنامه، گزارش PDF، خروجی PNG، VPN داخلی، DoH سفارشی و Resolverهای Quad9/OpenDNS در این نسخه نیست. • این برنامه برای شبکه‌های خودتان یا شبکه‌های مجاز ساخته شده است.', '• Home latency is measured over HTTPS (not ICMP). • Ping/Traceroute use the system ping tool and may be blocked on some devices. • Per-app usage, PDF reports, PNG export, built-in VPN, custom DoH, and Quad9/OpenDNS resolvers are not in this version. • Built for your own or authorised networks.'))),
    h('div', { class: 'card' }, h('h3', null, L('مجوزها و منابع', 'Licences')), h('p', { class: 'hint' }, 'Vazirmatn font — SIL Open Font License 1.1 (Saber Rastikerdar). Speed test & meta: Cloudflare. DoH: Cloudflare, Google.')));
  }
});
