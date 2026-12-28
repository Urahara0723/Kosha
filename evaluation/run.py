"""Run from repository root with python -m evaluation.run (offline)."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import subprocess
import webbrowser

from evaluation.fixtures import pack_checks
from kosha.live import amount
from kosha.planner import plan

BASE = Path(__file__).resolve().parent
PREF = {'K005':'price','K013':'quality','K048':'price','K049':'price','K050':'value'}


def load(path):
    data = {}
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        row = json.loads(line)
        if row['id'] in data:
            raise ValueError("Duplicate ID " + row['id'])
        data[row['id']] = row
    return data


def fee_result(context):
    fees, offers = {}, []
    for store, price, fee in re.findall(r"(\w+) INR (\d+) \+ (\d+) fees", context):
        fees[store] = int(fee)*100
        offers.append(dict(store=store, price=int(price)*100, available=True))
    result = plan(dict(fees=fees, items=[dict(item="basket", offers=offers)], budget=100000))
    return [result['basket'][0]['store'], result['total']/100]


def quantity(value):
    value = str(value).lower().strip().replace('×','x')
    # Preserve pack structure. 4 cups of 100 g are not one 400 g pack.
    split = re.fullmatch(r'(\d+)\s*x\s*(.+)', value)
    if split:
        return (int(split[1]), quantity(split[2]))
    return amount(value) or value.rstrip('s')


def score(row, observed, prediction=None):
    scenario, intent = row['scenario'], row['expected_intent']
    checks = []
    def check(name, expected, actual):
        checks.append(dict(name=name, expected=expected, actual=actual,
                           ok=type(expected) is type(actual) and expected == actual))
    check('Budget detector' if row['budget_inr'] is not None else 'No false budget',
          row['budget_inr'], observed['budget'])
    pack_checks(row, check)
    if scenario in PREF:
        check('Preference', PREF[scenario], observed['preference'])
    action = observed.get('action') or {}
    if scenario in ('K042','K043'):
        check('Pending reply', 'cancel' if intent=='cancel' else 'confirm', observed['reply'])
    elif intent=='remove':
        check('Removal targets', sorted(row['targets']), sorted(action.get('names',[])))
    elif scenario=='K041':
        check('Ambiguous removal', True, action.get('message','').startswith('Which '))
    elif intent=='replace':
        check('Swap', ['Marie biscuit','Biscuit'], [action.get('old',{}).get('name'), action.get('item',{}).get('name')])
    elif intent in ('edit','add'):
        items = action.get('plan',{}).get('items',[])
        expected = {'milk':'2 L','eggs':'6 pcs','bread':'1 loaf'} if intent=='edit' else {'eggs':'12 pcs','bread':'1 loaf'}
        check('Edited basket', expected, {i['name']:i['quantity'] for i in items})
    elif scenario=='K048':
        check('Fee planner', ['Zepto',165.0], fee_result(row['context']))
    elif scenario=='K049':
        check('Complete store', 'Blinkit', observed['winner'])
    elif scenario=='K050':
        check('Unit value', '1 kg', observed['value'])
    if prediction is not None:
        check('Model intent', intent, prediction.get('intent'))
        if 'budget_inr' in prediction or row['budget_inr'] is not None:
            check('Model budget', row['budget_inr'], prediction.get('budget_inr'))
        if row['targets']:
            def parse(items):
                return {i.partition(':')[0].casefold().strip():i.partition(':')[2] for i in items}
            targets, got = parse(row['targets']), parse(prediction.get('targets',[]))
            check('Model products', sorted(targets), sorted(got))
            for key, value in targets.items():
                if value:
                    actual = got.get(key,'')
                    check('Model quantity', key+': '+value, key+': '+(value if quantity(actual)==quantity(value) else actual or 'missing'))
    return dict(**row, checks=checks, observed=observed, prediction=prediction,
                failed=[c['name'] for c in checks if not c['ok']])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument('--adapter', type=Path, help='Trusted Python adapter reading JSONL on stdin, returning predictions on stdout')
    source.add_argument('--predictions', type=Path, help='Optional saved model responses, JSONL')
    parser.add_argument('--label',help='Name this offline snapshot')
    parser.add_argument('--open', action='store_true')
    parser.add_argument('--out', type=Path, default=BASE.parent/'.local'/'evaluation')
    args = parser.parse_args()
    rows = load(BASE/'kosha_queries.jsonl')
    if len(rows)!=150 or len({r['query'] for r in rows.values()})!=150:
        raise ValueError('Expected 150 unique queries')
    groups = Counter((r['scenario'],r['language']) for r in rows.values())
    if any(groups[f'K{i:03}',lang]!=1 for i in range(1,51) for lang in ['Hindi','English','Hinglish']):
        raise ValueError('Incomplete language triplet')
    saved = load(args.predictions) if args.predictions else {}
    if args.adapter:
        import sys
        inputs = [{k:r[k] for k in ('id','language','query','context')} for r in rows.values()]
        output = subprocess.check_output([sys.executable, str(args.adapter.resolve())],
            input=''.join(json.dumps(x)+'\n' for x in inputs).encode(), timeout=1800)
        predictions = [json.loads(line) for line in output.decode('utf8').splitlines()]
        saved = {r['id']:r for r in predictions}
        if len(predictions)!=len(saved) or saved.keys()!=rows.keys():
            raise ValueError('Adapter must return one prediction for each ID')
    if saved.keys()-rows.keys():
        raise ValueError('Unknown prediction IDs')
    inputs = [{k:r[k] for k in ('query','context')} for r in rows.values()]
    raw = subprocess.check_output(['node',str(BASE/'probes.cjs')], cwd=BASE.parent,
                                  input=json.dumps(inputs).encode())
    results = [score(row, obs, saved.get(row['id'])) for row,obs in zip(rows.values(),json.loads(raw),strict=True)]
    args.out.mkdir(parents=True,exist_ok=True)
    data = json.dumps(results,ensure_ascii=False)
    (args.out/'results.json').write_text(data,encoding='utf8')
    html = (BASE/'dashboard.html').read_text(encoding='utf8').replace('__DATA__',data.replace('<',r'\u003c'))
    report = args.out/'index.html'
    report.write_text(html,encoding='utf8')
    print(len(results),'queries |',len(saved),'saved predictions |',sum(bool(r['failed']) for r in results),'queries with failed checks')
    for name in sorted({c['name'] for r in results for c in r['checks']}):
        values = [c['ok'] for r in results for c in r['checks'] if c['name']==name]
        print(f'{name:24} {sum(values)}/{len(values)}')
    print(report.resolve())
    from .history import archive, product_report
    product_report(args.out)
    if not args.predictions and not args.adapter:
        print('Saved progress:',archive(args.out,args.label))
    if args.open:
        webbrowser.open(report.resolve().as_uri())


if __name__=='__main__':
    main()
