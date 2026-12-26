from pathlib import Path
import json
import shutil
from .intent import CATALOG, FEES, ROOT

def build(out):
    src = ROOT / 'web'
    out.mkdir(parents=True, exist_ok=True)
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
    html = html.replace('<div id="delta">', '<div id="demoChart" aria-label="Single-store sample totals"></div><div id="delta">')
    html = html.replace("Tell us what you need. We’ll compare prices across three stores.",
                        "Choose an example or build a grocery list to compare sample prices.")
    html = html.replace('Live searches compare product prices automatically for New Delhi 110065. Checkout fees are excluded.', 'The Python app adds live search and voice input.')
    for name in ('style.css', 'market.css'):
        css = (src / name).read_text(encoding='utf8').replace("url('/", "url('./")
        (out / name).write_text(css, encoding='utf8')
    (out / '.nojekyll').touch()
    for name in ('Kosha-Story.mp4','Kosha-Story-Vertical.mp4'):
        shutil.copyfile(ROOT / 'docs' / name, out / name)
    (out / 'index.html').write_text(html, 'utf8')
    shutil.copyfile(src / 'app.js', out / 'app.js')

if __name__ == '__main__':
    build(ROOT / '.local/kosha-site/dist')
