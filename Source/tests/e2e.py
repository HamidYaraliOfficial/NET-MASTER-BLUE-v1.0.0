"""End-to-end tests in Chromium (Playwright) against the bundled web app served from the virtual origin
https://appassets.androidplatform.net/ (same origin the Android shell uses). The Android bridge is simulated by stub-native.js.
Run:  python3 tests/e2e.py
"""
import json, os, re, sys, mimetypes
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
WWW = os.path.join(HERE, '..', 'android/app/src/main/assets/www')
STUB = open(os.path.join(HERE, 'stub-native.js')).read()
ORIGIN = 'appassets.androidplatform.net'
ALLOWED_EXT = {'speed.cloudflare.com', 'cloudflare-dns.com', 'dns.google'}
MOBILE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
failures, passed = [], 0

def wait_js(pg, expr, timeout=10000):
    """Poll a JS expression via CDP evaluate (wait_for_function uses eval, which the page CSP rightly blocks)."""
    import time
    end = time.time() + timeout / 1000
    while time.time() < end:
        if pg.evaluate(expr): return True
        pg.wait_for_timeout(100)
    raise AssertionError('timeout waiting for: ' + expr)


def check(cond, msg):
    global passed
    if cond: passed += 1; print('  ok -', msg)
    else: failures.append(msg); print('  FAIL -', msg)

