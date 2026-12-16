from pathlib import Path
import re
s=Path('archive/publication/nine-v1.tex').read_text(encoding='utf8')
s=s.replace(r'\input{charts.tex}',r"""\input{bars.tex}""")
s=s.replace(r'\interactionchart',r'\tradeoffs').replace(r'\modelchart',r'\modelbars')
s=s.replace('Both gates missed all paraphrases.', 'Both gates missed all paraphrases. An exploratory similarity and context test recovered 23/26 but interrupted 59/249 clear requests.')
s=s.replace('Only a post hoc relaxation of ranking length reversed the difference.', 'Only relaxing ranking length post hoc reversed the difference.')
s=s.replace(r'\begin{table}[tb]',r'\begin{table}[!htbp]').replace(r'\begin{table}[htbp]',r'\begin{table}[!htbp]')
s=s.replace(r'\small'+'\n'+r'\begin{tabular}',r'\footnotesize'+'\n'+r'\begin{tabular}')
s=s.replace(r'\section{Related Work}', r'\textbf{Related work.}').replace(r'\textbf{MongoDB generation.}','')
s=s.replace('yu2018spider,','').replace('rfc7519,rfc7518','rfc7519')
s=s.replace('SM3-Text-to-Query spans data models~\\cite{sivasubramaniam2024sm3}, and MultiTEND covers six languages~\\cite{qin2025multitend}. ', '')
s=s.replace(r'DTE locates and explains problematic wording~\cite{wang2023dte}. To resolve ambiguity, Eviza offers visual controls~\cite{setlur2016eviza}, and Sphinteract', 'Sphinteract')
s=s.replace(r'PASCAL considers the cost of acquiring evidence before SQL generation~\cite{yan2026bottleneck}, and CLARITY', 'CLARITY')
s='\n'.join(l for l in s.splitlines() if not l.startswith(r'\bibitem') or l.split('{')[1].split('}')[0] in s.split(r'\begin{thebibliography}')[0])
s=s.replace('supplied a metric. How', 'supplied a metric. How').replace('clear request?\nAMB','clear request?\n\nAMB')
s=s.replace('52.1\\%.\n\\textbf','52.1\\%.\n\n\\textbf').replace('generalization.\n\\textbf','generalization.\n\n\\textbf')
s=s.replace('pipelines.\nWe also','pipelines.\n\nWe also')
s=s.replace(r'\section{Sensitivity and Further Tests}',r'\section{Sensitivity and Further Tests}')
s=s.replace('A quota stop prevented', 'A quota stop prevented')
s=s.replace('the other two using','the other two using')
s=s.replace('the ranking (Fig.', 'the ranking (Fig.')
s=s.replace('The extension froze six examples tested on MongoDB 8.0.8 and checked for benchmark overlap. Retrieval used database and collection. Memory writes were disabled.', 'We disabled memory writes so that earlier requests could not supply examples for later ones.')
s=s.replace('Groq SDK 0.12.0.',r"""Groq SDK 0.12.0.
\par\textbf{Example selection.} The extension retrieves up to three examples from a fixed bank of six by database and collection. These cover receipt counts by weekday, line items without tags, distinct symbols and elapsed days per trade bucket, films produced in at least three countries and missing posters. We tested the examples on MongoDB 8.0.8 and checked them for overlap with benchmark questions. The model receives neither the reference pipeline nor a hidden intent before it asks.
\par\textbf{Counting rules.} Each question contributes once to each condition. A clear request counts as interrupted even if the user can skip the question. We count a silent return only when the system produces a pipeline. If the simulator cannot supply an approved reply, the request can end without a pipeline. Such cases can lower the silence rate without helping the user. We therefore retain them in the interaction denominator and report them separately.""")
def note(label, text):
    global s
    i=s.index(r'\end{tabular}',s.index(r'\label{tab:'+label+'}'))+len(r'\end{tabular}')
    s=s[:i]+r"""\par\smallskip
\begin{minipage}{\linewidth}\footnotesize\raggedright
"""+text+r"""
\end{minipage}"""+s[i:]
note('gate',r"""\textbf{Reading the errors.} A request to count movies by runtime range leaves the interval width open. Asking the user to choose between runtime and rating would still leave the boundaries unknown. A more useful question asks how many minutes each range should cover. This differs from a request to show the leading items, where the missing decision is what to rank by. Both requests can lack a trigger even when the schema lists all the relevant fields.
\par\textbf{Independent wording.} On a separate set of 25 requests written without knowledge of the triggers, the current gate detected one of five ambiguities without a trigger and interrupted none of 15 clear requests. For three of five requests with a missing metric the card offered free text. The replay recorded no selections, so offering this option provides no evidence that users could supply an appropriate field.""")
note('extension',r"""\textbf{What counts as a match.} Consider a product listed on two receipts. A pipeline that counts rows after expanding the items may count the product twice even if the question asks for distinct products. Conversely, grouping by product too early loses the receipt identities needed to count purchases. Varying the data can make those differences visible. Agreement on a finite set of fixtures still cannot establish that two queries always give the same answer.
\par\textbf{Cost accounting.} Reported tokens exclude probes and failed attempts. On the 25 matched sales questions, the larger model used five turns in C2 and none in C0b. The smaller model used nine and six. The verifier passed all five checked rankings for the larger model and five of nine for the smaller one. Both generated pipelines for every request and neither interrupted a clear request. The larger model's 25 records per condition are a subset of the 100, so pooling the two samples would count those questions twice.""")
note('balanced',r"""\textbf{Reading the comparison.} For movies, the combined detector found twelve more ambiguous requests than the extended gate and asked the same number of unnecessary questions. For analytics, six more detections came with three more interruptions. The balance between these outcomes depends on how often users submit clear requests. The equal samples give each database the same weight but do not estimate the frequency of ambiguous requests in use.
\par\textbf{Protocol.} We fitted both the vocabulary and the projections on the training databases in each fold. We selected the balanced subsets for reporting only. All scored questions in the other two databases remained available for training. The extended gate runs once per schema and question regardless of which language model later generates the pipeline. These comparisons therefore measure detection before generation.""")
s=s.replace('Chat and CLI decoding parameters are unknown.',r"""Chat and CLI decoding parameters are unknown.

The original Nemotron C2 run asked on all ten ambiguous prompts but left five unresolved. We retained 63 records and restarted the 12 unresolved cases from their opening questions, supplying the intended field when asked. All 12 returned pipelines and nine passed structural checks. One C0b response no longer asked. Both regeneration and the reply changed, so the revised row cannot serve as independent evidence.""")
s=s.replace('The walkthrough supplies no participant outcomes.',r"""The walkthrough supplies no participant outcomes. The proposed pilot would assign 16 adults to four sequences that vary both task set and method order. Each set includes a lexical cue, a paraphrase, a counting ambiguity and a clear request. Users would give the final answer from the display. We would record unresolved attempts and timeouts as failures and ask for a satisfaction rating after each set.""")
s=s.replace(r'\footnotesize',r'\fontsize{8}{9.5}\selectfont')
s=s.replace('In the uniform comparison the simulator', 'In the uniform comparison the simulator')
s=s.replace('The walkthrough supplies no participant outcomes.', 'The walkthrough supplies no participant outcomes.')
s=s.replace('evidence that users could supply an appropriate field.',"""evidence that users could supply an appropriate field. In the historical run, the baseline gate asked on 22 ambiguous and 37 clear requests. The model interrupted three more clear requests. Replacing the gate alone could still leave a user facing a follow-up question from the model.""")
s=s.replace('those questions twice.',"""those questions twice.
\\par\\textbf{Output identity.} A product name can identify a product but cannot by itself identify a specific purchase of that product. To compare line items we need both the receipt and the position of the item within it. If an answer includes a price and a product name but drops those identifiers, we may be unable to tell which purchase the answer describes. This is why an indeterminate result is not necessarily a wrong answer.""".replace('\\par','\\\\par').replace('\\textbf','\\\\textbf'))
s=s.replace('The extension retrieves up to three examples','The extension retrieves up to three examples')
s=s.replace(r'\\par\\textbf{Output',r'\par\textbf{Output')
s=s.replace('[!htbp]','[!htb]')
s=s.replace(r'\begin{document}',r"""\setlength{\textfloatsep}{10pt plus 2pt minus 2pt}
\setlength{\intextsep}{9pt plus 2pt minus 2pt}
\begin{document}""")
s=s.replace(r'\section{Historical Results}',r'\textbf{Historical results.}').replace(r'\textbf{Gate Evaluation.}','')
s=s.replace(r'\textbf{Related work.}',r'\section{Related Work}')
s=s.replace('For units sold the simulator selects quantity, using free text if absent.', 'For units sold the simulator selects quantity, using free text if absent.')
s=s.replace(r'\par\textbf{Output identity.}',r'\par\textbf{Output identity.}')
Path('manuscript/main.tex').write_text(s+'\n',encoding='utf8')
