from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import shutil,re
n='830-SmartCom 2027'
d=Path('archive/publication/walk830')/n
d.mkdir(exist_ok=True,parents=True)
m=Path('manuscript')
s=(m/'main.tex').read_text().replace(r'\input{bars.tex}',(m/'bars.tex').read_text())
print(len(s.split(r'\begin{abstract}')[1].split(r'\keywords')[0].split()))
assert set(re.findall(r'\\cite\{([^}]+)',s))==set(re.findall(r'\\bibitem\{([^}]+)',s))
(d/(n+'.tex')).write_text(s)
shutil.copy(m/'svproc.cls',d)
shutil.copy('archive/publication/main.pdf',d/(n+'.pdf'))
out=Path('output/submission/walkthrough')
out.mkdir(exist_ok=True)
shutil.copy(d/(n+'.pdf'),out)
with ZipFile(out/(n+'.zip'),'w',ZIP_DEFLATED) as z:
 for p in d.iterdir(): z.write(p,n+'/'+p.name)
with ZipFile(out/(n+'.zip')) as z:
 assert z.testzip()==None
 for p in z.namelist():
  if not p.endswith('.pdf'):z.extract(p,'archive/publication/walkcheck830')
 print(z.namelist())