def setup(ctx, lang, native=True, old=False, break_app=False, seen=None):
    scripts = []
    scripts.append("try{if(!localStorage.getItem('nm:set'))localStorage.setItem('nm:set', JSON.stringify({lang:'%s',theme:'light'}))}catch(e){}" % lang)
    if native: scripts.append(STUB)
    if old:
        scripts.append("""['flat','flatMap','at'].forEach(function(k){try{delete Array.prototype[k]}catch(e){}});try{delete String.prototype.replaceAll;delete String.prototype.at;delete Object.fromEntries;delete Promise.allSettled;delete Element.prototype.replaceChildren;delete window.WeakRef;delete window.FinalizationRegistry;delete window.globalThis}catch(e){}""")
    for s in scripts: ctx.add_init_script(s)
    def app(route):
        u = urlparse(route.request.url); path = u.path if u.path not in ('', '/') else '/index.html'
        f = os.path.normpath(os.path.join(WWW, path.lstrip('/')))
        if seen is not None: seen.append(u.hostname)
        if not f.startswith(os.path.normpath(WWW)) or not os.path.exists(f): return route.fulfill(status=404, body='')
        body = open(f, 'rb').read()
        if break_app and path == '/app.js': body = b'throw new Error("deliberate test failure");'
        ct = {'.js': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2'}.get(os.path.splitext(f)[1], 'application/octet-stream')
        route.fulfill(status=200, body=body, headers={'content-type': ct})
    def ext(route):
        u = urlparse(route.request.url); seen is not None and seen.append(u.hostname)
        cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
        if route.request.method == 'OPTIONS': return route.fulfill(status=204, headers=cors)
        if '__down' in u.path:
            n = int(re.search(r'bytes=(\d+)', u.query).group(1)); return route.fulfill(status=200, body=b'\0' * min(n, 1_000_000), headers=cors)
        if '__up' in u.path: return route.fulfill(status=200, body='ok', headers=cors)
        if u.path.endswith('/meta'): return route.fulfill(status=200, headers={**cors, 'content-type': 'application/json'}, body=json.dumps({'clientIp': '203.0.113.7', 'asn': 64500, 'asOrganization': 'Example ISP', 'colo': 'FRA', 'country': 'DE', 'city': 'Frankfurt'}))
        q = re.search(r'name=([^&]+)', u.query); name = q.group(1) if q else 'x'
        nx = 'nope' in name
        return route.fulfill(status=200, headers={**cors, 'content-type': 'application/dns-json'}, body=json.dumps({'Status': 3 if nx else 0, 'Answer': [] if nx else [{'name': name, 'type': 1, 'TTL': 300, 'data': '93.184.216.34'}]}))
    ctx.route('https://%s/**' % ORIGIN, app)
    for h in ALLOWED_EXT: ctx.route('https://%s/**' % h, ext)
    ctx.route(re.compile(r'^https?://(?!%s|%s)' % (ORIGIN, '|'.join(re.escape(h) for h in ALLOWED_EXT))), lambda r: (seen is not None and seen.append('BLOCKED:' + urlparse(r.request.url).hostname), r.abort())[1])

def run_viewport(pw, vp, lang, old=False):
    label = f"{vp[0]}x{vp[1]} {lang}{' old-engine' if old else ''}"
    print(f'[{label}]')
    br = pw.chromium.launch(); seen = []
    ctx = br.new_context(viewport={'width': vp[0], 'height': vp[1]}, user_agent=MOBILE_UA, has_touch=True, is_mobile=True, device_scale_factor=2)
    setup(ctx, lang, old=old, seen=seen); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto(f'https://{ORIGIN}/index.html'); pg.wait_for_selector('nav.bar', timeout=8000); pg.wait_for_timeout(300)
    check(pg.query_selector('#boot') is None, 'boot overlay removed after start')
    check(pg.evaluate('document.documentElement.dir') == ('rtl' if lang == 'fa' else 'ltr'), 'document direction matches language')
    check(pg.evaluate('window.__ic.back()') == 'exit', 'Back on Home returns "exit"')
    # open every tool and come back
    pg.click('nav.bar button[data-r=tools]'); n = len(pg.query_selector_all('.tool')); check(n >= 15, f'tools grid has {n} entries')
    for i in range(n):
        pg.click('nav.bar button[data-r=tools]'); pg.wait_for_timeout(40)
        btn = pg.query_selector_all('.tool')[i]; nm = btn.inner_text().strip().replace('\n', ' '); btn.click(); pg.wait_for_timeout(120)
        ok = pg.evaluate("document.getElementById('view').children.length>0")
        overflow = pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1 && document.getElementById('view').scrollWidth<=window.innerWidth+1")
        check(ok and overflow, f'tool "{nm}" renders without horizontal overflow')
    # nav bar must not overlap header
    check(pg.evaluate("(function(){var n=document.querySelector('nav.bar').getBoundingClientRect(),h=document.querySelector('header.top').getBoundingClientRect();return n.top>h.bottom && n.right<=innerWidth+1 && n.left>=-1})()"), 'bottom bar and header do not overlap, inside screen')
    # functional flows
    pg.click('nav.bar button[data-r=home]'); pg.wait_for_timeout(100)
    pg.click('.btn >> nth=0'); wait_js(pg, "document.querySelector('.btn.danger')===null && /Mbps/.test(document.body.innerText)", 30000); pg.wait_for_timeout(1500)
    wait_js(pg, "!document.querySelector('.btn.danger')", 40000)
    hist = pg.evaluate("JSON.parse(localStorage.getItem('nm:hist')||'[]').filter(function(e){return e.kind==='speed'}).length")
    check(hist == 1, 'speed test completed and result saved to localStorage')
    pg.evaluate("window.__ic.pause()")
    for route, sel in [('wifi', 'table.t'), ('monitor', '.card')]:
        pg.click(f'nav.bar button[data-r={route}]'); pg.wait_for_timeout(200)
        if route == 'wifi': pg.click('.card .btn >> text=/Scan|اسکن/'); pg.wait_for_selector('table.t', timeout=5000)
        check(pg.query_selector(sel) is not None, f'{route} page works')
        if route == 'wifi': check(pg.evaluate("document.querySelectorAll('svg polygon').length")>=5, 'channel graph draws access-point curves')
    check(not errs, 'no JS/console errors' + (': ' + '; '.join(errs[:3]) if errs else ''))
    bad = [h for h in seen if h and (h.startswith('BLOCKED:') )]
    check(not bad, 'no requests outside the allowed hosts' + (str(bad[:3]) if bad else ''))
    ext = set(h for h in seen if h and h != ORIGIN and not h.startswith('BLOCKED:'))
    check(ext <= ALLOWED_EXT, f'external hosts contacted only: {sorted(ext)}')
    br.close()

def specific_flows(pw):
    print('[tool flows]')
    br = pw.chromium.launch(); ctx = br.new_context(viewport={'width': 393, 'height': 851}, user_agent=MOBILE_UA, has_touch=True, is_mobile=True)
    setup(ctx, 'en'); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'https://{ORIGIN}/index.html'); pg.wait_for_selector('nav.bar')
    def open_tool(name):
        pg.click('nav.bar button[data-r=tools]'); pg.click(f'.tool:has-text("{name}")'); pg.wait_for_timeout(150)
    open_tool('IP & Subnet'); inp = pg.query_selector('input[type=text]'); inp.fill('192.168.1.77/26'); pg.wait_for_timeout(100)
    txt = pg.inner_text('#view'); check('192.168.1.64/26' in txt and '192.168.1.127' in txt and '62 / 64' not in txt, 'IPv4 calculator output correct for 192.168.1.77/26')
    pg.click('.tabs button:has-text("VLSM")'); pg.wait_for_timeout(100); check('192.168.10.0/25' in pg.inner_text('#view') and '192.168.10.224/30' in pg.inner_text('#view'), 'VLSM table shown')
    pg.click('.tabs button:has-text("IPv6")'); pg.wait_for_timeout(100); check('2001:db8:abcd:12::/64' in pg.inner_text('#view'), 'IPv6 prefix calc')
    open_tool('DNS'); pg.click('button:has-text("Lookup") >> nth=-1'); pg.wait_for_selector('table.t', timeout=5000); check('93.184.216.34' in pg.inner_text('#view'), 'DNS-over-HTTPS lookup renders answer')
    pg.fill('input[type=text] >> nth=0', 'nope.invalid'); pg.click('button:has-text("Lookup") >> nth=-1'); pg.wait_for_timeout(400); check('NXDOMAIN' in pg.inner_text('#view'), 'NXDOMAIN explained')
    open_tool('Ping'); pg.fill('input[type=number] >> nth=0', '3'); pg.fill('input[type=number] >> nth=2', '0.2'); pg.click('button:has-text("Start") >> nth=0'); wait_js(pg, "/Sent/.test(document.body.innerText) && /3 \\/ 3 \\/ 0/.test(document.body.innerText)", 10000); check(True, 'ping runs 3 probes and shows stats')
    open_tool('Traceroute'); pg.click('button:has-text("Start")'); wait_js(pg, "document.querySelectorAll('table.t tr').length>=7", 20000); pg.wait_for_timeout(500)
    tx = pg.inner_text('#view'); check('172.16.9.5' in tx and 'reached' in tx.lower(), 'traceroute lists hops and reaches destination'); check('*' in tx, 'silent hop shown as *')
    open_tool('Port Check'); pg.click('button:has-text("Check")'); pg.wait_for_timeout(300); check(not pg.query_selector('.card .kv >> text=Open'), 'port check refuses without authorization checkbox')
    pg.check('#pauth'); pg.click('button:has-text("Check")'); pg.wait_for_timeout(1200); check('Connected' in pg.inner_text('#view'), 'port check works after authorization')
    open_tool('TLS'); pg.click('button:has-text("Inspect")'); pg.wait_for_selector('text=TLSv1.3', timeout=5000); check(True, 'TLS inspector shows protocol and chain')
    open_tool('Smart Diagnosis'); pg.click('button:has-text("Run diagnosis")'); pg.wait_for_selector('text=Findings', timeout=20000); check('No problem was found' in pg.inner_text('#view'), 'diagnosis completes with findings')
    open_tool('LAN'); pg.click('.tabs button:has-text("mDNS")'); pg.check('#lauth'); pg.click('button:has-text("Start discovery")'); pg.wait_for_selector('text=HP LaserJet', timeout=5000); check(True, 'mDNS discovery lists services')
    open_tool('Topology'); pg.wait_for_selector('svg.topo'); n0 = len(pg.query_selector_all('svg.topo g')); pg.click('button:has-text("+ Server")'); check(len(pg.query_selector_all('svg.topo g')) == n0 + 1, 'topology: add device')
    open_tool('Learning'); pg.click('.tabs button:has-text("Quiz")'); pg.click('.qopt >> nth=1'); check(pg.query_selector('.qopt.right') is not None, 'quiz marks the right answer')
    pg.click('nav.bar button[data-r=home]'); pg.click('header .rbtn >> nth=-1'); pg.select_option('select >> nth=0', 'fa'); pg.wait_for_timeout(600)
    check(pg.evaluate('document.documentElement.dir') == 'rtl', 'language switch to Persian reloads in RTL')
    check(not errs, 'no JS errors in flows' + (': ' + '; '.join(errs[:3]) if errs else ''))
    br.close()

