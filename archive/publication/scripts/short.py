from pathlib import Path
old=Path('archive/publication/compact.tex').read_text(encoding='utf8').splitlines()
def lines(a,b):
    return '\n'.join(old[a-1:b])
body=lines(1,16)+r"""
\input{charts.tex}
""" + lines(17,40)+r"""
AMB-MQL offers choices from sampled fields before generation and traces a structured choice through the ranking (Fig.~\ref{fig:flow}). We score the gate separately because the model may ask even when the gate misses a cue. We compare executed results because a pipeline can use the intended field but group the wrong records.
""" +lines(46,69)+r"""
\textbf{When to ask.}
We sample five documents per authorized collection and record paths, types and examples. A field present in 5\% of records escapes five independent draws with probability $0.95^5\approx77\%$. The baseline checks 15 ranking terms at word boundaries and looks for competing numeric fields, excluding identifiers and years. The extended gate skips idioms and checks for a bound field or synonym within three tokens. A request for the highest unit price already specifies price.

\textbf{From reply to ranking.}
The card offers up to four fields, free text and bypass. For units sold the simulator selects quantity, using free text if absent. The generator sees the request, schema, rules, examples and reply without a reference pipeline. It expands \ttt{items} with \mq{unwind}, groups by product, sums \ttt{items.quantity} and sorts the sum descending. The verifier traces aliases through projections or one grouping stage. It warns about a wrong metric or direction but can accept an average when the user wants a sum.

\textbf{Safeguards.}
Validation restricts nested stages and collection references to allowed operations and scope. It caps top-level pipelines at 20 stages and adds a 1,000-row limit if absent. Write confirmation binds scope, session, collection and pipeline to a single-use ten-minute token~\cite{rfc7519,rfc7518}. The requester can self-confirm. Historical connection records use AES-256-CBC without integrity tags~\cite{dworkin2001modes}. A later revision writes AES-256-GCM with a fresh 12-byte nonce and 16-byte tag. Tests cover round trips, altered fields and legacy reads. Existing records remain unmigrated.

\section{Experimental Setup}
\textbf{Annotation.}
Each database supplied 110 requests. Sales contain nested items, analytics includes accounts and transactions, and the movie database includes films and comments. Of 330 queries, 83 were labeled ambiguous. Gate scoring excludes 12 temporal ambiguities and counts two grouping cases as clear because their schemas lack competing numeric fields. The 318 scored requests comprise 249 clear and 69 ambiguous cases (38 lexical, 26 paraphrased and five with unspecified grouping intervals).

An intermediate MongoDB user labeled all requests and a beginner labeled 95. The initial pass was unblinded. The first annotator later relabeled eight movie requests blind. Agreement was 93/95 ($\kappa=0.9568$, PABAK 0.9579). Both disagreements came from four additions to the 91 sampled cases ($\kappa=1$ on those 91). Trigger words define the lexical class, so perfect lexical recall follows from construction.

\textbf{Protocols.}
Table~\ref{tab:run-settings} separates the studies. The 100 requests span 81 supplies, 18 analytics and one movie request. Of 55 designed ambiguities, annotators judged 13 lexical and four paraphrased requests clear, leaving 22 lexical and 16 paraphrased ambiguities. No participant supplied a clarification.

""" + lines(114,150)+r"""
In the uniform comparison the simulator selected the intended field or typed the intent, answered open questions in words and bypassed on clear requests. The extension froze six examples tested on MongoDB 8.0.8 and checked for benchmark overlap. Retrieval used database and collection. Memory writes were disabled.

""" + lines(152,178)+r"""
\textbf{Historical generation.}
The baseline gate without verification reduced silence from 25/38 to 7/38 (Fig.~\ref{fig:interaction}). All 18 changes were lexical. Paraphrase silence stayed at 7/16. The paired difference was $-47.4$ percentage points (95\% bootstrap interval $-63.2$ to $-31.6$, exact McNemar $p=7.63\times10^{-6}$). C2 interrupted 40/62 clear requests versus 6/62 for C0b. A separate extended-gate test reported 26/62 but its trace is unavailable.

\interactionchart

By original design labels, recounting silent returns gave 55, 36 and 8 of 55 in C0a, C0b and C2. A legacy check required price on unrelated filters. Correcting it raised structural passes on 45 designed-clear requests from 36, 36 and 35 to 45 in each arm. These saved pipelines came from a mock database.

\textbf{Uniform comparison.}
On 25 sales requests the three conditions passed 21, 20 and 20 pipeline checks. Only five clear requests had query-specific checks. Ten required merely a nonempty pipeline. Silence affected 10, six and two of ten ambiguous requests. Neither interactive method interrupted a clear request. C2 reduced unresolved cases from four to three relative to C0b, while mean turns rose from 0.16 to 0.32.

\textbf{Safety checks.}
The authors tested 247 pipelines and 12 collection names. All 135 adversarial inputs were rejected (Wilson 95\% interval 97.2--100\%) and 124 benign inputs passed (97.0--100\%). Five invalid approval cases were rejected. Regression tests covered connection isolation, duplicate approvals and valid nested reads. Independent assessment and automated generation of nested tests remain open.

\section{Matched Extension}
""" +lines(232,257)+r"""
\textbf{Ranking length.}
Six of seven losses returned the correct top ten plus eight more products. References imposed ten when users gave no count. A post hoc comparison accepted extra rows after a matching prefix on 37 plural rankings with unspecified limits. The difference reversed to $+11.1$ points (95\% interval $+3.7$ to $+19.8$). Extra verified aliases added no matches. Two harder datasets with ties and repeated items reduced strict C0b agreement to 16/81 and left C2 unchanged. One pipeline returned five line items for three receipts.

\textbf{Interaction costs.}
Silence fell by 55.3 points ($p=5.72\times10^{-6}$) entirely on lexical requests. The model initiated all six paraphrase clarifications in C2. Interruptions rose by 17.7 points ($p=0.000977$, both exact McNemar). Mean turns rose by 0.32 (paired bootstrap 95\% interval 0.23--0.42). Three lexical requests lacked approved replies. The verifier passed 24 of 25 checked pipelines. The other 75 requests lacked a verdict. Free text can guide generation without yielding a traceable field.

\textbf{Models.}
On the same 25 sales requests GPT-OSS 120B and 20B each matched seven references under C0a and four under C2. C0b matched six and five respectively. Figure~\ref{fig:models} separates matched runs from exploratory comparisons. Each complete exploratory run contains 75 records for 25 questions counted once per condition. Muse used OpenRouter with low reasoning effort and JSON mode. Nemotron used NVIDIA NIM with medium effort and raw JSON instructions. Both APIs requested temperature 0.1, top-$p$ 1 and 4,096 output tokens. Gemini used Antigravity CLI 1.5.31 in isolated chats. The owner-reported Sol replay reused replies in shared context. Chat and CLI decoding parameters are unknown.

\modelchart

\section{Sensitivity and Further Tests}
\textbf{Schema and context.}
""" + lines(270,272)+r"""
\textbf{Cross-database detection.}
We held out each database in turn and trained balanced logistic regression and a three-nearest-neighbor detector on the other two using word unigrams and bigrams weighted by TF--IDF. The latter compares cosine similarity after 40-component latent semantic analysis (scikit-learn 1.6.1, seed 830). It recovered 22/26 paraphrases but missed all five grouping cases. Combining its positive predictions with contextual rules and explicit interval cues recovered 23/26 paraphrases and 5/5 grouping cases, with 59/249 unnecessary prompts. The interval cues were written after inspecting these cases. Repeated phrasing and this design choice limit transfer claims.

\begin{table}[!htbp]
\centering
\caption{Exploratory detection on equal samples. Each cell gives ambiguities detected out of 22 and clear requests interrupted out of 22. Within database and class we took the first 22 IDs ordered by SHA-256 of \ttt{830/} followed by the ID.}
\label{tab:balanced}
\footnotesize
\begin{tabular}{@{}lrrrr@{}}
\toprule
Database & Extended gate & Logistic & Latent similarity & Combined\\
\midrule
Analytics & 14 / 4 & 15 / 1 & 14 / 2 & 20 / 7\\
Movies & 9 / 5 & 18 / 4 & 14 / 2 & 21 / 5\\
Supplies & 14 / 2 & 15 / 4 & 10 / 1 & 22 / 3\\
\bottomrule
\end{tabular}
\end{table}

\textbf{Verifier ablation.}
""" + lines(274,274)+r"""
We also supplied the intended metric offline to all three arms for 35 ambiguous questions with approved references. Of 35 pipelines per arm, 19, 23 and 29 passed in C0a, C0b and C2. Removing metric binding raised each count to 35. Removing direction checks left counts unchanged. Disabling alias tracing reduced them to zero, two and three. These are verdicts on the same questions, not independently labeled error rates.

\textbf{Separate output audit.}
A second program rescored 243 saved candidates across both fixtures. It required exact receipt ID multisets or ordered identifiers and one exact numeric metric per ranked row, without tie reordering. Missing or extra values could prevent a match. It matched 19, 12 and 11 of 81 in the three arms. This diagnostic reuses the references. Independent judgments remain pending.

""" +lines(276,281)+r"""
\section{Limitations and Conclusion}
\textbf{A simulated beginner's perspective.}
An AI walkthrough of eight synthetic sales tasks illustrated a choice that a metric menu alone cannot express. Two Boston receipts contained five pens. Asking how many purchases of pens occurred could mean two receipts or five units. A useful prompt would ask whether to count receipts or add up pens. In Denver the pen led in units, while the pad earned more revenue. A proposed counterbalanced study would compare C0b and C2 on answer accuracy, clarification usefulness, elapsed time, turns and satisfaction. Institutional review is pending. The walkthrough supplies no participant outcomes.

\textbf{Scope.}
Table~\ref{tab:balanced} compares detectors only. Matched model generation covered just one database. A quota stop prevented an additional three-database pilot. The observed reductions in silent assumptions came entirely from lexical cases, from 25/38 to 7/38 historically and 31/38 to 10/38 in the matched extension. Clear interruptions increased in both. Strict agreement remained inconclusive (17/81 versus 14/81). Future work should specify ranking length and grouping units with users before scoring their answers.

""" +lines(299,318)
Path('manuscript/main.tex').write_text(body+'\n',encoding='utf8')
