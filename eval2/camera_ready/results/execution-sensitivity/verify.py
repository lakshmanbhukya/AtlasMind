"""Independent count and paired audit, run from execution-sensitivity."""
import csv
import hashlib
import json
import math
from collections import Counter
from pathlib import Path
import sys

base = Path(__file__).resolve().parent
run = base / 'run-001'


def load(name):
    return json.loads((run / name).read_text(encoding='utf8'))


def rows(name):
    return [json.loads(line) for line in (run / name).read_text(encoding='utf8').splitlines()]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def output(name, text):
    path = run / name
    if '--write' in sys.argv and not path.exists():
        path.write_bytes(text.encode())
    assert path.read_bytes() == text.encode(), name


for file in ['manifest.json', 'fixtures/checkpoint.json', 'fixtures/validated.json', 'review/index.json']:
    for name, sha in load(file)['hashes'].items():
        assert digest(run / name) == sha, name
for name, sha in load('inventory.json')['files'].items():
    assert digest(base.parents[3] / name) == sha, name
assert digest(run / 'review/private/key.json') == load('review/index.json')['keyHash']
keys = load('review/private/key.json')
assert len(keys) == len({k['code'] for k in keys}) == len({(k['group'], k['id']) for k in keys}) == 243
for k in keys:
    packet = load('review/packets/' + k['code'] + '.json')
    assert packet['code'] == k['code'] and packet['pipeline']
    assert not {'model', 'condition', 'score', 'diagnosis', 'id'} & packet.keys()

decisions = {(r['model'] + ' ' + r['condition'], r['id'], r['view'], r['fixture']): r
             for r in rows('decisions.jsonl')}
questions = rows('questions.jsonl')
q = {(r['group'], r['id'], r['view'], r['set']): r for r in questions}
assert len(decisions) == len(rows('decisions.jsonl')) == 6000
assert len(q) == len(questions) == 4500
order = ['excluded', 'disagreement', 'failure', 'unresolved', 'indeterminate', 'agreement']
for (group, identity, view, fixtures), row in q.items():
    statuses = [decisions[group, identity, view, f]['status'] for f in fixtures]
    assert row['outcome'] == min(statuses, key=order.index)
    if fixtures == 'AB' and q[group, identity, 'S0', fixtures]['outcome'] == 'agreement':
        assert row['outcome'] == 'agreement'
    if view == 'S0' and fixtures == 'AB':
        assert (row['outcome'] == 'agreement') == (q[group, identity, 'S2', fixtures]['outcome'] == 'agreement')
for f in 'ABCD':
    assert Counter(r['execution'] for r in decisions.values() if r['fixture'] == f and r['view'] == 'S0') == {
        'executed': 367, 'failed': 5, 'unresolved': 3}
with (run / 'transitions.csv').open() as fh:
    transitions = list(csv.DictReader(fh))
assert len(transitions) == len({(r['fixtures'], r['group'], r['id']) for r in transitions}) == 1125
for r in transitions:
    for v in ['S0', 'S1', 'S2', 'S3']:
        assert r[v] == q[r['group'], r['id'], v, r['fixtures']]['outcome']

metrics, paired = load('metrics.json'), load('paired.json')
assert len(metrics['excluded']) == 19
ids = [r['id'] for r in rows('intent.jsonl')]
assert len(set(ids)) == len(ids) == 81
matched = {r['id'] for r in questions if r['matched']}
assert len(matched) == 25 and matched <= set(ids)
assert sum(q['120b C2', i, 'S0', 'AB']['ambiguous'] for i in matched) == 10
tables = [r'\begin{tabular}{llrrrrrrr}', r'\hline',
          r'Data & Rule & C0a & C0b & C2 & Gain/loss & $\Delta$ (pp) & 95\% CI & $p$ \\', r'\hline']
checks = totals = 0
for fixtures in ['AB', 'CD', 'ABCD']:
    for view in ['S0', 'S1', 'S2', 'S3']:
        for cohort in ['full', 'matched']:
            label = '/'.join([fixtures, view, cohort])
            eligible = ids if cohort == 'full' else [i for i in ids if i in matched]
            wins = {}
            for group, result in metrics[label].items():
                outcomes = {i: q[group, i, view, fixtures]['outcome'] for i in eligible}
                tally = Counter(outcomes.values())
                for state in order[1:]:
                    assert result['counts'][state]['events'] == tally[state]
                    assert result['counts'][state]['n'] == len(eligible)
                wins[group] = {i for i, status in outcomes.items() if status == 'agreement'}
                totals += 1
            for name, result in paired[label].items():
                fixed, change = name.split()
                after, before = change.split('-')
                a, b = ([wins[fixed + ' ' + c] for c in [before, after]] if fixed in ('120b', '20b')
                        else [wins[m + ' ' + fixed] for m in [before, after]])
                assert sorted(b - a) == sorted(result['gains'])
                assert sorted(a - b) == sorted(result['losses'])
                n = len(a ^ b)
                p = min(1, 2 * sum(math.comb(n, i) for i in range(min(len(a - b), len(b - a)) + 1)) / 2**n)
                assert math.isclose(p, result['p'])
                assert math.isclose((len(b) - len(a)) / len(eligible), result['delta'])
                checks += 1
            if cohort == 'full':
                r = paired[label]['120b C2-C0b']
                lo, hi = r['ci95']
                fields = [fixtures, view, *[str(len(wins['120b ' + c])) for c in ['C0a', 'C0b', 'C2']],
                          f"{len(r['gains'])}/{len(r['losses'])}", f"{100*r['delta']:+.1f}",
                          f"[{100*lo:+.1f}, {100*hi:+.1f}]", f"{r['p']:.4f}"]
                tables.append(' & '.join(fields) + r' \\')
    tables.append(r'\hline')
tables.append(r'\end{tabular}')
assert (totals, checks) == (108, 108)
output('tables.tex', '\n'.join(tables) + '\n')
print('Verified 6000 fixture decisions, 4500 question rows, 243 packets,', totals, 'groups and', checks, 'contrasts')
if '--tables' in sys.argv:
    sys.exit(0)
files = [f for f in base.glob('*') if f.suffix in ('.cjs', '.py')]
files.extend(f for f in run.rglob('*') if f.is_file() and f.name != 'sha256.json' and f.suffix not in ('.log', '.aux'))
output('sha256.json', json.dumps({p.relative_to(base).as_posix(): digest(p) for p in sorted(files)}, indent=2) + '\n')

