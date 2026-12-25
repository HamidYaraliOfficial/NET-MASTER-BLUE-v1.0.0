// NET MASTER BLUE - core runtime (no framework)
export var VERSION = '1.0.0';

// ---------- storage (localStorage with in-memory fallback) ----------
var mem = {};
export var store = {
  get: function (k, d) { try { var v = localStorage.getItem('nm:' + k); if (v === null) return k in mem ? mem[k] : d; return JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
  set: function (k, v) { mem[k] = v; try { localStorage.setItem('nm:' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
};

// ---------- settings & i18n ----------
export var S = Object.assign({
  lang: /^fa/i.test(navigator.language || '') ? 'fa' : 'en', theme: 'system', font: 100,
  history: true, saveIp: true, dlMB: 40, ulMB: 12, ecoMode: false, dlSec: 8
}, store.get('set', {}));
export function saveSettings() { store.set('set', S); applyTheme(); }
export function L(fa, en) { return S.lang === 'fa' ? fa : en; }
export function applyTheme() {
  var t = S.theme;
  if (t === 'system') t = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  var r = document.documentElement;
  r.setAttribute('data-theme', t);
  r.setAttribute('lang', S.lang); r.setAttribute('dir', S.lang === 'fa' ? 'rtl' : 'ltr');
  r.style.fontSize = (14 * S.font / 100) + 'px';
  var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', '#071F42');
}

// ---------- DOM helper ----------
export function h(tag, attrs) {
  var el = document.createElement(tag);
  if (attrs) for (var k in attrs) {
    var v = attrs[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.setAttribute('style', v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
  return el;
}
function add(el, c) {
  if (c === null || c === undefined || c === false) return;
  if (Array.isArray(c)) { for (var i = 0; i < c.length; i++) add(el, c[i]); return; }
  el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
}
var NS = 'http://www.w3.org/2000/svg';
export function sv(tag, attrs) {
  var el = document.createElementNS(NS, tag);
  if (attrs) for (var k in attrs) { if (attrs[k] !== null && attrs[k] !== undefined) el.setAttribute(k, attrs[k]); }
  for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c === null || c === undefined) continue; (Array.isArray(c) ? c : [c]).forEach(function (x) { el.appendChild(x.nodeType ? x : document.createTextNode(String(x))); }); }
  return el;
}
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
export function num(v) { return h('span', { class: 'num' }, v); }
export function kv(k, v, chip) { return h('div', { class: 'kv' }, h('span', { class: 'k' }, k), h('span', { class: 'vv' }, v, chip || null)); }
export function chip(txt, kind) { return h('span', { class: 'chip ' + (kind || '') }, txt); }
export function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
export function f1(x) { return x == null || isNaN(x) ? '—' : (Math.round(x * 10) / 10).toFixed(1); }
export function f2(x) { return x == null || isNaN(x) ? '—' : (Math.round(x * 100) / 100).toFixed(2); }
export function bytesFmt(b) { if (b == null || b < 0) return '—'; var u = ['B', 'KB', 'MB', 'GB', 'TB'], i = 0; while (b >= 1024 && i < 4) { b /= 1024; i++; } return (i ? b.toFixed(b >= 100 ? 0 : 1) : b) + ' ' + u[i]; }
export function ts(t) { var d = new Date(t || Date.now()); var p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }

// ---------- native bridge ----------
var cbs = {}, seq = 0;
export var hasNative = function () { return !!window.NMNative; };
export function nat(op, args, ms) {
  return new Promise(function (res) {
    if (!window.NMNative) { res({ error: 'no-native' }); return; }
    var id = 'c' + (++seq), timer = setTimeout(function () { if (cbs[id]) { delete cbs[id]; res({ error: 'timeout' }); } }, ms || 30000);
    cbs[id] = function (r) { clearTimeout(timer); res(r); };
    try { window.NMNative.call(op, JSON.stringify(args || {}), id); } catch (e) { clearTimeout(timer); delete cbs[id]; res({ error: 'bridge', message: String(e) }); }
  });
}
export function natSync(op, args) {
  try { return window.NMNative ? JSON.parse(window.NMNative.sync(op, JSON.stringify(args || {}))) : { error: 'no-native' }; } catch (e) { return { error: 'bridge' }; }
}
var permWaiters = [];
export function askLocation() { return new Promise(function (r) { permWaiters.push(r); nat('reqPerm'); }); }

// ---------- history ----------
export function addHistory(kind, data) {
  if (!S.history) return;
  var hs = store.get('hist', []);
  hs.push({ t: Date.now(), kind: kind, data: data });
  if (hs.length > 400) hs = hs.slice(-400);
  store.set('hist', hs);
}
export function getHistory(kind) { var hs = store.get('hist', []); return kind ? hs.filter(function (x) { return x.kind === kind; }) : hs; }

// ---------- UI: toast, modal, share ----------
export function toast(msg) {
  var t = h('div', { class: 'toast' }, msg); document.body.appendChild(t);
  setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2200);
}
var modals = [];
export function modal(content) {
  var m = h('div', { class: 'modal', onclick: function (e) { if (e.target === m) close(); } }, h('div', { class: 'box' }, content));
  function close() { var i = modals.indexOf(m); if (i >= 0) modals.splice(i, 1); if (m.parentNode) m.parentNode.removeChild(m); if (m._done) m._done(); }
  m.close = close; modals.push(m); document.body.appendChild(m); return m;
}
export function confirmBox(title, body, okLabel) {
  return new Promise(function (res) {
    var m; var fin = false;
    function done(v) { if (!fin) { fin = true; res(v); } m.close(); }
    m = modal([h('h3', null, title), h('p', null, body), h('div', { class: 'row sp' },
      h('button', { class: 'btn sec', onclick: function () { done(false); } }, L('انصراف', 'Cancel')),
      h('button', { class: 'btn', onclick: function () { done(true); } }, okLabel || L('تأیید', 'Confirm')))]);
    m._done = function () { if (!fin) { fin = true; res(false); } };
  });
}
export function showText(title, text) {
  var m = modal([h('h3', null, title), h('textarea', { rows: 10, readonly: true }, text), h('button', { class: 'btn', onclick: function () { m.close(); } }, L('بستن', 'Close'))]);
}
export function shareText(title, text) {
  if (hasNative()) nat('share', { title: title, text: text }); else showText(title, text);
}
export function copyText(text) { if (hasNative()) { nat('copy', { text: text }); toast(L('کپی شد', 'Copied')); } else showText('Copy', text); }
export function closeTopModal() { if (modals.length) { modals[modals.length - 1].close(); return true; } return false; }

// ---------- router ----------
var routes = {}, stack = [], cleanups = [], viewEl, titleEl, current = null;
export function reg(name, def) { routes[name] = def; }
export function onLeave(fn) { cleanups.push(fn); }
function runCleanups() { var c = cleanups; cleanups = []; c.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } }); }
export function go(name, params, replace) {
  if (!routes[name]) return;
  runCleanups();
  if (replace) stack.pop();
  if (!replace && current && current.name === name && !params) { /* re-render */ stack.pop(); }
  current = { name: name, params: params || {} }; stack.push(current);
  render();
}
export function rerender() { runCleanups(); render(); }
var TABS = { home: 1, wifi: 1, tools: 1, monitor: 1 };
function render() {
  var r = routes[current.name];
  clear(viewEl); viewEl.scrollTop = 0;
  titleEl.textContent = typeof r.title === 'function' ? r.title() : r.title;
  var node; try { node = r.render(current.params, viewEl); } catch (e) { node = h('div', { class: 'card' }, 'Error: ' + e.message); }
  if (node) viewEl.appendChild(node);
  var navs = document.querySelectorAll('nav.bar button');
  Array.prototype.forEach.call(navs, function (b) { b.className = b.getAttribute('data-r') === current.name ? 'on' : ''; });
  document.getElementById('back-ic').style.visibility = stack.length > 1 && !TABS[current.name] ? 'visible' : 'hidden';
  document.getElementById('info-ic').style.display = stack.length > 1 && !TABS[current.name] ? 'none' : 'flex';
}
export function back() {
  if (closeTopModal()) return 'menu';
  if (stack.length > 1 && !TABS[current.name]) { runCleanups(); stack.pop(); current = stack[stack.length - 1]; render(); return 'menu'; }
  if (current && current.name !== 'home') { go('home', null); stack = [current]; return 'menu'; }
  return 'exit';
}

// ---------- icons (24px stroke) ----------
var IC = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6', chart: 'M4 4v16h16M7 15l4-5 3 3 5-7', wifi: 'M2 9a15 15 0 0 1 20 0M5 12.5a10.5 10.5 0 0 1 14 0M8.5 16a5.5 5.5 0 0 1 7 0M12 19.5h.01',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-2-4-2 .6-1.5-1L15 4h-4l-.5 2.6-1.5 1L7 7l-2 4 2 1v2l-2 1 2 4 2-.6 1.5 1L11 20h4l.5-2.6 1.5-1 2 .6 2-4-2-1z',
  info: 'M12 8h.01M11 12h1v5h1M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0', back: 'M15 5l-7 7 7 7', ping: 'M3 12h4l3-8 4 16 3-8h4', dns: 'M4 6h16v4H4zM4 14h16v4H4zM8 8h.01M8 16h.01', route: 'M5 5a2 2 0 1 0 0 .01M19 19a2 2 0 1 0 0 .01M7 5h6a4 4 0 0 1 0 8h-2a4 4 0 0 0 0 8h6',
  calc: 'M6 3h12v18H6zM9 7h6M9 11h2M13 11h2M9 15h2M13 15h2', lan: 'M12 3v6M5 21v-5h14v5M12 9H5v7M12 9h7v7M3 21h4M10 21h4M17 21h4', port: 'M5 8h14v8H5zM8 8V5M12 8V5M16 8V5', diag: 'M9 3h6v4l5 9a3 3 0 0 1-3 5H7a3 3 0 0 1-3-5l5-9z',
  tls: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', priv: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', topo: 'M12 3a2 2 0 1 0 0 .01M5 20a2 2 0 1 0 0 .01M19 20a2 2 0 1 0 0 .01M12 7v5M12 12l-6 6M12 12l6 6',
  learn: 'M3 7l9-4 9 4-9 4zM7 10v5c0 1.5 2.5 3 5 3s5-1.5 5-3v-5', report: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6', check: 'M4 12l5 5L20 6', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  speed: 'M4 18a9 9 0 1 1 16 0M12 18l4-6', share: 'M12 3v12M8 7l4-4 4 4M5 13v8h14v-8', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', plus: 'M12 5v14M5 12h14', globe: 'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', clock: 'M12 7v5l3 2M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0'
};
export function icon(n) { return sv('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, sv('path', { d: IC[n] || IC.info })); }

// ---------- charts ----------
export function spark(vals, color, w, hgt) {
  w = w || 120; hgt = hgt || 34;
  var s = sv('svg', { viewBox: '0 0 ' + w + ' ' + hgt, preserveAspectRatio: 'none', class: 'sp' });
  if (!vals || vals.length < 2) return s;
  var mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals), rg = (mx - mn) || 1, p = [];
  vals.forEach(function (v, i) { p.push((i / (vals.length - 1) * w).toFixed(1) + ',' + (hgt - 3 - (v - mn) / rg * (hgt - 8)).toFixed(1)); });
  s.appendChild(sv('polyline', { points: p.join(' '), fill: 'none', stroke: color || '#42A5F5', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }));
  return s;
}
// line chart; series=[{vals,color,name}], opts {min,max,unit}
export function lineChart(series, opts) {
  opts = opts || {}; var W = 320, H = 150, pl = 34, pb = 16, pt = 8, pr = 6;
  var all = []; series.forEach(function (s) { s.vals.forEach(function (v) { if (v != null) all.push(v); }); });
  var mn = opts.min != null ? opts.min : (all.length ? Math.min.apply(null, all) : 0), mx = opts.max != null ? opts.max : (all.length ? Math.max.apply(null, all) : 1);
  if (mx === mn) mx = mn + 1;
  var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;direction:ltr' });
  for (var i = 0; i <= 3; i++) {
    var y = pt + (H - pt - pb) * i / 3, val = mx - (mx - mn) * i / 3;
    svg.appendChild(sv('line', { x1: pl, x2: W - pr, y1: y, y2: y, stroke: 'currentColor', 'stroke-opacity': '.12' }));
    svg.appendChild(sv('text', { x: pl - 4, y: y + 3, 'text-anchor': 'end', 'font-size': '9', fill: 'currentColor', 'fill-opacity': '.6' }, (mx - mn) >= 6 ? Math.round(val) : Math.round(val * 10) / 10));
  }
  series.forEach(function (s) {
    var n = s.vals.length; if (n < 2) return; var pts = [];
    s.vals.forEach(function (v, k) { if (v == null) return; pts.push((pl + k / (n - 1) * (W - pl - pr)).toFixed(1) + ',' + (pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb)).toFixed(1)); });
    svg.appendChild(sv('polyline', { points: pts.join(' '), fill: 'none', stroke: s.color || '#1565D8', 'stroke-width': '2', 'stroke-linejoin': 'round' }));
  });
  return svg;
}
export function barChart(items, unit) { // [{label,value,color}]
  var W = 320, bh = 22, H = items.length * (bh + 8) + 4, mx = Math.max.apply(null, items.map(function (i) { return i.value || 0; }).concat([1]));
  var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;direction:ltr' });
  items.forEach(function (it, i) {
    var y = 4 + i * (bh + 8), w = (W - 120) * (it.value || 0) / mx;
    svg.appendChild(sv('text', { x: 0, y: y + 15, 'font-size': '11', fill: 'currentColor' }, it.label));
    svg.appendChild(sv('rect', { x: 90, y: y, width: Math.max(2, w), height: bh, rx: 6, fill: it.color || '#2979FF' }));
    svg.appendChild(sv('text', { x: 94 + w, y: y + 15, 'font-size': '11', fill: 'currentColor' }, it.value == null ? '—' : Math.round(it.value * 10) / 10 + (unit || '')));
  });
  return svg;
}

// ---------- shell ----------
export function mountShell(initial) {
  var app = document.getElementById('app'); clear(app);
  titleEl = h('h1', null, '');
  var backBtn = h('button', { class: 'rbtn', id: 'back-ic', onclick: function () { back(); }, 'aria-label': 'Back' }, h('span', { class: 'flip' }, icon('back')));
  var infoBtn = h('button', { class: 'rbtn', id: 'info-ic', onclick: function () { go('netinfo'); }, 'aria-label': 'Network info' }, icon('info'));
  var left = h('div', { style: 'position:relative;width:40px;height:40px' }, backBtn, infoBtn);
  backBtn.style.position = 'absolute'; infoBtn.style.position = 'absolute';
  var gear = h('button', { class: 'rbtn', onclick: function () { go('settings'); }, 'aria-label': 'Settings' }, icon('gear'));
  viewEl = h('div', { id: 'view' });
  var nav = h('nav', { class: 'bar' }, [['home', 'home'], ['wifi', 'wifi'], ['tools', 'grid'], ['monitor', 'chart']].map(function (x) {
    return h('button', { 'data-r': x[0], onclick: function () { stack = []; go(x[0]); }, 'aria-label': x[0] }, icon(x[1]));
  }));
  app.appendChild(h('header', { class: 'top' }, left, titleEl, gear)); app.appendChild(viewEl); app.appendChild(nav);
  go(initial || 'home');
}

window.__ic = {
  cb: function (id, json) { var f = cbs[id]; if (f) { delete cbs[id]; try { f(JSON.parse(json)); } catch (e) { f({ error: 'parse' }); } } },
  back: function () { return back(); },
  onPerm: function (ok) { var w = permWaiters; permWaiters = []; w.forEach(function (r) { r(ok); }); },
  pause: function () { (window.__ic.pauseHooks || []).forEach(function (f) { try { f(); } catch (e) { /* ignore */ } }); store.set('set', S); },
  resume: function () { },
  pauseHooks: []
};
document.addEventListener('visibilitychange', function () { if (document.hidden) window.__ic.pause(); });
window.addEventListener('pagehide', function () { window.__ic.pause(); });
