# Phase 34 submission verification

15 December 2026 · SmartCom 2027 · Paper 830

[Corrected submission package](../../output/submission/corrected/830-SmartCom%202027.zip) · [Submission instructions](publication-requirements.md#registration-submission-and-presentation)

The Phase 34 archive passed a clean rebuild and was later removed. The checks and hashes below apply only to that archive. No registration, payment or external submission was performed.

## Package contents

The single folder `830-SmartCom 2027` contains exactly three files.

- `830-SmartCom 2027.pdf` matched the standalone review copy at verification.
- `830-SmartCom 2027.tex` contains the [manuscript](../../manuscript/main.tex) with [Table 1](../../eval2/camera_ready/results/analysis/configuration.tex) inlined, repository comments removed and PDF bookmarks disabled. This avoids a Windows Tectonic error opening the quoted bookmark filename with spaces. The figure and bibliography are already inline.
- `svproc.cls` matches the conference class [verified in Phase 26](publication-requirements.md#phase-26-layout-check-15-december-2026).

No project data, credentials, working files or review attachments are included. Recreate the package if the manuscript or table changes.

## Verification results

| Check | Result |
| --- | --- |
| Authors | All four names, order and email addresses match the [accepted archive](accepted-baseline.md). The title block expands the shared CSE department and institution names and includes Vijayawada, India. Student titles are omitted. |
| Build | Tectonic 0.17.0 completed both builds. The ZIP passed its CRC check. After extraction to a separate directory and removal of the bundled PDF, compiling the two source files reproduced the PDF byte for byte. Standard TeX packages came from the local cache. |
| References | All 16 bibliography keys cited, all five figure/table references resolved. No undefined citations, missing characters or overfull or underfull boxes in the final logs. The system Fontconfig diagnostic persisted. All 16 PDF fonts are embedded. |
| Pages | Inspected pages 1–10. No running heads, footers, page numbers or clipping. Figure 1 is on p. 2, Tables 1–4 on pp. 5, 5, 6 and 7. References begin on p. 9. Extracted text and Poppler renders at 105 dpi matched [Phase 32](final-audit.md) page for page. [Reviewer locations](reviewer-response.md) remain valid. |
| Length | Ten single-column pages including references. Abstract 140 words. The [Phase 31 method](publication-requirements.md#phase-31-length-check) gives 3,532 whitespace tokens from Introduction through Conclusion including headings, tables, captions and notation. |

The [public guidelines](https://www.smartcomconference.com/author-guidelines-for-paper-submission) require 3,500 words or ten pages of main content. The main text ends on page 9. The estimate depends on counting table material and does not establish a prose-only minimum. The organizers' counting method and hard maximum remain unconfirmed. The paper-specific instructions take precedence over generic initial-submission guidance for the deadline and Springer reference style. The draft retains numbered citations. No separate response letter is specified in the recorded instructions.

## Rebuild and integrity

To repeat the historical check with a saved copy of the Phase 34 ZIP, extract it and move the supplied PDF outside the folder before running these commands from the folder containing the TeX file. The cached build requires a populated Tectonic cache. For an initial package download omit `--only-cached`.

~~~powershell
$env:SOURCE_DATE_EPOCH = '1797292800'
tectonic --only-cached --keep-logs '830-SmartCom 2027.tex'
Get-FileHash '830-SmartCom 2027.pdf' -Algorithm SHA256
~~~

| Artifact | SHA-256 |
| --- | --- |
| ZIP | `d78c02f46665b290da32aceabeac893d85782f5529f61e343e0bd6154964a2d7` |
| PDF | `ba1994b4db9311edf20ce709f62a759ada7fa82a963ec7e51c481624ebc1deca` |
