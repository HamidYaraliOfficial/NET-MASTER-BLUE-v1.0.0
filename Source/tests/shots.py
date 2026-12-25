"""Captures phone-sized UI screenshots from the real app (simulated bridge + sample data) and composes 1600x900 store images."""
import os, sys, json, time
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e2e.py')).read().split("with sync_playwright() as pw:")[0]
exec(src)
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(OUT, exist_ok=True)
SAMPLE = [{"t": int(time.time()*1000) - i*3600000*5, "kind": "speed", "data": {"down": d, "up": u, "ping": p, "jitter": j, "loss": 0, "server": "Cloudflare FRA", "conn": "Wi-Fi"}} for i, (d, u, p, j) in enumerate([(41.2, 38.9, 14, 4), (47.8, 44.1, 13, 6), (51.0, 49.7, 12, 3), (54.28, 52.24, 12, 15)])]
# (route via tools-grid label index, caption fa, caption en, prep)
SCENES = [
 ('home',   'تست سرعت با گیج زنده', 'Live speed test gauge'),
 ('wifi',   'آنالیزور Wi-Fi و نمودار کانال‌ها', 'Wi-Fi analyzer & channel graph'),
 ('tools',  'همه ابزارهای شبکه در یک برنامه', 'Every network tool in one app'),
 ('ping',   'پینگ، جیتر و افت بسته', 'Ping, jitter & packet loss'),
 ('dns',    'ابزارهای DNS و DNS-over-HTTPS', 'DNS tools & DNS-over-HTTPS'),
 ('trace',  'Traceroute و تحلیل مسیر', 'Traceroute & route analysis'),
 ('ip',     'ماشین‌حساب IP، Subnet و VLSM', 'IP, Subnet & VLSM calculators'),
 ('topo',   'طراح نقشهٔ شبکه', 'Network topology designer'),
 ('diag',   'عیب‌یابی هوشمند اینترنت', 'Smart internet diagnosis'),
]
def capture(pw, lang, theme='light'):
    br = pw.chromium.launch(); ctx = br.new_context(viewport={'width': 393, 'height': 851}, user_agent=MOBILE_UA, has_touch=True, is_mobile=True, device_scale_factor=2)
    setup(ctx, lang); ctx.add_init_script("try{localStorage.setItem('nm:set',JSON.stringify({lang:'%s',theme:'%s'}));if(!localStorage.getItem('nm:hist'))localStorage.setItem('nm:hist',%s);window.__demoGauge=54.28}catch(e){}" % (lang, theme, json.dumps(json.dumps(SAMPLE))))
    pg = ctx.new_page(); pg.goto(f'https://{ORIGIN}/index.html'); pg.wait_for_selector('nav.bar'); pg.wait_for_timeout(400)
    files = []
    for i, (route, fa, en) in enumerate(SCENES):
        pg.evaluate("window.__ic.back()")
        if route in ('home', 'wifi', 'tools'): pg.click(f'nav.bar button[data-r={route}]')
        else:
            pg.click('nav.bar button[data-r=tools]'); idx = {'ping': 1, 'trace': 2, 'dns': 3, 'ip': 4, 'diag': 7, 'topo': 10}[route]; pg.query_selector_all('.tool')[idx].click()
        pg.wait_for_timeout(250)
        if route == 'wifi': pg.click('.card .btn >> text=/Scan|اسکن/'); pg.wait_for_timeout(500)
        if route == 'ping':
            pg.fill('input[type=number] >> nth=0', '12'); pg.fill('input[type=number] >> nth=2', '0.2'); pg.click('.card .btn:not(.sec) >> nth=0'); pg.wait_for_timeout(3300)
        if route == 'dns': pg.click('.card .btn >> nth=0'); pg.wait_for_timeout(500)
        if route == 'trace': pg.click('.card .btn >> nth=0'); pg.wait_for_timeout(5500)
        if route == 'diag': pg.click('#view .btn >> nth=0'); pg.wait_for_timeout(5500)
        f = f'{OUT}/{lang}_{i+1:02d}_{route}.png'; pg.screenshot(path=f); files.append(f)
    br.close(); return files
if __name__ == '__main__':
    with sync_playwright() as pw:
        for lang in ('fa', 'en'): print(len(capture(pw, lang)), lang)
