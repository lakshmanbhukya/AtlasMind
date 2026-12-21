"""Run the historical checks with their respective manuscript and line endings."""
from hashlib import sha256
from pathlib import Path
from shutil import copyfile, copytree
from subprocess import run
from sys import executable
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[3]
BASE = ROOT / 'eval2/camera_ready/baseline'
ARCHIVE = BASE / 'accepted-baseline.zip'
REVISED = {
    'manuscript/main.tex',
    'eval2/runners/aggregate.js',
    'eval2/benchmark/kappa.js',
    'eval2/runners/e2e_eval.js',
    'eval2/runners/run_benchmark_comparison.js',
    'eval2/runners/run_fair_comparison.js',
    'eval2/runners/run_targeted_reeval.js',
    'eval2/reproducibility/REPRODUCIBILITY.md',
    'server/package.json',
    'server/package-lock.json',
}


def verify(work):
    if sha256(ARCHIVE.read_bytes()).hexdigest() != '98d31e1c76602f03780c01e4cff611781cc78bc0e62acbc071f145694b8e7992':
        raise ValueError('Unexpected accepted archive digest')
    camera = work / 'eval2/camera_ready'
    copytree(BASE, camera / 'baseline')
    copytree(BASE.parent / 'results', camera / 'results')
    with ZipFile(ARCHIVE) as archive:
        for name in archive.namelist():
            dest = work / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            if name in REVISED:
                dest.write_bytes(archive.read(name))
            elif name == 'eval2/benchmark/disagreements.csv':
                archived = archive.read(name)
                current = (ROOT / name).read_bytes()
                if current.replace(b'\r\n', b'\n') != archived.replace(b'\r\n', b'\n'):
                    raise ValueError(f'Unexpected benchmark content: {name}')
                dest.write_bytes(archived)
            else:
                copyfile(ROOT / name, dest)

    print('Phase 25A with archived revisions:', *sorted(REVISED), flush=True)
    run([executable, camera / 'results/execution-correctness/verify.py'], cwd=work, check=True)

    print('Phase 32 with the illustrated manuscript', flush=True)
    copyfile(ROOT / 'archive/publication/illustrated-original.tex', work / 'manuscript/main.tex')
    copytree(ROOT / 'evaluation_progress/data', work / 'evaluation_progress/data')
    audit = camera / 'verification/auditPhase32.py'
    audit.parent.mkdir(exist_ok=True)
    copyfile(Path(__file__).with_name(audit.name), audit)
    run([executable, audit], cwd=work, check=True)

    print('Current runners with LF manifest inputs', flush=True)
    copytree(ROOT / 'eval2/runners', work / 'eval2/runners', dirs_exist_ok=True)
    for name in ('benchmark/test_split.jsonl', 'schemas/schemas_snapshot.json'):
        path = work / 'eval2' / name
        path.write_bytes(path.read_bytes().replace(b'\r\n', b'\n'))
    run(['node', 'eval2/runners/verify_integrity.js'], cwd=work, check=True)


if __name__ == '__main__':
    with TemporaryDirectory(prefix='atlasmind-history-') as directory:
        verify(Path(directory))
