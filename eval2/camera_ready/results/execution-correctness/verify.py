"""Independent Phase 25A checks. Run with Python 3 from this directory."""
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
from math import comb, isclose
from zipfile import ZipFile
import json
import sys

root = Path(__file__).resolve().parents[4]
base = root / 'eval2/camera_ready/baseline'
run = Path(__file__).resolve().parent / 'run-001'


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def load(name):
    return json.loads((run / name).read_text(encoding='utf8'))


def rows(name):
    return [json.loads(s) for s in (run / name).read_text(encoding='utf8').splitlines()]


def output(name, value):
    target = run / name
    if '--write' in sys.argv:
        with target.open('x', encoding='utf8', newline='\n') as f:
            f.write(value)
    assert target.read_text(encoding='utf8') == value, name


archive = base / 'accepted-baseline.zip'
assert digest(archive) == '98d31e1c76602f03780c01e4cff611781cc78bc0e62acbc071f145694b8e7992'
entries = [line.split('  ', 1) for line in (base / 'SHA256SUMS').read_text().splitlines()]
with ZipFile(archive) as z:
    assert len(entries) == len(z.namelist()) == len(set(z.namelist())) == 71
    assert sorted(z.namelist()) == sorted(n for _, n in entries)
    assert z.testzip() is None
    for h, n in entries:
        assert digest(root / n) == h == sha256(z.read(n)).hexdigest(), n
print('Verified archive, CRCs, 71 entries and 71 checkout originals.')
for step in (5, 7, 8):
    for n, h in load(f'step{step}-hashes.json').items():
        assert digest(run / n) == h, n
sources = load('../../analysis/summary.json')['sources']
files = [f for group in sources.values() for f in group]
assert len(files) == 10
for f in files:
    assert digest(run.parent.parent / f['name']) == f['sha256']
manifest = load('manifest.json')
eligible, excluded, matched = [set(manifest[k]) for k in ('eligible','excluded','matched')]
assert (len(eligible),len(excluded),len(matched)) == (81,19,25)
assert matched <= eligible and not eligible & excluded
refs = rows('references.jsonl')
assert Counter((r['id'],r.get('fixture')) for r in refs) == Counter(
    [(i,f) for i in eligible for f in 'AB'] + [(i,None) for i in excluded])
assert all(r['count'] == len(r['rows']) > 0 for r in refs if r['id'] in eligible)
batches = load('checkpoint.json')['batches']
assert len(batches) == 12
raw = {}
for name,b in batches.items():
    assert digest(run / name) == b['sha256']
    for r in rows(name):
        k = (r['model']+' '+r['condition'],r['id'],r['fixture'])
        assert k not in raw
        raw[k] = r['status']
assert Counter(raw.values()) == {'executed':734,'failed':10,'unresolved':6}
votes = defaultdict(list)
for r in rows('comparisons.jsonl'):
    g = r['model']+' '+r['condition']
    assert raw.pop((g,r['id'],r['fixture'])) == r['status']
    votes[g,r['id']].append(r['comparison'])
assert not raw and len(votes)==375
result = {}
for (g,i),v in votes.items():
    assert len(v)==2
    if i in excluded:
        assert v == ['missing_reference']*2
    else:
        result[g,i] = 'disagreement' if 'disagreement' in v else 'agreement' if v==['agreement']*2 else 'indeterminate'
print('Verified 10 SQLite hashes, 181 reference records, 12 batches and 750 unique fixture keys.')
metrics, pairs = load('metrics.json'), load('paired.json')
markdown = (run/'analysis.md').read_text(encoding='utf8')
summary = {'run':'run-001','questionOutcomes':375,'fixtureKeys':750,'groups':[], 'contrasts':[]}
table = [r'\begin{tabular}{llrrrr}',r'\hline',r'Cohort & Mode & Eligible & Agree & Disagree & Uncertain \\ \hline']
for cohort,groups in metrics.items():
    ids = eligible if cohort=='full' else matched
    for g,data in groups.items():
        m = data['metrics']
        counts = Counter(result[g,i] for i in ids)
        a,d,u = [counts[k] for k in ('agreement','disagreement','indeterminate')]
        assert (a,d,u)==(m['agreement']['events'],m['disagreement'],m['indeterminate'])
        assert a+d+u==m['agreement']['n']==len(ids)
        line, = [s for s in markdown.splitlines() if s.startswith(f'| {cohort} {g} |') and '%' in s]
        assert f'{a}/{len(ids)} (' in line and f'| {d} | {u} (' in line
        model,mode = g.split()
        table.append(f'{cohort.title()} {model.upper()} & {mode} & {len(ids)} & {a} & {d} & {u} '+r'\\')
        summary['groups'].append(dict(cohort=cohort,group=g,eligible=len(ids),agreement=a,disagreement=d,indeterminate=u))
table += [r'\hline\end{tabular}',r'\par\bigskip',r'\textbf{Paired changes in agreement}\par\smallskip',
          r'\begin{tabular}{llrrrr}',r'\hline',r'Cohort & First to second & Change [95\% CI] & Gain & Loss & Exact $p$ \\ \hline']
for p in pairs:
    cohort,first,second = p['cohort'],p['before'],p['after']
    ids = eligible if cohort=='full' else matched
    x,y = [{i for i in ids if result[g,i]=='agreement'} for g in [first,second]]
    gain, loss = len(y-x),len(x-y)
    n = gain+loss
    exact = min(1,2*sum(comb(n,j) for j in range(min(gain,loss)+1))/2**n)
    change = 100*(gain-loss)/len(ids)
    r = p['agreement']
    assert y-x == set(r['gains']) and x-y == set(r['losses'])
    assert isclose(exact,r['p']) and isclose(change,r['delta'])
    lo,hi = r['ci95']
    estimate = f'{change:.1f} [{lo:.1f}, {hi:.1f}]'
    assert f'| {cohort} {first} → {second} | {len(x)}/{len(ids)} | {len(y)}/{len(ids)} | {estimate} | {gain} | {loss} | {exact:.4f} |' in markdown
    label = (first+' to '+second).replace('120b','120B').replace('20b','20B')
    table.append(f'{cohort.title()} & {label} & {estimate} & {gain} & {loss} & {exact:.4f} '+r'\\')
    summary['contrasts'].append(dict(cohort=cohort,first=first,second=second,points=change,ci95=[lo,hi],gain=gain,loss=loss,p=exact))
table.append(r'\hline\end{tabular}')
assert len(pairs)==12 and len(summary['groups'])==9
output('summary.json',json.dumps(summary,indent=2)+'\n')
output('tables.tex','\n'.join(table)+'\n')
print('Reconstructed nine group counts and twelve paired contrasts. Checked Markdown, JSON and LaTeX.')
