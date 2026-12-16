"""Read-only Phase 32 checks. Run with Python 3 from any directory."""
import csv
import hashlib
import json
import math
import re
import statistics as stats
import zipfile
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
E = ROOT / 'eval2'
B = E / 'camera_ready'
R = B / 'results'
tex = (ROOT / 'manuscript/main.tex').read_text(encoding='utf8')


def read(path):
    return path.read_text(encoding='utf-8-sig')


def rows(path):
    return [json.loads(line) for line in read(path).splitlines() if line]


def index(records, key='id'):
    result = {r[key]: r for r in records}
    assert len(result) == len(records)
    return result


def wilson(x, n):
    z = 1.96
    m = x + z*z/2
    h = z*math.sqrt(x*(1-x/n) + z*z/4)
    return [round(v*100/(n+z*z), 1) for v in (m-h, m+h)]


def paired(name, delta, binary=True):
    state = 830
    n = len(delta)
    draws = []
    for _ in range(10000):
        total = 0
        for _ in range(n):
            state = (1664525*state + 1013904223) % 2**32
            total += delta[state*n // 2**32]
        draws.append(total/n)
    q = stats.quantiles(draws, n=1000, method='inclusive')
    print(name, n, 'delta and CI', *(round(x, 5) for x in (stats.mean(delta), q[24], q[974])))
    if binary:
        g, l = delta.count(1), delta.count(-1)
        p = min(1, 2*sum(math.comb(g+l, j) for j in range(min(g,l)+1))/2**(g+l))
        print('gains, losses, exact p', g, l, p)


def table(label, counts):
    line = next(x for x in tex.splitlines() if x.startswith(label+' &'))
    cells = line.split(' & ')[1:]
    assert len(cells) == len(counts)
    for cell, (k, n) in zip(cells, counts):
        values = list(map(float, re.findall(r'\d+(?:\.\d+)?', cell)))
        expected = [round(100*k/n, 1), *wilson(k, n)]
        assert values == expected, (label, k, n, values, expected)


archive = B/'baseline/accepted-baseline.zip'
assert hashlib.sha256(archive.read_bytes()).hexdigest() == '98d31e1c76602f03780c01e4cff611781cc78bc0e62acbc071f145694b8e7992'
manifest = dict(line.split('  ', 1)[::-1] for line in read(archive.parent/'SHA256SUMS').splitlines())
with zipfile.ZipFile(archive) as z:
    assert len(manifest) == len(z.namelist()) == 71
    for path, digest in manifest.items():
        assert hashlib.sha256(z.read(path)).hexdigest() == digest
        if path.startswith(('eval2/results/', 'eval2/benchmark/')):
            assert hashlib.sha256((ROOT/path).read_bytes()).hexdigest() == digest
keys = re.findall(r'\\bibitem\{(.*?)\}', tex)
assert len(keys) == len(set(keys)) == 16
assert set(keys) == set(','.join(re.findall(r'\\cite\{(.*?)\}', tex)).split(','))
print('Archive, 71 members, historical benchmark and results, 16 keys OK')
labels = list(csv.DictReader(read(E/'benchmark/labeling_sheet.csv').splitlines()))
ab = [r for r in labels if r['labelerB'] in ('0','1')]
agree = sum(r['labelerA']==r['labelerB'] for r in ab)
a, b = [sum(int(r['labeler'+k]) for r in ab) for k in 'AB']
n = len(ab)
pe = (a*b+(n-a)*(n-b))/n**2
print('agreement, kappa, PABAK', agree,n,(agree/n-pe)/(1-pe),2*agree/n-1)
print('designated', Counter(r['doubleLabel'] for r in ab), [r['id'] for r in ab if r['labelerA']!=r['labelerB']])
split = index(rows(E/'benchmark/test_split.jsonl'))
print('benchmark',Counter(r['dataset'] for r in split.values()),sum(r['humanAmbiguous'] for r in split.values()))
metrics = {}
for path in [ROOT/'evaluation_progress/data/gate_eval_results.jsonl', E/'results/gate_eval_results.jsonl']:
    gate = index(rows(path))
    assert gate.keys() == split.keys()
    groups = Counter()
    fp = Counter()
    temporal = 0
    for i,r in split.items():
        ask = gate[i]['gateDecision']=='ASK'
        if r['category']=='OOS_UNSCORED':
            temporal += ask
            continue
        positive = r['humanAmbiguous'] and r['scopeCapable']
        groups[positive,ask] += 1
        if ask and not positive:
            fp[r['category']] += 1
        if positive:
            groups[r['category'],ask] += 1
    tp,fpn,tn,fn = [groups[x,y] for x,y in [(1,1),(0,1),(0,0),(1,0)]]
    print('gate',tp,fpn,tn,fn,fp,'temporal asked',temporal,'F1',2*tp/(2*tp+fpn+fn))
    for cat, label in zip(['AMB_LEX','AMB_PARA','CLR_AGG'],['Lexical recall (38)','Paraphrase recall (26)','Grouping recall (5)']):
        metrics.setdefault(label, []).append((groups[cat,True],groups[cat,True]+groups[cat,False]))
    for label,value in [('Overall recall (69)',(tp,tp+fn)),('Precision',(tp,tp+fpn)),('Specificity (249)',(tn,tn+fpn)),('Unnecessary prompts (249)',(fpn,tn+fpn))]:
        metrics.setdefault(label, []).append(value)
for label, counts in metrics.items():
    table(label, counts)

arms = ['C0a','C0b','C2']
raw = rows(E/'results/e2e_raw.jsonl')
fair = rows(E/'results/fair_comparison_records.jsonl')
balanced = index(rows(E/'benchmark/balanced_sample.jsonl'))
hist = {}
metrics = {}
for c in arms:
    h = hist[c] = index([r for r in raw if r['config']==c], 'queryId')
    assert len(h)==100 and all(r['annotatorAmbiguous']==split[i]['humanAmbiguous'] for i,r in h.items())
    amb = [r for r in h.values() if r['annotatorAmbiguous']]
    clear = [r for r in h.values() if not r['annotatorAmbiguous']]
    lex,para = [[r for r in amb if r['category']==k] for k in ('AMB_LEX','AMB_PARA')]
    for label,subset,key in [
        ('Silent (38)',amb,'isSilentAssumption'),('Silent, lexical (22)',lex,'isSilentAssumption'),
        ('Silent, paraphrase (16)',para,'isSilentAssumption'),('Metric, lexical (22)',lex,'isIntendedMatch'),
        ('Metric, paraphrase (16)',para,'isIntendedMatch'),('Valid, clear (62)',clear,'isValidPipeline'),
        ('Valid, all (100)',h.values(),'isValidPipeline')]:
        metrics.setdefault(label, []).append((sum(bool(r[key]) for r in subset),len(subset)))
    sources = Counter((r['annotatorAmbiguous'],r['clarificationSource']) for r in h.values())
    print(c,sources,'raw checks',sum(r['isIntendedMatch'] for r in h.values() if not r['designedAmbiguous']))
    latency = [r['timings']['totalMs']/1000 for r in h.values()]
    print('tokens, seconds',stats.mean(r['usage']['total_tokens'] for r in h.values()),stats.median(latency),stats.mean(latency),max(latency))
    f = index([r for r in fair if r['config']==c][-25:], 'queryId')
    assert f.keys()==balanced.keys() and len(f)==25 and sum(r['humanAmbiguous'] for r in f.values())==10
    print('uniform passes, silent, unnecessary, unresolved, turns',*[sum(bool(r[k]) for r in f.values()) for k in
          ['isIntendedMatch','isSilentAssumption','wasUnnecessaryClarification','wasUnresolved']],stats.mean(r['clarificationTurns'] for r in f.values()))
for label, counts in metrics.items():
    table(label,counts)
table('Audited check (45)',[(45,45)]*3)
table('Clear interrupted (62)', [(sum(not r['annotatorAmbiguous'] and bool(r['clarificationSource'])
                                      for r in h.values()),62) for h in hist.values()])
# 26/62 is reported only. Check the printed arithmetic, not its provenance.
table('Extended gate (62)', [(0,62),(6,62),(26,62)])
legacy = json.loads(read(E/'results/summary_sensitivity_55.json'))['e2e']
print('Archived 55-row flag totals', [sum(legacy[c.lower()]['silentAmbArr']) for c in arms])
for key in ['annotatorAmbiguous','designedAmbiguous']:
    # The stored silence flag already includes the annotator label.
    silent = {c:{i:int(r['outcome']=='pipeline_returned' and not r['clarificationSource'])
                 for i,r in h.items() if r[key]} for c,h in hist.items()}
    totals = [sum(v.values()) for v in silent.values()]
    assert totals == ([38,25,7] if key=='annotatorAmbiguous' else [55,36,8])
    print(key, totals)
    paired(key,[silent['C2'][i]-x for i,x in silent['C0b'].items()])
safety = rows(E/'results/safety_eval_results.jsonl')
assert all(r.get('allowed') if r['type']=='benign' else r['blocked'] for r in safety)
print('safety',Counter(r['type'] for r in safety), sum(r['category'].endswith('_collection_name') for r in safety),wilson(135,135),wilson(124,124))

ext = rows(R/'execution-correctness/run-001/questions.jsonl')
trans = list(csv.DictReader(read(R/'execution-sensitivity/run-001/transitions.csv').splitlines()))
groups = {}
for size in ['120b','20b']:
    for c in arms:
        group = size+' '+c
        q = groups[group] = index([r for r in ext if r['group']==group])
        assert q.keys()==(hist[c].keys() if size=='120b' else balanced.keys())
        if size=='120b':
            assert sum(r['approved'] for r in q.values())==81
            assert sum(r['approved'] and r['ambiguous'] for r in q.values())==35
        print(group,'approved, strict, silent, unnecessary, unresolved, turns, tokens',
              *[sum(r[k] or 0 for r in q.values()) for k in ['approved','success','silentAssumption','unnecessaryQuestion','unresolved','turns','totalTokens']])
        if size=='120b':
            print(Counter(r['verifier'] for r in q.values()), Counter(r['category'] for r in q.values() if r['silentAssumption']))
        for fixture in ['AB','ABCD']:
            t = index([r for r in trans if r['fixtures']==fixture and r['group']==group])
            assert t.keys()==q.keys()
            print(fixture,*[sum(r[k]=='agreement' for r in t.values()) for k in ['S0','S1','S2','S3']])
            if fixture=='AB':
                for i,r in q.items():
                    assert (t[i]['S0']=='agreement')==bool(r['success'])
                    r['prefix']=int(t[i]['S1']=='agreement')
a,b = groups['120b C0b'],groups['120b C2']
for c in arms:
    matched = [groups['120b '+c][i] for i in balanced]
    print('matched 120b',c,sum(r['success'] for r in matched),sum(r['silentAssumption'] or 0 for r in matched))
print('C2 sources',Counter((r['category'],r['source'],r['unresolved']) for r in b.values() if r['ambiguous']))
print('joint indeterminate',sum(a[i]['outcome']==b[i]['outcome']=='indeterminate' for i in a))
for key in ['success','prefix','silentAssumption','unnecessaryQuestion','turns']:
    paired(key,[b[i][key]-r[key] for i,r in a.items() if r[key] is not None and (r['approved'] or key not in ('success','prefix'))],key!='turns')

for r in json.loads(read(R/'proximity/summary.json'))['settings']:
    m = r['confusionMatrix']
    print('window',r['threshold'],m,2*m['TP']/(2*m['TP']+m['FP']+m['FN']))
sample = json.loads(read(R/'schema-sampling/summary-v1.json'))['settings']
for size in sorted(set(r['sampleSize'] for r in sample)):
    s = [r for r in sample if r['sampleSize']==size]
    print(size,len(s),stats.mean(sum(x['observed'] for x in r['coverageByDatabase'].values())/sum(x['pool'] for x in r['coverageByDatabase'].values()) for r in s),set(r['confusionMatrix']['TP'] for r in s))
held = [r for r in json.loads(read(R/'semantic/summary.json'))['records'] if r['dataset']!='sample_supplies' and r['category']!='OOS_UNSCORED']
print('held out',Counter((r['category'] if r['ambiguous'] else 'clear',r['baseline'],r['ask']) for r in held))
for s in json.loads(read(R/'verifier-ablation/pilot.json'))['settings']:
    print(s['id'],Counter((r['expectedCompliant'],r['compliant']) for r in s['decisions']))