def error_screen(pw):
    print('[boot error screen]')
    br = pw.chromium.launch(); ctx = br.new_context(viewport={'width': 851, 'height': 393}, user_agent=MOBILE_UA)
    setup(ctx, 'en', break_app=True); pg = ctx.new_page(); pg.goto(f'https://{ORIGIN}/index.html'); pg.wait_for_timeout(1200)
    t = pg.inner_text('#boot-diag') if pg.query_selector('#boot-diag') else ''
    check('deliberate test failure' in t and 'Chrome/WebView' in t and 'Screen:' in t, 'boot.js prints error text, WebView version and screen size when app.js breaks')
    br.close()

def no_native(pw):
    print('[browser without Android bridge]')
    br = pw.chromium.launch(); ctx = br.new_context(viewport={'width': 393, 'height': 851}); setup(ctx, 'en', native=False); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'https://{ORIGIN}/index.html'); pg.wait_for_selector('nav.bar'); pg.click('nav.bar button[data-r=wifi]'); pg.wait_for_timeout(200)
    check('only works inside the installed app' in pg.inner_text('#view'), 'native-only tools explain themselves instead of faking data'); check(not errs, 'no JS errors without bridge'); br.close()

with sync_playwright() as pw:
    for vp in [(851, 393), (640, 360), (393, 851)]:
        for lang in ['fa', 'en']: run_viewport(pw, vp, lang)
    run_viewport(pw, (393, 851), 'fa', old=True)
    specific_flows(pw); error_screen(pw); no_native(pw)
print(f'\n{passed} checks passed, {len(failures)} failed')
for f in failures: print(' -', f)
sys.exit(1 if failures else 0)
