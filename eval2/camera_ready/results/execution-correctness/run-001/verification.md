# Run 001 verification and handoff · 15 December 2026

The [research report](../../../../../docs/research/execution-correctness.md) separates accepted and extension evidence. [Summary](summary.json) · [Tables](tables.tex) · [PDF](tables-preview.pdf) · [Rendered page](tables-preview.png) · [Test output](final-tests.txt)

## Existing run

From eval2/camera_ready/results/execution-correctness run the following commands with Node 24, MongoDB 8.0.8 and Python 3.13. The live test uses a disposable local instance. The remaining commands verify saved data.

~~~powershell
node --test --test-reporter=spec compare.test.cjs analysis.test.cjs review.test.cjs
node metrics.cjs
node paired.cjs
node report.cjs
node review.cjs
python verify.py
~~~

- All 16 tests passed. Node regenerated the metrics, seeded estimates, analysis and diagnostic classifications in memory and checked them against saved files. No model calls or candidate reruns occurred.
- Python independently checked the ZIP digest against the [baseline record](../../../../../docs/research/accepted-baseline.md), CRCs, entry list and SHA-256 of 71 entries and working originals. The portal submission was unavailable for comparison.
- All ten generation checkpoints matched their SHA-256 records. Prior step hashes and 12 replay batch hashes matched. The reference ledger contains 162 nonempty reads plus 19 exclusions. All 750 candidate keys were unique and reconciled with the decisions. The 25 matched IDs are a subset of the 81 eligible IDs.
- Python rebuilt the nine aggregate rows and all 12 paired differences, discordant sets and exact binomial probabilities from fixture decisions. Intervals were carried from the seeded Node computation and reconciled against the published tables. No second independent bootstrap implementation was used.
- Initial Python verification exposed unstable JSON key ordering. An editing pass also changed the encoding of the contrast arrow. Fixed field ordering and UTF-8 encoding restored exact reproduction under PYTHONHASHSEED 0 and 830. No original result changed.

## Tables and reproduction

For a clean copy follow [replay instructions](reproduce.md), then [analysis](analysis.md) and [review](disagreement-review.md). Use python verify.py --write once to create summary.json and tables.tex in a fresh run with the prior checksum manifests. Verification of this archived run requires the original hashed artifacts. For the standalone preview run the following from run-001.

~~~powershell
tectonic tables-preview.tex
pdfinfo tables-preview.pdf
pdftoppm -scale-to 950 -singlefile -png tables-preview.pdf tables-preview
~~~

Tectonic 0.17.0 initially lacked cached packages. Compilation succeeded after downloading the required TeX resources. A Fontconfig configuration warning did not prevent rendering. Poppler confirmed one page. Visual inspection found readable headings, aligned rows, complete intervals and no clipping. This standalone preview does not validate Springer pagination. The accepted manuscript remains unchanged.

The diagnostic review supports a separate post hoc sensitivity study. Unspecified limits, missing identities, typed replay and fixture coverage remain limitations. No rescoring or manuscript conversion began.
