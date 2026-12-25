/* ES5 only. Loads before app.js: polyfills + visible loading/diagnostic screen for old WebViews. */
(function () {
  var w = window, d = document, stage = 'boot.js', done = false, errs = [];
  function P(o, n, f) { if (!o[n]) { try { Object.defineProperty(o, n, { value: f, writable: true, configurable: true }); } catch (e) { o[n] = f; } } }
  if (!w.globalThis) w.globalThis = w;
  P(Array.prototype, 'flat', function (dep) { dep = dep === undefined ? 1 : dep; var r = []; (function f(a, k) { for (var i = 0; i < a.length; i++) { if (Array.isArray(a[i]) && k > 0) f(a[i], k - 1); else r.push(a[i]); } })(this, dep); return r; });
  P(Array.prototype, 'flatMap', function (fn, t) { return Array.prototype.map.call(this, fn, t).flat(1); });
  P(Array.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; });
  P(String.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this.charAt(i); });
  P(Object, 'fromEntries', function (it) { var o = {}; for (var e of it) o[e[0]] = e[1]; return o; });
  P(String.prototype, 'replaceAll', function (a, b) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(b); });
  P(Promise, 'allSettled', function (ps) { return Promise.all(Array.prototype.map.call(ps, function (p) { return Promise.resolve(p).then(function (v) { return { status: 'fulfilled', value: v }; }, function (r) { return { status: 'rejected', reason: r }; }); })); });
  P(Element.prototype, 'replaceChildren', function () { while (this.firstChild) this.removeChild(this.firstChild); for (var i = 0; i < arguments.length; i++) this.append(arguments[i]); });
  if (!w.WeakRef) w.WeakRef = function (t) { this._t = t; }, w.WeakRef.prototype.deref = function () { return this._t; };
  if (!w.FinalizationRegistry) w.FinalizationRegistry = function () {}, w.FinalizationRegistry.prototype.register = function () {}, w.FinalizationRegistry.prototype.unregister = function () {};
  if (!Math.trunc) Math.trunc = function (x) { return x < 0 ? Math.ceil(x) : Math.floor(x); };

  function chromeVer() { var m = /Chrome\/(\d+)/.exec(navigator.userAgent); return m ? m[1] : '?'; }
  function report(title) {
    var el = d.getElementById('boot-diag'), msg = d.getElementById('boot-msg'); if (!el) return;
    d.getElementById('boot').className = 'failed';
    if (msg) msg.textContent = title;
    el.textContent = 'Stage: ' + stage + '\nChrome/WebView: ' + chromeVer() + '\nScreen: ' + w.innerWidth + 'x' + w.innerHeight + ' @' + (w.devicePixelRatio || 1) + '\nUA: ' + navigator.userAgent + '\n' + errs.join('\n') + '\n\nلطفاً از این صفحه اسکرین‌شات بگیرید. / Please send a screenshot of this screen.';
  }
  w.__boot = { stage: function (s) { stage = s; }, done: function () { done = true; var b = d.getElementById('boot'); if (b && b.parentNode) b.parentNode.removeChild(b); } };
  w.addEventListener('error', function (e) { errs.push('Error: ' + (e.message || 'script error') + (e.filename ? ' @' + String(e.filename).split('/').pop() + ':' + e.lineno : '')); if (!done) report('Startup error'); });
  w.addEventListener('unhandledrejection', function (e) { errs.push('Promise: ' + (e.reason && e.reason.message || e.reason)); });
  setTimeout(function () { if (!done) { errs.push('Timeout: app did not finish starting in 12 s'); report('Still loading…'); } }, 12000);
})();
