# AMB-MQL · SmartCom 2027 · Paper 830

Internal review, 16 December 2026. Keep this note outside the submission ZIP.

**Recommendation** — Prepare registration now. Obtain all authors' approval before emailing the final package. Aim for 18–19 December. The acceptance letter sets 21 December 2026 for both steps and gives no cutoff time.

## Reviewer coverage in the [current PDF](../submission/final/830-SmartCom%202027.pdf)

| Request | Pages | Finding |
| --- | --- | --- |
| R1 · Integrated method and benchmark | 1–5 | Worked ranking example and annotation procedure retained. Distinguishes 330 annotated, 318 scored, 100 end-to-end and 25 uniform comparison requests. |
| R1 · Semantic similarity and context | 7–8 | Tested. The combined detector recovered 23/26 paraphrases and 5/5 grouping cases with 59/249 false prompts. The grouping rules benefited from seeing those cases. Keep the exploratory qualification. |
| R1 · Additional models and datasets | 6–10 | Partial. Matched GPT-OSS sizes cover 25 sales questions. Detector tests span three databases. The other models use different settings and the targeted rerun is disclosed. No matched full replication on additional databases. |
| R1 · Sensitivity and ablations | 7–8 | Document counts, token windows and three verifier checks tested. Independent labels for generated rankings remain unavailable. |
| R1 · Reproducibility | 3–4, 6–8 | Table 1 and surrounding text describe models, provider, splits, generation settings, examples, reply budgets, verifier and software. Missing historical settings are explicit. |
| R1 · Springer layout | 1–10 | Single column, no running headers, footers or page numbers. Author correspondence appears as a title-page footnote. |
| R2 · System and interaction costs | 2–7 | Original C2 used the baseline gate without verification. Silent choices fell from 25/38 to 7/38 while clear interruptions rose from 6/62 to 40/62. |
| R2 · Human participation | 9–10 | Proposed only. One developer's recollection gives context. It cannot establish measured user satisfaction or time savings. |
| R2 · Security | 2, 5 | Partial. The text reports authenticated encryption for new records and existing author-designed tests. Independent assessment and automated nested testing remain open. |
| R2 · Full extension | 3–7 | Completed with validated examples and one simulated reply per interactive method. Silent choices fell from 31/38 to 10/38. Interruptions rose from 2/62 to 13/62. Three cases remained unresolved. Only 25 C2 cases received a verifier verdict. Strict agreement was inconclusive at 17/81 versus 14/81. |
| R2 · Distinction from prior work | 1–2, 9 | Addressed in related work. Make the contribution easier to find in the introduction with the wording below. |

## Final build verification

SVProc's author–year option produces an alphabetized, unnumbered bibliography. All nine references are cited. The introduction distinguishes detection, verification and execution. Page 6 explains the reference limit. The walkthrough omits the unlogged query count. Independent assessment, automated adversarial evaluation and participant research remain proposals.

The abstract has 151 whitespace-separated words. The body has approximately 3,752 tokens including tables, captions and declarations. All ten pages were inspected. A clean build from the ZIP matched all ten renders at 1,050 pixels on the long edge. Fontconfig and vertical spacing warnings remained without visible clipping.

ZIP SHA-256 — 9f026ddf24ffa7d80b068da1a59859394e19a52558e149e6a7318fbe8ace934c

## Submission checks

- [ ] Confirm originality, permissions, author approvals, disclosures, corresponding author in EasyChair and presenter.
- [ ] Complete [registration](https://www.smartcomconference.com/registration) and save the transaction reference. Email only the current ZIP and required payment details to support@smartcomconference.com with subject “Final Submission SmartCom 2027 - 830, Goa, India.” Save the sent copy.
- [ ] Watch for payment confirmation and the Consent to Publish form. Arrange the oral presentation and monitor the corresponding author's inbox for the 72-hour proof window.

Scope of verification — Checked saved run hashes and cohort totals, cross-checked the interaction summary and recounted selected detector, verifier and secondary scoring results. No new inference, independent security evaluation, plagiarism scan or full external bibliography audit was performed.

