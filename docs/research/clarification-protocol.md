# Phase 07 clarification protocol

The [extension protocol](../../eval2/camera_ready/clarificationProtocol.js) joins the [frozen query labels](../../eval2/camera_ready/benchmark/queries.jsonl) to the [reviewed simulator intentions](../../eval2/camera_ready/benchmark/reference_manifest.jsonl). It exposes `runClarificationProtocol({ queryId, condition, execute })`. The runner supplies an engine callback and provides the database, model and other evaluation settings through that callback. With the current engine, set `EVAL_MODE=1` and merge the protocol's `evalOptions` after the runner defaults so its gate and final-mode controls take precedence. The historical runners and clarification simulator retain their archived behavior.

## What each condition receives

| Condition | Initial request | After a clarification request |
| --- | --- | --- |
| C0a | Frozen question in final query mode with the gate disabled | Zero replies. An unexpected request is recorded as a protocol violation. |
| C0b | Frozen question with the gate disabled and model clarification enabled | At most one simulator reply, followed by final query mode. |
| C2 | Frozen question with the gate and model clarification enabled | The same reply policy and final query mode as C0b. |

For an ambiguous question with an approved answer, the reply selects the exact schema field when offered. If the metric is absent and the card offers Other, it supplies the reviewed field through Other. For an open-ended request, it supplies the same field and natural-language interpretation. The [engine's validator](../../server/src/services/ambiguityGate.js) normalizes Other to the same field as a direct selection. A shared clarification ID and the reviewed natural-language sentence produce the same information in the generation prompt across reply modes. The prompt uses the original question, this sentence, and the validated field. The reference pipeline stays in the scoring manifest.

A clarification on a clear query bypasses further clarification and resubmits the original question. This applies to all 17 IDs with obsolete design intentions. The protocol records `analytics-0185`, `analytics-0187` and `analytics-0188` as unresolved if clarification is requested, because these IDs lack an approved answer. A closed card with neither the approved field nor Other also stays unresolved. A repeated request, an error, or a missing pipeline after the one permitted reply ends the attempt with an explicit reason. The trace records the initial request source, the reply mode, and the first clarification turn even when the simulated user gives no reply.

## Verification

The [Jest tests](../../server/src/__tests__/cameraReadyClarification.test.js) exercised the real gate, query engine and Groq prompt builder with a mocked provider and database. An offered gate selection and a model request answered via Other or open text produced identical final provider messages for the quantity-ranking example. C0a made a single final-mode provider request. Prompt checks covered the reviewed intent, reference pipeline fields, and card wording. The tests used empty few-shot retrieval. Example leakage and the full condition configuration remain part of Phases 08 and 09.

A separate forced-question audit exercised all 100 IDs in each clarification-enabled condition. Each produced 62 clear-query bypasses, 35 approved Other replies and three unresolved requests without a reply. These are routing checks under controlled inputs. Actual clarification frequencies and costs require inference runs.

From `server/`, run the new tests and the existing schema and mode tests together.

```powershell
node node_modules/jest/bin/jest.js --runInBand --runTestsByPath src/__tests__/cameraReadyClarification.test.js src/__tests__/schemaClarification.test.js src/__tests__/configsMode.test.js
```
