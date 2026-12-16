# Nemotron 3 Ultra attempts

On 2026-12-14, the [pilot](pilot_default_reasoning.jsonl) returned one answer using default reasoning and a 2,048-token cap. It is excluded from the comparison.

With the comparison settings, the first C0a query (`supplies-0063`) timed out. A retry returned an empty completion with finish reason `error`. Neither attempt was scored. Resume with `node models/run.js nvidia/nemotron-3-ultra-550b-a55b:free`.

## NVIDIA NIM

On 2026-12-14, the direct NVIDIA endpoint rejected the first C0a request (`supplies-0063`) with HTTP 403, “Authorization failed.” No NIM results were scored on this attempt. Resume with `node models/run.js --nim` once access is available.
