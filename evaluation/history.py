"""Keep local snapshots separate from shareable project sources."""
from datetime import datetime
from html import escape
import json
from pathlib import Path
from shutil import copyfile
from .products import evaluate

ROOT = Path(__file__).resolve().parents[1]/'.local'/'progress'
LABELS = {'00-baseline':'Original baseline','01-budget':'Budget detection',
          '02-edits':'Conversational edits','03-packs':'Pack sizes',
          '04-preferences':'Preferences','05-matching':'Product matching'}


def archive(output, label):
    now = datetime.now().astimezone()
    dest = ROOT/now.strftime('%Y%m%d-%H%M%S-%f')
    dest.mkdir(parents=True)
    for name in ['results.json','index.html','products.json']:
        copyfile(output/name,dest/name)
    (dest/'label.txt').write_text((label or 'Evaluation')+' · '+now.isoformat(timespec='seconds'),encoding='utf8')
    return rebuild()


def product_report(output):
    rows = evaluate()
    (output/'products.json').write_text(json.dumps(rows,ensure_ascii=False),encoding='utf8')
    print('Product names',sum(r['actual']==r['expected'] for r in rows),'/',len(rows))


def rebuild():
    html = ['''<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kosha · Progress</title><style>
body{margin:auto;padding:4vw;max-width:1100px;background:#f3f7ff;color:#142944;font:15px/1.55 system-ui}
h1{letter-spacing:-.04em;font-size:clamp(32px,5vw,52px);margin:10px 0}b,a{color:#205dc2}
section,details{background:white;border:1px solid #d9e4f6;border-radius:18px;margin:20px 0;overflow:auto}
table{border-collapse:collapse;width:100%;text-align:left}td,th,summary{padding:14px;white-space:nowrap}
td{border-top:1px solid #e8eef9}th{background:#e7effe}summary{cursor:pointer;font-weight:600}
progress{accent-color:#2364ca;display:block;width:100%}small{color:#51647e}tr:hover{background:#f4faff}
</style><b>KOSHA / OFFLINE EVALUATION</b><h1>Progress by iteration</h1>
<a href="../blind200/index.html">Separate frozen 200 benchmark</a><br>
Open a run to inspect its queries. Core checks use the same 150 examples. Product names have a separate 24-case test. Model predictions are excluded from these totals.
<section><table><tr><th>Run</th><th>Core checks passed</th><th>Queries with misses</th><th>New misses</th><th>Product names</th></tr>''']
    previous = None
    breakdown = []
    products = []
    for path in sorted(ROOT.glob('*/results.json')):
        folder = path.parent
        label = folder/'label.txt'
        title = escape(label.read_text('utf8') if label.exists() else LABELS.get(folder.name,folder.name))
        rows = json.loads(path.read_text('utf8'))
        checks = [(row['id'],c) for row in rows for c in row['checks'] if not c['name'].startswith('Model ')]
        missed = {key for key,c in checks if not c['ok']}
        hits = sum(c['ok'] for _,c in checks)
        new = '—' if previous is None else str(len(missed-previous))
        previous = missed
        f = folder/'products.json'
        score = '—'
        if f.exists():
            cases = json.loads(f.read_text('utf8'))
            score = str(sum(r['expected']==r['actual'] for r in cases))+'/'+str(len(cases))
            products.append((title,cases))
        href=escape(folder.name)
        html.append(f'<tr><td><a href="{href}/index.html">{title}</a></td><td>{hits}/{len(checks)}<progress value="{hits}" max="{len(checks)}"></progress></td><td>{len(missed)}</td><td>{new}</td><td>{score}</td></tr>')
        breakdown.append((title,checks))
    html.append('</table></section><small>New misses are queries that passed the preceding run and now have a failed check. A dash means unmeasured. K045 was corrected at the edits stage to preserve existing eggs. Earlier scores are unchanged. These are development examples, not a blind test.</small>')
    html.append('<h2>Component scores</h2><section><table><tr><th>Check</th>'+''.join(f'<th>{t}</th>' for t,_ in breakdown)+'</tr>')
    for key in sorted({c['name'] for _,cs in breakdown for _,c in cs}):
        html.append('<tr><td>'+escape(key)+'</td>')
        for _,cs in breakdown:
            values=[c['ok'] for _,c in cs if c['name']==key]
            html.append(f'<td>{sum(values)}/{len(values)}</td>')
        html.append('</tr>')
    html.append('</table></section><h2>Product name checks</h2>')
    for title,cases in reversed(products):
        html.append(f'<details><summary>{title}</summary><table><tr><th>Query</th><th>Listing</th><th>Expected</th><th>Actual</th></tr>')
        for case in cases:
            html.append('<tr>'+''.join('<td>'+escape(str(case[k]))+'</td>' for k in ('query','title','expected','actual'))+'</tr>')
        html.append('</table></details>')
    report=ROOT/'index.html'
    report.write_text(''.join(html)+'</html>',encoding='utf8')
    return report
