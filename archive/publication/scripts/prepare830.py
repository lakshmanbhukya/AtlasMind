from pathlib import Path
import re,shutil
m=Path('manuscript')
p=m/'main.tex'
s=p.read_text()
s=s.replace('We annotated 330 requests across three databases.', 'The benchmark contains 330 human-annotated requests across three databases.').replace('With one simulated reply per method,','With at most one simulated reply per interactive method,')
refs=re.findall(r'^\\bibitem.*$',s,re.M)
assert len(refs)==9
s=s.replace('\n'.join(refs),'\n'.join(refs[i] for i in [5,2,1,4,0,3,6,8,7]))
p.write_text(s)
d=Path('archive/publication/final830')
d.mkdir(exist_ok=True)
shutil.copy(m/'svproc.cls',d)
b=(m/'bars.tex').read_text()
pictures=re.findall(r'\\begin{tikzpicture}.*?\\end{tikzpicture}',s+b,re.S)
assert len(pictures)==3
preamble=s.split(r'\input{bars.tex}')[0]+b.split(r'\newcommand{\tradeoffs}')[0]
(d/'art.tex').write_text(preamble+r'\begin{document}\pagestyle{empty}'+ '\n'+r'\clearpage'.join(r'\noindent\makebox[\linewidth][c]{%'+ '\n'+pic+'}\n' for pic in pictures)+r'\end{document}')
