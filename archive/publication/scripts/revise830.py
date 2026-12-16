from pathlib import Path
s=Path('archive/publication/prior830.tex').read_text()
def span(a,b,t):
 global s
 i=s.index(a); j=s.index(b,i)
 s=s[:i]+t+s[j:]
def sub(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b)
span('When asked for',r'\keywords',r'''When a customer asks for the ``top products,'' should a database rank them by price or by units sold? AMB-MQL checks the MongoDB schema for competing interpretations and asks the user to choose a metric. We annotated 330 requests across three databases. On the 318 requests we scored, extending the ambiguity gate reduced unnecessary questions from 112/249 (45.0\%) to 35/249 (14.1\%). Both gates missed all 26 paraphrases. An exploratory detector found 23 of them but interrupted 59 of 249 clear requests. In a separate experiment on 100 requests, the model returned a pipeline without asking on 25 of 38 ambiguous requests (65.8\%). Adding the baseline gate without verification reduced these silent assumptions to 7/38 (18.4\%). In a second run on the same requests, both methods could receive one simulated reply. Adding the extended gate and verifier reduced silent assumptions from 31/38 to 10/38 and increased interruptions from 2/62 to 13/62. In both experiments the reduction came entirely from requests containing known ranking terms. On synthetic data, the two methods matched reference results on 17 and 14 of 81 questions, respectively. The difference was inconclusive and changed direction when we later allowed extra rows after a correct ranking.
''')
sub('AMB-MQL offers choices from sampled fields before generation and traces a structured choice through the ranking',r'''A sample document tells us that a sale has both a price and a quantity. It cannot tell us which one the manager meant. AMB-MQL uses the field names to phrase a clarification before it generates a query. When the user selects a field, the system can trace that choice through the ranking''')
sub(r'\textbf{When to ask.}',r'''\textbf{When to ask.}
The ambiguity gate is a set of rules that decides whether to ask a question before the language model sees the request.''')
sub('The card offers up to four fields, free text and bypass. For units sold the simulator selects quantity, using free text if absent.',r'''For ``top products,'' the system can ask, ``Should I rank products by price or by quantity sold?'' The user can select one of up to four fields, type a reply or skip the question. If the intended measure is units sold, our simulator selects quantity or types the answer if that field is missing.''')
sub('Trigger words define the lexical class, so perfect lexical recall follows from construction.',r'''We call a request \emph{lexical} if it contains a ranking term on the gate's list, such as ``highest.'' A \emph{paraphrase} asks for a similar ranking in other words, as in ``Show the leading items.'' A \emph{grouping ambiguity} leaves the unit unspecified. For example, ``Count movies by type and release period'' could mean by year or by decade.''')
span(r'\caption{Reproducibility',r'\par\textbf{Example selection.',r'''\caption{Study settings. Counts give ambiguous and clear requests per condition. Groq served both GPT-OSS models.}
\label{tab:run-settings}
\centering
\fontsize{8.5}{10}\selectfont
\begin{tabularx}{\linewidth}{@{}ll>{\raggedright\arraybackslash}X@{}}
\toprule
Study and model & Requests & Clarification and scoring \\
\midrule
Gate only & 69 and 249 & No language model. We scored both gates on three databases before generation. \\
Original GPT-OSS 120B & 38 and 62 & Three databases. C0b recorded no replies. C2 used the baseline gate with selection or bypass and no verifier. We counted silent assumptions and interruptions. \\
Uniform GPT-OSS 120B & 10 and 15 & Sales only. One simulated reply. C2 used the extended gate with an unrecorded window. We checked ambiguous pipelines with the verifier and clear ones with legacy rules. \\
\midrule
Extended GPT-OSS 120B & 38 and 62 & Same 100 requests. One simulated reply. C2 used the extended gate and verified structured choices. We scored interaction and pipeline structure. \\
Extended GPT-OSS 20B & 10 and 15 & Same 25 sales requests and protocol as the corresponding 120B subset. We checked execution separately on saved pipelines. \\
\bottomrule
\end{tabularx}\par
\smallskip
\begin{minipage}{\linewidth}
\raggedright\fontsize{8.5}{10}\selectfont
\textbf{Generation.} C0a generates a pipeline directly. In C0b the model decides whether to ask. C2 checks the gate first and still lets the model ask. Reply limits apply to C0b and C2. The gate replay and extensions used a three-token window. Earlier runners specify temperature 0.1 but lack records of top-$p$, token limits, examples and software versions. Extensions used temperature 0.1, top-$p$ 1, a 2,048-token limit, Node.js 24.17.0 and Groq SDK 0.12.0. We left seed and reasoning effort unspecified.
''')
sub(r'\textbf{Historical results.}',r'''\section{Original Experiments}
\textbf{How often did the gate ask?}
Recall measures how many ambiguous requests the gate flagged. Precision asks the reverse question. Of the requests it flagged, how many were ambiguous? The baseline asked 150 times and found 38 ambiguities. The extended gate found the same 38 in 73 attempts.''')
span(r'\caption{Gate performance',r'\textbf{Historical generation.}',r'''\caption{Gate decisions before generation. Each fraction gives the count out of the relevant requests. Brackets give 95\% Wilson confidence intervals in percent.}
\label{tab:gate}
\fontsize{8.5}{10.5}\selectfont
\begin{tabular*}{\linewidth}{@{\extracolsep{\fill}}lrr@{}}
\toprule
What the gate detected & Baseline & Extended \\
\midrule
Known ranking term (lexical) & 38/38 [90.8, 100] & 38/38 [90.8, 100] \\
Other wording (paraphrase) & 0/26 [0, 12.9] & 0/26 [0, 12.9] \\
Unspecified grouping interval & 0/5 [0, 43.4] & 0/5 [0, 43.4] \\
All ambiguities (recall) & 38/69 [43.4, 66.2] & 38/69 [43.4, 66.2] \\
\midrule
Necessary questions (precision) & 38/150 [19.0, 32.8] & 38/73 [40.8, 63.1] \\
Clear requests left alone (specificity) & 137/249 [48.8, 61.1] & 214/249 [81.1, 89.7] \\
Clear requests interrupted & 112/249 [38.9, 51.2] & 35/249 [10.3, 18.9] \\
F1 (harmonic mean of precision and recall) & 34.7\% & 53.5\% \\
\bottomrule
\end{tabular*}
\end{table}

Both gates found 55.1\% of the ambiguities and missed the same 31 requests. The lexical category uses the gate's own vocabulary, so finding all 38 tells us little about unfamiliar wording. Precision rose from 25.3\% to 52.1\% because the extended gate asked fewer unnecessary questions.

''')
sub('The baseline gate without verification reduced silence from 25/38 to 7/38',r'The baseline gate without verification reduced silent assumptions from 25/38 (65.8\%) to 7/38 (18.4\%)')
sub('Paraphrase silence stayed at 7/16.', 'Both methods returned a pipeline without asking on seven of the 16 paraphrases.')
span('By original design labels','\\textbf{Uniform comparison.',r'''The original test design classified 55 requests as ambiguous. Under those labels, C0a made 55 silent assumptions, C0b made 36 and C2 made eight. We use the annotators' 38 ambiguous requests for the main comparison. On the 45 originally clear requests, a legacy check incorrectly required a price field even for unrelated filters. Correcting that check raised the pass counts from 36, 36 and 35 to 45 in each condition. The runner used a mock database, so these checks tell us only about pipeline structure.

''')
sub('On 25 sales requests the three conditions passed 21, 20 and 20 pipeline checks.', 'On 25 sales requests, C0a passed 21 pipeline checks. C0b and C2 each passed 20.')
sub('Silence affected 10, six and two of ten ambiguous requests.', 'Of ten ambiguous requests, C0a answered all ten without asking, C0b answered six and C2 answered two without asking.')
span(r'\caption{GPT-OSS 120B extension.',r'\textbf{Ranking length.}',r'''\caption{GPT-OSS 120B with at most one simulated reply per interactive method. We checked results on 81 requests with references and counted interactions on all 100.}
\label{tab:extension}
\small
\renewcommand{\arraystretch}{1.16}
\begin{tabular*}{\linewidth}{@{\extracolsep{\fill}}lrrr@{}}
\toprule
Outcome & Direct & Model may ask & Gate + model \\
 & C0a & C0b & C2 \\
\midrule
Strict match on both datasets & 23/81 & 17/81 & 14/81 \\
Match allowing extra rows (post hoc) & 23/81 & 22/81 & 31/81 \\
\midrule
Silent assumptions & 38/38 & 31/38 & 10/38 \\
\quad Known ranking term & 22/22 & 21/22 & 0/22 \\
\quad Paraphrase & 16/16 & 10/16 & 10/16 \\
Clear requests interrupted & 0/62 & 2/62 & 13/62 \\
Requests left unresolved & 0/100 & 0/100 & 3/100 \\
Mean clarification turns per request & 0.00 & 0.09 & 0.41 \\
Mean reported generation tokens & 2,436 & 2,628 & 2,487 \\
\bottomrule
\end{tabular*}
\end{table}

\textbf{Why an answer can be hard to score.}
Suppose the same product appears on two receipts. Counting line items can give two when the user asks for the number of distinct products. Grouping by product too early can lose the information needed to count purchases. A product name and price alone may leave us unable to identify the purchase. For that we need the receipt and the position of the item on it. We counted such indeterminate answers as nonmatches even when the answer might have been correct. Conversely, agreement on two datasets cannot establish that two pipelines always return the same result.

''')
sub('Six of seven losses returned the correct top ten plus eight more products.', 'On six of the seven questions where only C0b matched the reference, C2 returned the correct top ten followed by eight more products.')
sub('Silence fell by 55.3 points',r'With one reply available to each method, C2 made 21 fewer silent assumptions than C0b (Fig.~\ref{fig:interaction}). The rate fell by 55.3 percentage points')
span(r'\textbf{Models.}', 'Each complete exploratory',r'''\textbf{Comparing model sizes.}
We selected the same 25 sales questions for both GPT-OSS models. Ten were ambiguous and 15 were clear. The 120B results come from the 100-question run, so we count each question only once per condition. Both models returned a pipeline for every request and left all clear requests uninterrupted. The 120B model used no clarification turns in C0b and five in C2. The 20B model used six and nine, respectively. The verifier passed all five rankings it checked for 120B and five of nine for 20B. Token counts exclude probes and failed attempts.

Each model matched seven references under C0a and four under C2. Under C0b, 120B matched six and 20B matched five. Figure~\ref{fig:models} shows a different outcome. On the ten ambiguous requests, adding the gate reduced silent assumptions from ten to five for 120B and from four to one for 20B. The smaller model already asked about six of the ten requests on its own.

\textbf{Exploratory comparisons.}
We also tried other models on the same sales questions. The providers, prompts and reply handling differed, so these counts cannot establish a model ranking. ''')
sub('The owner-reported Sol replay','The GPT Sol 6.2 replay, identified by the project owner,')
sub('The latter compares','The neighbor detector compares')
sub('The interval cues were written after inspecting these cases.', 'We wrote the interval rules after seeing the five grouping cases.')
sub('Each cell gives ambiguities detected out of 22 and clear requests interrupted out of 22.', 'Each cell shows two counts, ambiguities found and clear requests interrupted. Each group contains 22 requests.')
sub(r'\begin{tabular}{@{}lrrrr@{}}',r'\begin{tabular*}{\linewidth}{@{\extracolsep{\fill}}lrrrr@{}}')
sub(r'\end{tabular}\par\smallskip',r'\end{tabular*}\par\smallskip')
sub('14 / 4 & 15 / 1 & 14 / 2 & 20 / 7','14 and 4 & 15 and 1 & 14 and 2 & 20 and 7')
sub('9 / 5 & 18 / 4 & 14 / 2 & 21 / 5','9 and 5 & 18 and 4 & 14 and 2 & 21 and 5')
sub('14 / 2 & 15 / 4 & 10 / 1 & 22 / 3','14 and 2 & 15 and 4 & 10 and 1 & 22 and 3')
sub('all three arms','all three conditions')
sub('Of 35 pipelines per arm, 19, 23 and 29 passed in C0a, C0b and C2.', 'The verifier passed 19 of 35 pipelines in C0a, 23 in C0b and 29 in C2.')
sub('It matched 19, 12 and 11 of 81 in the three arms.', 'Of the 81 questions, it found 19 matches in C0a, 12 in C0b and 11 in C2.')
span(r'\textbf{Scope.}',r'\begin{thebibliography}',r'''\textbf{What the gate changed.}
The gate helped when users asked for ``top'' products and left the metric open. Across the 38 ambiguous requests, silent assumptions fell from 25 to seven in the original study and from 31 to ten in the one-reply extension. All of the reduction came from known ranking terms. On paraphrases such as ``Show the leading items,'' the model still had to recognize the ambiguity on its own. Both studies also recorded more interruptions on clear requests.

The exploratory detector found 23 of 26 paraphrases but interrupted 59 clear requests, compared with 35 for the extended gate. Table~\ref{tab:balanced} covers detection across databases. We compared model sizes only on sales data because a quota limit stopped the three-database generation pilot. Many verifier decisions depended on alias tracing and still need independent review. Strict agreement remained inconclusive (17/81 versus 14/81). The six rankings with extra products illustrate why a clarification should also establish how many results the user wants and what each row should represent.

''')
span('We selected the same 25','\\textbf{Exploratory comparisons.',r'''We compared GPT-OSS 120B and 20B on the same 25 sales requests. The 120B results are a subset of the 100. Both models answered all 25 and left all 15 clear requests uninterrupted. In C0b and C2, respectively, 120B used zero and five turns, and 20B used six and nine. The verifier passed five of five checked rankings for 120B and five of nine for 20B. Token counts exclude probes and failed attempts.

Each model matched seven references in C0a and four in C2. In C0b, 120B matched six and 20B matched five. Among ten ambiguous requests, silent assumptions fell from ten to five for 120B and from four to one for 20B (Fig.~\ref{fig:models}).

''')
span('We also tried other','Muse used',r'''Each exploratory run contains 75 records, one per question and condition. Different settings preclude a model ranking. ''')
span(r'\textbf{Reading the comparison.',r'\end{minipage}',r'''On movies, the combined detector found twelve more ambiguities than the extended gate without asking more unnecessary questions. On analytics, six additional detections cost three extra interruptions. Equal samples cannot estimate the prevalence of ambiguity in practice.
\par We fitted the vocabulary and projection on both training databases in full, balancing only the reporting subsets. The gate operates before generation. Across all 318 requests, similarity alone interrupted 37 of 249 clear requests. Combining the rules and similarity found three more paraphrases than context alone at the cost of 23 more interruptions.
''')
span(r'\textbf{A simulated',r'\begin{thebibliography}',r'''\textbf{What a metric menu misses.}
In an AI walkthrough of eight synthetic tasks, two Boston receipts included five pens. Did the user want to count receipts or add up pens? In Denver, pens led in units but pads earned more revenue. No participant took part. Our proposed pilot awaits institutional review. Sixteen adults would compare C0b and C2 across four counterbalanced sequences. Each task set includes a lexical request, a paraphrase, a counting ambiguity and a clear request. We would score answers from the display, count timeouts and unresolved attempts as failures, and record turns, time, clarification usefulness and satisfaction.

\textbf{What the gate changed.}
Silent assumptions fell from 25/38 to 7/38 in the original study and from 31/38 to 10/38 in the extension. Both gains came from known ranking terms and both methods with a gate interrupted more clear requests. The exploratory detector found 23 of 26 paraphrases but interrupted 59 clear requests, compared with 35 for the extended gate.

Table~\ref{tab:balanced} covers detection across databases. A quota limit stopped the three-database generation pilot, leaving matched model comparisons confined to sales. Verifier decisions often depended on alias tracing and need independent review. Strict agreement remained inconclusive (17/81 versus 14/81). The six rankings with extra rows suggest asking how many results the user wants as well as what each row should represent.

''')
span('When a customer',r'\keywords',r'''Should ``top products'' mean the most units sold or the highest price? AMB-MQL uses sampled MongoDB fields to ask which metric the user intends. We annotated 330 requests across three databases. On 318 scored requests, extending the ambiguity gate reduced unnecessary questions from 112/249 to 35/249. Both gates missed all 26 paraphrases. An exploratory detector found 23 but interrupted 59/249 clear requests. Among 100 requests, the baseline gate without verification reduced silent assumptions from 25/38 (65.8\%) to 7/38 (18.4\%) compared with model-led clarification. With one simulated reply per method, the extended gate and verifier reduced silent assumptions from 31/38 to 10/38 and increased interruptions from 2/62 to 13/62. Both gains came from known ranking terms. Strict agreement on synthetic data was inconclusive (17/81 versus 14/81). Allowing extra rows after a correct ranking reversed the difference post hoc.
''')
sub(r'\fontsize{8.5}{10}',r'\fontsize{8}{9.5}')
sub(r'\fontsize{8.5}{10.5}',r'\fontsize{8}{10.5}')
sub('Extended GPT-OSS','Extension GPT-OSS')
sub('Both studies','Both studies') if 'Both studies' in s else None
sub('and both methods with a gate interrupted more clear requests.', 'and both studies recorded more interruptions on clear requests.')
sub('The 100 requests span 81 supplies, 18 analytics and one movie request.',r'The 100 requests include 81 from \ttt{sample\_supplies} (sales), 18 from analytics and one from movies.')
sub('On 25 sales requests, C0a', 'On a separate set of 25 sales requests with the same reply budget for C0b and C2, C0a')
sub('a separate set of 25 sales requests', 'the 25 sales requests in the uniform comparison')
sub('These are verdicts on the same questions, not independently labeled error rates.', 'These counts show how often the verifier changed its decision. We lack independent labels for these pipelines.')
sub('The difference reversed to', 'Under this rule, the difference favored C2 by')
sub('favored C2 by $+11.1$', 'favored C2 by $11.1$')
sub('We compared GPT-OSS', 'We compared GPT-OSS')
sub('No participant supplied a clarification.',r'''No participant supplied a clarification.

We compare three ways to handle the same request. C0a generates a pipeline directly. In C0b the model decides whether to ask. C2 checks the gate first and still lets the model ask. For example, if the gate misses ``leading items,'' the model can still ask what ``leading'' means. We credit that question to the model when we analyze the interaction. It remains a miss when we score the gate alone.''')
sub(r'\textbf{Generation.} C0a generates a pipeline directly. In C0b the model decides whether to ask. C2 checks the gate first and still lets the model ask. Reply limits',r'\textbf{Generation.} Reply limits')
sub('The 318 scored requests comprise','The 318 scored requests comprise')
sub('F1 (harmonic mean of precision and recall)','F1 score')
sub('Precision rose from', 'F1 combines precision and recall using their harmonic mean. Precision rose from')
sub('The gate replay and extensions', 'The gate replay and extensions')
sub('The ambiguity gate is a set of rules that decides whether to ask a question before the language model sees the request.', 'The ambiguity gate uses rules to decide whether to ask for clarification before generation. It needs a list of fields that could supply the missing metric. We build this list from documents because records in the same MongoDB collection can have different fields.')
Path('manuscript/main.tex').write_text(s)

