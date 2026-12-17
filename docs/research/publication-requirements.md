# AMB-MQL publication requirements

Phase 01 was completed on 2026-12-14 using the acceptance letter supplied for submission **830**, **AMB-MQL: Ambiguity-Aware Natural Language to MongoDB Query Generation**. The letter confirms oral acceptance at **SmartCom 2027**, the 11th International Conference on Smart Trends in Computing and Communications in Goa, India, with publication in **Springer Lecture Notes in Networks and Systems (LNNS)** subject to registration, camera-ready submission, presentation requirements and publisher checks. [Conference](https://www.smartcomconference.com/) · [Publication](https://www.smartcomconference.com/publication) · [Springer LNNS series](https://link.springer.com/series/15179)

## Camera-ready manuscript

| Item | Requirement for submission 830 |
| --- | --- |
| Deadline | **21 December 2026** for both registration and camera-ready submission. The letter rules out extensions and gives no cutoff time or time zone. Use the paper-specific deadline from section G. Public pages display different dates. [Call for papers](https://www.smartcomconference.com/call-for-papers.php/venue.php) · [Registration](https://www.smartcomconference.com/registration) |
| Template | Use the conference’s Springer proceedings template in single-column format. The conference-hosted LaTeX instructions identify `svproc.cls`. On 15 December 2026 we verified the [conference ZIP](https://www.smartcomconference.com/assets/Latex_Package-OUCpzXnp.zip) and extracted [SVProc 1.3](../../manuscript/svproc.cls) dated 20 July 2016. [Call for papers](https://www.smartcomconference.com/call-for-papers) · [LaTeX instructions](https://www.smartcomconference.com/assets/Latex_Instructions_for_Authors-wt9zecOs.pdf#page=2) |
| PDF and authors | Omit page numbers, headers and footers. Include author names, institutions, cities and email addresses. Omit job titles, photos and biographies. Retain the accepted author list. These rules come from section A of the letter. |
| Length | Section B of the letter sets a fee of ₹1,800 per page above 10 pages after Springer formatting. The current registration form confirms 10 standard pages with extra pages charged separately. A legacy registration page starts charging above eight, so confirm the amount shown for paper 830 before paying. The public author guidelines specify at least 3,500 words or 10 pages for the main content, and the registration page excludes 4–7-page short papers. Use 10 formatted pages including references as a working target and check the main-text word count against the published guidance. A hard maximum and the organizer’s treatment of references and appendices for page charging remain unconfirmed. [Author guidelines](https://www.smartcomconference.com/author-guidelines-for-paper-submission) · [Registration](https://www.smartcomconference.com/registration) · [Legacy fee schedule](https://www.smartcomconference.com/registration_link.php) |
| References and review response | Apply the Springer template’s reference style, cite every bibliography entry in the body, credit permitted reused material and address the reviews in the final manuscript. The public author guidelines also list a maximum of 50 references and 250 words for the abstract. [Author guidelines](https://www.smartcomconference.com/author-guidelines-for-paper-submission) |
| Supplements | The letter specifies a PDF and editable source. It gives no policy on separate research attachments, repository links, or supplementary file formats and limits. |

## Registration, submission and presentation

1. Register one author for paper 830 through the conference registration page. Additional attending coauthors register separately. Keep the payment reference for the final submission. [Conference registration](https://www.smartcomconference.com/registration)
2. Following section C of the letter, name the final PDF and editable source `830-SmartCom 2027` with the appropriate extensions. Put them in a folder of the same name, ZIP it, and email it with the payment reference to `support@smartcomconference.com`. Use the subject `Final Submission SmartCom 2027 - 830, Goa, India.` Include the necessary LaTeX dependencies when packaging the editable source.
3. After payment verification, the organizers send the completed Consent to Publish form. The corresponding author verifies the details, signs and dates it on behalf of the coauthors, and returns a scanned PDF named `CTP SmartCom 2027 – 830.pdf` to the same address with subject `CTP - SmartCom 2027 – 830, Goa, India.` The letter provides 72 hours for proofreading once the publisher sends the proofs.
4. Paper 830 was accepted for an oral presentation. The registered or corresponding author presents, or a coauthor can substitute. If no author can attend, the organizers require prior permission. Physical sessions are on **27 January 2027** at Hotel Vivanta Goa, Panaji. Digital sessions run **28–30 January 2027** on Zoom. The paper’s session assignment, talk and Q&A lengths, and slide or video deadlines remain open. [Conference participation policy](https://www.smartcomconference.com/participation-policy.php) · [Venue](https://www.smartcomconference.com/venue)

The paper-specific requirements above come from the supplied acceptance letter, sections A–G. The public pages corroborate the venue, series and hybrid dates. The page-counting rules and oral presentation details require venue confirmation.

## Phase 31 length check

On 15 December 2026 the Phase 31 draft reached 10 pages including references. The conclusion and first reference appear on page 9. Page 10 contains the remaining references. The [author guidelines](https://www.smartcomconference.com/author-guidelines-for-paper-submission) give a main-content minimum of 3,500 words or 10 pages. The ten-page budget includes references and does not establish ten pages of main content.

Using pypdf 7.4.0, join the extracted pages with newlines, remove line-break hyphenation and split on whitespace from “Introduction” up to “References”. This gives 3,522 tokens including headings, captions, table entries and statistical notation. It excludes the title block, abstract, keywords and bibliography. This is an estimate. Whether the organizers include tables in the word count remains unconfirmed.

Tectonic built the draft with the original SVProc class hash and unchanged typography. All ten pages were inspected. Figure 1 appears on page 2 and Tables 1–4 on pages 5, 5, 6 and 7. All 16 bibliography keys are cited. The final build had no TeX layout or unresolved reference warnings. The system Fontconfig warning persists.

## Phase 26 layout check, 15 December 2026

The conference ZIP has SHA-256 `51a9a27a80d02ac45218abc83f465557ae96cc315adaebcaffe60de3fcdc7e9b`. The unmodified `styles/svproc.cls` has SHA-256 `ddfc1f23edfbb51f13bb6a6e427b63c41cc9a965f08a3bc65e83c81ee9ae9560`. The package's `templates/author.tex` recommends a 70–150 word abstract. The Phase 30 abstract uses 140 whitespace-separated words excluding keywords.

From `manuscript/`, run `tectonic main.tex` (tested with 0.17.0). Keep the relative path to [the configuration table](../../eval2/camera_ready/results/analysis/configuration.tex) intact. This is a working build. Include that input when assembling the submission source.

The Phase 26 draft had ten pages through the conclusion and two pages of references. The first ten pages contain 3,644 PDF word tokens including front matter, tables and equations. This is not a prose-only count. The draft spans ten content pages and exceeds the inclusive planning target by two pages. Recheck after integration in Phase 31.

Inspected all pages. The author block retains the four names in order, four emails and a shared Vijayawada affiliation. No running matter or folios appear. Figure 1 is on page 2, Algorithm 1 on page 3, Table 1 on page 6, Table 2 on page 7 and Tables 3–4 on page 9. All 25 bibliography keys are cited. No unresolved references, overfull boxes, oversized floats or missing glyphs were reported. Tectonic reported a system Fontconfig warning and an encoding warning on line 11 of algorithm.sty. The algorithm and text rendered correctly.
