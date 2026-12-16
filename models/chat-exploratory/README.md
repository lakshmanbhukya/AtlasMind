# GPT Sol 6.2 chat-authored replay

On 15 December 2026, the chat assistant authored pipeline and clarification responses for the 25 questions in the [balanced sample](../../eval2/benchmark/balanced_sample.jsonl). The [local adapter](replay.js) supplied those responses to the existing comparative evaluator. The evaluator ran each question through C0a, C0b, and C2, including AtlasMind's gate and the one-turn clarification simulator. The adapter reused a response when the query and its interpretation were the same.

The project owner identified GPT Sol 6.2 as the model that authored the responses. The original records identify the local replay adapter as `chat-authored-exploratory`. They contain no provider-reported model identifier.

| Configuration | Intended matches | Silent assumptions among 10 annotated ambiguous queries | Clarification requests | Unresolved |
| --- | ---: | ---: | ---: | ---: |
| C0a | 23/25 | 10/10 | 0/25 | 0/25 |
| C0b | 24/25 | 1/10 | 9/25 | 0/25 |
| C2 | 24/25 | 0/10 | 10/25 | 0/25 |

All 75 evaluations returned a pipeline. C2 requested clarification five times through the gate and five times through the chat-authored response. Neither clarification-enabled configuration asked a question on the 15 annotated clear cases. The legacy checker rejected `supplies-0007` in all three configurations because it looks for the literal `notepads` and the authored pipeline used `notepad`. The C0a answer to `supplies-0094` ranked by units and failed the intended-metric check.

The responses were authored together in shared chat context and replayed deterministically. They provide an exploratory protocol comparison. They do not establish independent model performance, and the clarification decisions were part of the authored responses. The local evaluator used its mock database and existing pipeline checks. Result-row equivalence, inference latency, and inference token usage were not measured. The token, duration, and call fields in the legacy-format records describe the local replay or are placeholders.

Results are saved in [evaluation records](results/fair_comparison_records.jsonl), the [legacy evaluator summary](results/fair_comparison_summary.json), and the [chat-response trace](results/chat_response_trace.jsonl). The trace retains the user message, the response, the prompt mode, and a digest of the system prompt for each adapter invocation. No external inference calls were made.
