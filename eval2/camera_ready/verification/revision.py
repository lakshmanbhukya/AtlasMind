"""Post hoc audit of persisted outputs. Run with Python 3.13 and sklearn 1.6.1."""
import json, sqlite3, hashlib, re
from collections import Counter
from pathlib import Path
from decimal import Decimal
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import TruncatedSVD
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import KNeighborsClassifier

root = Path(__file__).resolve().parents[1] / 'results'
run = root / 'execution-correctness/run-001'
out = root / 'revision'
out.mkdir(exist_ok=True)

def rows(path):
    return [json.loads(line) for line in path.read_text(encoding='utf8').splitlines()]

def save(name, value):
    (out / (name + '.json')).write_text(json.dumps(value, indent=2) + '\n', encoding='utf8')

# Prespecified inputs are reused. Scores below are exploratory.
data = json.loads((root / 'semantic/summary.json').read_text())['records']
assert len(set(x['id'] for x in data)) == len(data) == 318
for db in sorted(set(x['dataset'] for x in data)):
    train = [x for x in data if x['dataset'] != db]
    test = [x for x in data if x['dataset'] == db]
    vector = TfidfVectorizer(ngram_range=(1, 2))
    X = vector.fit_transform(x['text'] for x in train)
    Y = vector.transform(x['text'] for x in test)
    lsa = TruncatedSVD(n_components=40, random_state=830)
    labels = [x['ambiguous'] for x in train]
    linear = LogisticRegression(class_weight='balanced').fit(X, labels)
    latent = KNeighborsClassifier(n_neighbors=3, metric='cosine').fit(lsa.fit_transform(X), labels)
    for x, a, b in zip(test, linear.predict(Y), latent.predict(lsa.transform(Y))):
        x['linear'], x['lsa'] = bool(a), bool(b)
        # Explicit interval override, designed after inspecting the benchmark
        x['bins'] = bool(re.search(r'\b(age (groups?|bands?)|points? in time|date ranges?|release periods?|runtime ranges?)\b', x['text'], re.I)
                         and not re.search(r'\d|daily|weekly|monthly|yearly', x['text'], re.I))
        x['hybrid'] = x['ask'] or x['bins'] or x['lsa']
    for label in [True, False]:
        pool = sorted((x for x in test if x['ambiguous'] == label),
                      key=lambda x: hashlib.sha256(('830/'+x['id']).encode()).digest())
        for i, x in enumerate(pool):
            x['balanced'] = i < 22
    print(db,[(k, sum(x[k] and x['ambiguous'] and x['balanced'] for x in test),
               sum(x[k] and not x['ambiguous'] and x['balanced'] for x in test)) for k in ['baseline','linear','lsa','hybrid']])
for k in ['baseline','ask','linear','lsa','hybrid']:
    print(k, Counter(x['category'] if x['ambiguous'] else 'clear' for x in data if x[k]))
save('gate', data)

# Separately implemented conservative comparison. No inference of missing
# row keys, sorting of ties or tolerance for extra rows.
def scalar(v):
    if isinstance(v, dict) and len(v) == 1:
        key, value = next(iter(v.items()))
        if key.startswith('$number'):
            return Decimal(value)
        if key == '$oid':
            return value
    if isinstance(v, str):
        return v

def check(ref, batch):
    if batch['status'] != 'executed':
        return 'no result'
    target, actual = ref['rows'], batch['rows']
    if len(target) != len(actual):
        return 'length'
    if ref['expected']['ordering'] == 'unordered':
        def ids(rr):
            return Counter(scalar(r.get('_id')) for r in rr)
        return 'match' if ids(target) == ids(actual) else 'receipt IDs'
    for gold, candidate in zip(target, actual):
        for key in ref['expected']['identityFields']:
            names = {'product':['product','item','_id','name'], 'symbol':['symbol','_id'],
                     'movieId':['movieId','_id'], 'saleId':['saleId','_id'], 'bucketId':['bucketId','_id']}
            values = [scalar(candidate[n]) for n in names.get(key,[key]) if n in candidate]
            if not values or scalar(gold[key]) is None or values[0] != scalar(gold[key]):
                return 'identity/order'
        numbers = [scalar(v) for k,v in candidate.items() if k not in ref['expected']['identityFields']
                   and isinstance(scalar(v), Decimal)]
        if numbers != [scalar(gold['metricValue'])]:
            return 'metric'
    return 'match'

refs = {(r['id'],r['fixture']):r for r in rows(run/'references.jsonl') if r['approved']}
assert len(refs) == 162
results, cases = [], []
for arm in ['C0a','C0b','C2']:
    batches = [x for f in 'AB' for x in rows(run/f'batches/120b-{arm}-{f}.jsonl')]
    by_key = {(x['id'], x['fixture']):x for x in batches}
    for qid in sorted({k[0] for k in refs}):
        checks = [check(refs[qid,f], by_key[qid,f]) for f in 'AB']
        row = dict(id=qid, arm=arm, checks=checks, match=checks == ['match']*2)
        results.append(row)
        ref, batch = refs[qid,'A'], by_key[qid,'A']
        if not ref['ambiguous'] or not batch.get('pipelineHash'):
            continue
        db = root / Path(batch['source']).name
        with sqlite3.connect(db.as_uri() + '?mode=ro', uri=True) as con:
            record = json.loads(con.execute('SELECT record FROM outcomes WHERE query_id=?',(qid,)).fetchone()[0])
        cases.append(dict(id=qid, arm=arm, metric=ref['intent']['intendedMetric'],
                          query=ref['text']+'\n\nUser clarification: '+ref['intent']['intendedInterpretation'],
                          pipeline=record['steps'][-1]['pipeline'], digest=batch['pipelineHash']))
    print(arm, sum(x['match'] for x in results if x['arm']==arm))
assert len(results) == 243
save('rescore', results)
save('candidates', cases)
