from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import sys,re,shutil
sys.path.insert(0,'archive/publication/lib31')
from pypdf import PdfReader
n='830-SmartCom 2027'
d=Path('archive/publication/final830')
m=Path('manuscript')
s=(m/'main.tex').read_text().replace(r'\input{bars.tex}',(m/'bars.tex').read_text())
assert set(re.findall(r'\\cite\{([^}]+)',s))==set(re.findall(r'\\bibitem\{([^}]+)',s))
print('abstract',len(s.split(r'\begin{abstract}')[1].split(r'\keywords')[0].split()))
pdf=Path('archive/publication/main.pdf')
assert len(PdfReader(pdf).pages)==10
assert not re.search('Overfull|undefined|Missing character|too large for page',pdf.with_suffix('.log').read_text(errors='replace'))
out=Path('output/submission/proof')
out.mkdir(exist_ok=True)
shutil.copy(pdf,out/(n+'.pdf'))
with ZipFile(out/(n+'.zip'),'w',ZIP_DEFLATED) as z:
 z.write(pdf,n+'/'+n+'.pdf')
 z.writestr(n+'/'+n+'.tex',s)
 z.write(m/'svproc.cls',n+'/svproc.cls')
 for p in sorted((d/'Figures').glob('Figure-*.pdf')):
  z.write(p,n+'/Figures/'+p.name)
with ZipFile(out/(n+'.zip')) as z:
 assert len(z.namelist())==6 and z.testzip()==None
 assert z.read(n+'/'+n+'.pdf')==(out/(n+'.pdf')).read_bytes()
 for p in z.namelist():
  if not p.endswith('.pdf'):z.extract(p,d/'proofcheck')
 print(z.namelist())

