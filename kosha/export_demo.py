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
    (out / 'index.html').write_text(html, 'utf8')
    shutil.copyfile(src / 'app.js', out / 'app.js')

if __name__ == '__main__':
    build(ROOT / '.local/kosha-site/dist')
