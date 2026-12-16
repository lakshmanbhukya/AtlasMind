# Phase 09 extended framework verification

| Extension condition | Gate | Model clarification | Post-clarification verifier | Pipeline and scope validation |
| --- | --- | --- | --- | --- |
| C0a | Off | Final query mode throughout | Off | On |
| C0b | Off | One simulated reply at most | Off | On |
| C2 | Extended gate with default trigger terms, field binding, collocation guards and a three-token proximity threshold | One simulated reply at most, from either the gate or the model | On when a structured reply produces a pipeline | On |

In this extension, C2 means C2-Extended. The accepted 100-query C2 used the historical baseline gate with the verifier disabled. The extension applies the same fixed few-shot selection to all conditions, and final requests run in final query mode. C2 uses the code's default gate settings even when the evaluation process has gate environment overrides. [Extension protocol](../../eval2/camera_ready/clarificationProtocol.js) · [Accepted baseline audit](artifact-audit.md)

## Gate replay

Replayed all 330 questions on the stored scoped schema and matched all 330 archived extended decisions. Independently joined the older baseline trace by ID, checking question text, dataset and scope in both archives. Across all 330 IDs, 179 stayed clear, 77 changed from ask to clear, and 74 stayed ask. These are decision counts over the full trace. The manuscript gate performance uses 318 scored questions. The older baseline decisions come from the archive, and the historical executable configuration remains unverified. [Replay script](../../eval2/camera_ready/verification/compareGates.js) · [Replay summary](../../eval2/camera_ready/verification/gate-replay-v1.json)

The request path exercised field binding on “highest quantity purchased” and collocation handling on “at least one.” Both went directly to generation. Two controlled variants isolated the proximity boundary. Quantity three tokens from “top” triggered binding, while a four-token separation prompted clarification. “Best-performing products” prompted in C2 before making a provider request. [Request traces](../../eval2/camera_ready/verification/framework-v1.json)

## Verification and pipeline outcomes

After the structured reply selecting units sold, the verifier accepted descending order on the quantity accumulator and flagged a price accumulator or ascending quantity order. It records compliance for analysis. A failed check still reaches pipeline validation and can execute if allowed. The verifier records whether it saw an array unwind and checks the selected metric and sort direction using field and alias heuristics. These checks do not establish the aggregation grain or semantic equivalence. Record the verifier's checked flag with its verdict, since a skipped check carries the default compliant value. [Verifier](../../server/src/services/interpretationComplianceVerifier.js)

The integration test ran the actual engine, gate, prompt builder, verifier and pipeline validator. It mocked Groq transport, schema profiling with the frozen snapshot, and database results. Each condition validated a final pipeline. The out-of-scope fixture returned a scope error in diagnostics and made zero execution calls. These traces verify component activation with controlled model outputs. [Integration tests](../../server/src/__tests__/cameraReadyClarification.test.js) · [Recorded traces](../../eval2/camera_ready/verification/framework-v1.json)

Run `node eval2/camera_ready/verification/compareGates.js` to reproduce the gate summary. Set `ATLASMIND_RECORD_FRAMEWORK_TRACE=1` when running the `cameraReadyClarification` Jest suite to regenerate the request traces.
