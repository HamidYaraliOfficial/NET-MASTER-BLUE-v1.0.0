"""Composes 1600x900 store images from phone screenshots (see shots.py). Usage: python3 compose.py <shots_dir> <out_dir>"""
import os, sys, base64, json
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..')
shots, out = sys.argv[1], sys.argv[2]
FONT = os.path.join(ROOT, 'web/fonts')
LOGO = base64.b64encode(open(os.path.join(ROOT, '../Logo_512.png'), 'rb').read()).decode()
SCENES = [('home', 'تست سرعت با گیج زنده', 'دانلود، آپلود، تأخیر و جیتر در یک نگاه', 'Live speed test gauge', 'Download, upload, latency and jitter at a glance'),
 ('wifi', 'آنالیزور Wi-Fi', 'نمودار کانال‌ها، قدرت سیگنال و شاخص کیفیت', 'Wi-Fi analyzer', 'Channel graph, live signal and a quality score'),
 ('tools', 'همه ابزارهای شبکه', 'بیش از ۱۵ ابزار حرفه‌ای در یک برنامه', 'Every network tool', 'More than 15 professional tools in one app'),
 ('ping', 'پینگ پیشرفته', 'تأخیر، جیتر، افت بسته و هشدار قطعی', 'Advanced ping', 'Latency, jitter, packet loss and outage alerts'),
 ('dns', 'ابزارهای DNS', 'Lookup، مقایسه و DNS-over-HTTPS', 'DNS toolkit', 'Lookup, compare and DNS-over-HTTPS'),
 ('trace', 'Traceroute', 'مسیر بسته‌ها تا مقصد، هاپ به هاپ', 'Traceroute', 'See the path to any host, hop by hop'),
 ('ip', 'IP، Subnet و VLSM', 'ماشین‌حساب دقیق برای دانشجویان و مدیران شبکه', 'IP, Subnet & VLSM', 'Accurate calculators for students and admins'),
 ('topo', 'طراح نقشهٔ شبکه', 'نقشه بکشید، ذخیره کنید، خروجی بگیرید', 'Topology designer', 'Draw, save and export your network map'),
 ('diag', 'عیب‌یابی هوشمند', 'علت مشکل اینترنت را مرحله‌به‌مرحله پیدا کنید', 'Smart diagnosis', 'Find out why your internet is not working')]
def page(lang, i, sc):
    fa = lang == 'fa'; title, sub = (sc[1], sc[2]) if fa else (sc[3], sc[4])
    main = base64.b64encode(open(f'{shots}/{lang}_{i+1:02d}_{sc[0]}.png', 'rb').read()).decode()
    j = (i + 2) % len(SCENES); sec = base64.b64encode(open(f'{shots}/{lang}_{j+1:02d}_{SCENES[j][0]}.png', 'rb').read()).decode()
    d = 'rtl' if fa else 'ltr'
    return f'''<html><head><style>
@font-face{{font-family:V;font-weight:400;src:url(file://{FONT}/Vazirmatn-Regular.woff2)}}@font-face{{font-family:V;font-weight:700;src:url(file://{FONT}/Vazirmatn-Bold.woff2)}}
*{{box-sizing:border-box}}body{{margin:0;width:1600px;height:900px;overflow:hidden;font-family:V,sans-serif;color:#fff;background:linear-gradient(135deg,#071F42 0%,#0d3a85 55%,#1565D8 100%);position:relative;direction:ltr}}html{{overflow:hidden}}
.c1{{position:absolute;width:700px;height:700px;border-radius:50%;background:rgba(66,165,245,.16);top:-250px;{'left' if fa else 'right'}:-150px}}.c2{{position:absolute;width:420px;height:420px;border-radius:50%;background:rgba(255,255,255,.06);bottom:-160px;{'right' if fa else 'left'}:420px}}
.txt{{direction:{d};text-align:{'right' if fa else 'left'};position:absolute;top:0;bottom:0;{'right' if fa else 'left'}:110px;width:720px;display:flex;flex-direction:column;justify-content:center}}
.logo{{width:96px;height:96px;border-radius:24px;margin-bottom:34px;box-shadow:0 12px 30px rgba(0,0,0,.35)}}h1{{font-size:78px;line-height:1.25;margin:0 0 20px;font-weight:700}}p{{font-size:36px;margin:0;opacity:.88;line-height:1.6}}
.tag{{margin-top:44px;font-size:24px;opacity:.7;direction:ltr;text-align:{'right' if fa else 'left'}}}
.ph{{position:absolute;border-radius:58px;background:#0b1220;padding:13px;box-shadow:0 30px 70px rgba(0,0,0,.5)}}.ph img{{display:block;border-radius:46px;width:100%;height:100%}}
.p1{{width:398px;height:830px;top:35px;{'left' if fa else 'right'}:230px}}.p2{{width:340px;height:709px;top:140px;{'left' if fa else 'right'}:60px;opacity:.55;transform:rotate({'-' if fa else ''}6deg)}}
</style></head><body><div class="c1"></div><div class="c2"></div>
<div class="txt"><img class="logo" src="data:image/png;base64,{LOGO}"><h1>{title}</h1><p>{sub}</p><div class="tag">NET MASTER BLUE - Hamid &amp; Hamed Yarali</div></div>
<div class="ph p2"><img src="data:image/png;base64,{sec}"></div><div class="ph p1"><img src="data:image/png;base64,{main}"></div></body></html>'''
os.makedirs(out, exist_ok=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--allow-file-access-from-files']); pg = br.new_page(viewport={'width': 1600, 'height': 900})
    for lang in ('fa', 'en'):
        os.makedirs(f'{out}/{lang}', exist_ok=True)
        for i, sc in enumerate(SCENES):
            f = f'/tmp/compose_{lang}_{i}.html'; open(f, 'w').write(page(lang, i, sc)); pg.goto('file://' + f); pg.wait_for_timeout(250)
            pg.screenshot(path=f'{out}/{lang}/{i+1:02d}_{sc[0]}_{lang}.png')
    br.close()
print('composed', len(SCENES) * 2)
