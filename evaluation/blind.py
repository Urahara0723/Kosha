"""Frozen second benchmark. Run python -m evaluation.blind from Kosha."""
from collections import Counter
from pathlib import Path
from datetime import datetime, timezone
import csv
import hashlib
import json
import subprocess
from kosha.live import matches_name
from .run import quantity, BASE

DIGEST = '7600fd499e8c8db5de44c378a860a9275f10084512dfd7125ab0e533e7d2e1dc'
ROOT = BASE.parent/'.local'/'blind200'


def evaluate(r, obs):
    key, goal = r['task'], r['expected']
    action = obs.get('action') or {}
    if key in ('budget','no cap'):
        return obs['budget'], obs['budget']==goal
    if key=='preference':
        return obs['preference'], obs['preference']==goal
    if key=='match':
        got = matches_name(r['product'],r['title'])
        return got, got==goal
    if key=='remove':
        if action.get('names'):
            got = ','.join(sorted(n.lower() for n in action['names']))
            if action.get('confirm'):
                return 'Pending confirmation: '+got, False
            return got, got==','.join(sorted(goal.split(',')))
        return action.get('message','Unresolved'),False
    before = {n:q+' '+u for n,q,u in (x.rsplit(' ',2) for x in r['context'].split(', '))}
    name, size = goal.split(':')
    assert (name in before)==(key=='edit')
    wanted = {**before, name:size}
    items = action.get('plan',{}).get('items')
    if not items:
        return action.get('message','Unresolved'),False
    got = {i['name'].casefold():i['quantity'] for i in items}
    good = (len(items)==len(wanted) and got.keys()==wanted.keys()
            and all(quantity(got[n])==quantity(q) for n,q in wanted.items()))
    return (name+':'+got[name] if good else got),good


def run():
    lines = (BASE/'blind200.jsonl').read_text('utf8')
    assert hashlib.sha256(lines.encode()).hexdigest()==DIGEST, 'Benchmark changed'
    rows = [json.loads(x) for x in lines.splitlines()]
    norm = lambda q:' '.join(q.casefold().split()).strip(' .?!।')
    old = {norm(json.loads(x)['query']) for x in (BASE/'kosha_queries.jsonl').read_text('utf8').splitlines()}
    new = {norm(r['query']) for r in rows}
    assert len(new)==len(rows)==len({r['id'] for r in rows})==200 and not new&old
    payload = [{k:r[k] for k in ('query','context')} for r in rows]
    obs = json.loads(subprocess.check_output(['node',str(BASE/'probes.cjs')],cwd=BASE.parent,input=json.dumps(payload).encode()))
    now = datetime.now(timezone.utc)
    dest = ROOT/now.strftime('%Y%m%d-%H%M%S-%f')
    dest.mkdir(parents=True)
    for row, inputs in zip(rows,obs,strict=True):
        actual,passed = evaluate(row,inputs)
        row.update(actual=actual,passed=passed)
    (dest/'results.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),'utf8')
    with (dest/'results.csv').open('w',encoding='utf-8-sig',newline='') as fp:
        w=csv.DictWriter(fp,fieldnames=['id','language','task','query','context','product','title','expected','actual','passed'],restval='')
        w.writeheader()
        w.writerows(rows)
    files=['web/app.js','kosha/live.py','evaluation/probes.cjs','evaluation/blind.py','evaluation/run.py']
    (dest/'manifest.json').write_text(json.dumps(dict(utc=now.isoformat(),dataset=DIGEST,
        files={f:hashlib.sha256((BASE.parent/f).read_bytes()).hexdigest() for f in files}),indent=2),'utf8')
    for task in ['all','budget','no cap','preference','remove','edit','add','match']:
        block=[r for r in rows if task=='all' or r['task']==task]
        print(task, sum(r['passed'] for r in block),len(block),[sum(r['passed'] for r in block if r['language']==l) for l in ['English','Hindi','Hinglish']])
    print(dest)
    if (BASE/'blind_report.html').exists():
        render(dest)


def render(dest):
    data=(dest/'results.json').read_text('utf8')
    html=(BASE/'blind_report.html').read_text('utf8').replace('__ROWS__',data.replace('<',r'\u003c'))
    (dest/'index.html').write_text(html,'utf8')
    runs = sorted(p for p in ROOT.iterdir() if (p/'index.html').is_file())
    body = []
    for folder in runs:
        rows = json.loads((folder/'results.json').read_text('utf8'))
        score = sum(r['passed'] for r in rows)
        title = 'First run' if folder == runs[0] else 'Retest'
        link = f'<a href="{folder.name}/index.html">{title} · {folder.name[:8]} {folder.name[9:15]}</a>'
        cells = []
        for tasks in [('budget','no cap'),('preference',),('remove','edit','add'),('match',)]:
            sub = [r for r in rows if r['task'] in tasks]
            cells.append(f"<td>{sum(r['passed'] for r in sub)}/{len(sub)}</td>")
        body.append(f'<tr><td>{link}</td><td><b>{score}/200</b></td>'+''.join(cells)+'</tr>')
    (ROOT/'index.html').write_text("""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kosha · 200 query history</title><style>body{max-width:980px;margin:auto;padding:5%;background:#f4f7fc;color:#152c49;font:16px/1.6 system-ui}section{overflow:auto}table{background:white;border-collapse:collapse;width:100%}td,th{text-align:left;padding:14px;border-bottom:1px solid #e6edf6;white-space:nowrap}a{color:#215eb8}</style>
<h1>Kosha · 200 query history</h1><p>Only the first run used unseen examples. Retests measure progress on those same cases. Local rules only. Open a run for expected and observed outputs.</p>
<section><table><tr><th>Run (UTC)</th><th>Total</th><th>Budget</th><th>Preference</th><th>Basket</th><th>Products</th></tr>"""+''.join(body)+'</table></section>', 'utf8')


if __name__=='__main__':
    run()
