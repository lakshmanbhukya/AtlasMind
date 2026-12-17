# Phase 24 · Proposed human clarification study

15 December 2026 · Reviewer 2 · **Proposal only**

No one was recruited or enrolled. No participant responses, timings or ratings were collected. The [simulated comparison](statistical-analysis.md) measures interaction counts under scripted replies. Human satisfaction and effectiveness remain unknown.

## Institutional review and consent

[PVPSIT lists an ethics committee](https://www.pvpsiddhartha.ac.in/research_committee.html). Its linked committee PDF could not be retrieved. The [startup policy, page 20](https://www.pvpsiddhartha.ac.in/nisp/PVPSIT-startup%20policy-final.pdf#page=20) discusses research in startups. Its applicability to this academic usability study is unconfirmed. No study-specific approval, exemption or consent record was located. [Springer Nature’s book publishing policy](https://www.springernature.com/la/policies/book-publishing-policies) calls for reporting ethical review, committee identity, applicable reference number and informed consent.

Before inviting volunteers, submit the protocol, recruitment text, data flow and consent materials to the institutional review contact. Obtain a written determination and any required approval. Confirm how to report any exemption with the proceedings editor. Resolve reviewer contact details, compensation, retention, withdrawal deadline and provider processing terms before using the draft below. Keep decisions and signed forms outside Git.

### Draft participant information for review

> We are studying how two assistants ask follow-up questions about sales data. You will try eight fictional tasks and rate your experience in a session of about 25 minutes. Neither your grades nor your employment depend on taking part. You can skip any question or stop without penalty. You may experience frustration or fatigue. There is no promised personal benefit.
>
> Use only the fictional details provided. A model provider will process the task and any clarification you submit. Please leave out personal information. We will record a study code, task outcomes, time, turns and ratings. There is a small risk of recognition from combined data. We plan to publish group summaries only.
>
> Before deciding, review the provider details, compensation, data retention period, withdrawal instructions and independent contact on the approved information sheet. You will receive a copy. Do you freely agree to take part and allow use of your coded data for this research and aggregate publication?

Record an affirmative decision before starting. Stop on refusal. Provide a random withdrawal code. Keep the code mapping apart from encrypted research records with access limited to approved staff. Delete linked records on timely withdrawal. Explain when irreversible aggregation ends that option. Disable raw prompt logging, recordings and analytics for the study. Verify the provider configuration and deletion procedure in a dry run.

## Proposed comparison

Recruit adult volunteers familiar with basic sales reports through a neutral channel outside the investigators’ grading or supervisory relationships. Aim for 16 volunteers in four randomized blocks of four for a feasibility pilot. This target balances orders and carries no statistical power claim. Record broad database experience optionally. Use one unscored practice example on unrelated data.

Compare C0b (model clarification) with C2 (extended gate and verifier). This estimates the combined system difference. Match model version, decoding, examples, schema, interface and one-reply budget using the [frozen protocol](pilot.md). Replace the simulator with a participant. Use an isolated copy of the synthetic sales data. Validate both conditions end to end before enrollment. Record any departure from the frozen configuration.

| Sequence | First four tasks | Second four tasks |
|---|---|---|
| 1 | C0b A | C2 B |
| 2 | C2 A | C0b B |
| 3 | C0b B | C2 A |
| 4 | C2 B | C0b A |

Randomly permute sequences once per enrollment block. Shuffle tasks within each set and retain their order. Reset conversation state between tasks. Hide condition names and withhold correctness feedback until the end. Offer a break between sets.

Each [task record](../../eval2/camera_ready/benchmark/human-study-v1.json) contains a proposed category, fixed opening question, private participant goal and evaluator-only answer. Show the participant the question and goal. Send only the question to the assistant initially. If asked, participants may select an option or use Other to describe the goal in their own words. They may decline to answer. Ask them to report the final product or count from the displayed result. Each sales document is one receipt. Revenue sums price times quantity. These new prompts have no independent ambiguity labels.

## Measures and analysis

| Measure | Recording rule |
|---|---|
| Primary task success | Compare the participant’s final answer with the key after trimming whitespace and ignoring case. Count unresolved requests, system failures and timeouts at 120 seconds as unsuccessful attempts. |
| Query correctness | Separately compare the executed result with the key on the fixture. Two reviewers blinded to condition check scope, metric and grouping against the private goal. Record disagreements and adjudicate before revealing conditions. A matching value alone can be coincidental. |
| Clarification | Record whether a question was shown. For asked tasks, rate “The question helped me express my goal” from 1 (strongly disagree) to 5 (strongly agree). Report the share of asked ambiguous tasks that resolved to the intended interpretation and the share of clear tasks receiving a question. |
| Cost | Measure elapsed seconds from opening submission to final answer or termination, including system delay. Record delay separately. Count clarification replies (0 or 1) and unanswered prompts separately. Exclude ratings and breaks. |
| Satisfaction | After each set ask “How satisfied were you with the assistant for these four tasks?” from 1 (very dissatisfied) to 5 (very satisfied). Allow a skipped rating. |

For each participant with attempts in both conditions, subtract C0b success proportion from C2, then average paired differences with a 95% interval from 10,000 participant-level bootstrap resamples. Report raw counts, denominators and complete-pair sensitivity. Summarize paired median times, mean turns and rating distributions. Keep skipped tasks, missing ratings and withdrawals separate. Never assign a rating to an unasked question. Report enrollment, attrition and results by order descriptively. Small samples, repeated concepts, differing task difficulty and a single toy schema limit generalization.

Run `node eval2/camera_ready/verification/checkHumanStudy.js` from the repository root to verify fixture answers and assignment balance. This checks neither model behavior nor participant understanding.
