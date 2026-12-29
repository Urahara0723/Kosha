from pathlib import Path
import json
import shutil
from hashlib import sha256
from .intent import CATALOG, FEES, ROOT

def build(out):
    src = ROOT / 'web'
    out.mkdir(parents=True, exist_ok=True)
    shutil.copytree(src / 'ocr', out / 'ocr', dirs_exist_ok=True)
    shutil.copytree(src / 'fonts', out / 'fonts', dirs_exist_ok=True)
    for name in ['market.webp', 'demo.js', 'market.css', 'style.css']:
        shutil.copyfile(src / name, out / name)
    html = (src / 'index.html').read_text('utf8')
    data = json.dumps(dict(products=CATALOG, fees=FEES))
    html = html.replace('const preview=false', 'const demoPrices='+data+', preview=true')
    html = html.replace('/*CATALOG*/null', json.dumps({k:v[:2] for k,v in CATALOG.items()}))
    html = html.replace('/basket.webp','/market.webp').replace('</head>',
        '<link rel="stylesheet" href="/market.css"><script src="/demo.js"></script></head>')
    html = html.replace('In live mode, type', 'This demo runs locally with sample data. In the Python app, type')
    html = html.replace('href="/', 'href="./').replace('src="/', 'src="./')
    html = html.replace("Tell us what you need. Weâ€™ll compare prices across three stores.",
                        "Choose an example or build a grocery list to compare sample prices.")
    html = html.replace('Live searches compare product prices for your PIN. Missing coverage uses the nearest listed PIN within 10 km. Nearby prices do not guarantee delivery. Checkout fees are excluded.', 'The Python app adds live search and voice input.')
    for name in ('style.css', 'market.css'):
        css = (src / name).read_text(encoding='utf8').replace("url('/", "url('./")
        (out / name).write_text(css, encoding='utf8')
    shutil.copyfile(src / 'watch.html', out / 'watch.html')
    html = html.replace('</small>\n<form id="locationForm"', '</small> <a href="./watch.html" style="display:inline-block;padding:7px 16px;border-radius:30px;background:#225fc4;color:white;font:600 15px/1.4 system-ui;text-decoration:none">&#9654; Watch demo</a>\n<form id="locationForm"')
    (out / '.nojekyll').touch()
    for name in ('Kosha-Story.mp4','Kosha-Story-Vertical.mp4','Kosha-Demo.mp4'):
        shutil.copyfile(ROOT / 'docs' / name, out / name)
    html = html.replace('<head>', '''<head><meta http-equiv="Content-Security-Policy" content="connect-src 'none'; form-action 'none'">''')
    html = html.replace('Kosha &middot; PIN ', '').replace('<small id="liveInfo">', '<button type="button" class="primary" id="demoFees">Compare delivery fees</button><small id="liveInfo">')
    html = html.replace('Choose an example or build a grocery list to compare sample prices.', 'Pick a list, compare stores and try Ask Kosha.')
    html = html.replace('/*ASK_LANGS*/{}', '{"names":{},"spoken":[]}')
    html = html.replace('2. Say it your way','2. Explore your basket').replace('This demo runs locally with sample data. In the Python app, type in English, Hindi or Hinglish. Sarvam 105B reads the budget, packs and brands. Check the quantities before relying on the total.', 'Change preferences, compare matched items and use Ask Kosha for alternatives. Add a photo reads printed English lists in this browser for the eight sample products. Voice, Sarvam Document AI and live prices require the Python app.')
    for asset in ('app.js','demo.js','style.css','market.css'):
        version = sha256((src / asset).read_bytes()).hexdigest()[:12]
        html = html.replace('./'+asset+'"', './'+asset+'?v='+version+'"')
    (out / 'index.html').write_text(html, 'utf8')
    shutil.copyfile(src / 'app.js', out / 'app.js')

if __name__ == '__main__':
    build(ROOT / '.local/kosha-site/dist')
