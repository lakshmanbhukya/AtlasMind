# Publication archive

Edit the [current manuscript](../manuscript/main.tex).

## Modular manuscript

The [legacy source](latex/main.tex) has a separate bibliography and tables. From the repository root, run `node archive/latex/scripts/generate_latex_data.js` to regenerate its tables and macros from the [evaluation summary](../eval2/results/summary.json). This command writes only inside `archive/latex/`.

## Earlier publication builds

The [historical verification command](../docs/research/accepted-baseline.md#verification) checks earlier drafts without overwriting the current manuscript.

[Scripts](publication/scripts/) and [working files](publication/) belong to specific drafts. Run scripts from the repository root in a disposable copy. Several replace `manuscript/main.tex` or submission files. The Phase 34 builder assumes the earlier 16-reference draft. To reproduce the [Phase 32 audit](../eval2/camera_ready/verification/auditPhase32.py) in a disposable checkout, use [the illustrated draft](publication/illustrated-original.tex) as its manuscript input and preserve the benchmark files' original line endings. See the [later revision notes](../docs/research/nine-page-revision.md).

To inspect a PDF without changing it, run `python archive/publication/scripts/count31.py "output/review/main.pdf"`. This requires pypdf. The local `archive/publication/lib31/` installation is ignored by Git and can be recreated with `python -m pip install --target archive/publication/lib31 pypdf==7.4.0`.
