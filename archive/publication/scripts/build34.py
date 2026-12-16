import re,zipfile,os,subprocess,hashlib,tempfile,shutil
from pathlib import Path
n='830-SmartCom 2027'
out=Path('output/submission')
out.mkdir(exist_ok=True)
work=Path(tempfile.mkdtemp(prefix='phase34-')).resolve()
print(work,flush=True)
src=Path('manuscript/main.tex').read_text(encoding='utf8').replace('[hidelinks]', '[hidelinks,bookmarks=false]')
table=Path('eval2/camera_ready/results/analysis/configuration.tex').read_text(encoding='utf8')
src=re.sub('^%.*\n','',src.replace(r'\input{../eval2/camera_ready/results/analysis/configuration.tex}',table.rstrip()),flags=re.M)
assert not re.search(r'\\(input|include|includegraphics)\b|\.\./',src)
archive=Path('eval2/camera_ready/baseline/accepted-baseline.zip')
assert hashlib.sha256(archive.read_bytes()).hexdigest()=='98d31e1c76602f03780c01e4cff611781cc78bc0e62acbc071f145694b8e7992'
old=zipfile.ZipFile(archive).read('manuscript/main.tex').decode()
names=re.findall(r'footnotesize\s*([^\\]+)\\\\',old.split(r'\author{')[1])[:4]
emails=lambda t:re.findall(r'[\w.]+@[\w.]+',t)
assert len(names)==4 and names==re.split(r'\s*\\and\s*',src.split(r'\author{')[1].split('}')[0])
assert emails(old)==emails(src) and len(emails(src))==4
def keys(m):return {k for s in re.findall(r'\\'+m+r'\{([^}]+)\}',src) for k in s.split(',')}
assert keys('cite')==keys('bibitem') and len(keys('cite'))==16
assert keys('ref')<=keys('label')
print(names,len(keys('ref')),len(src.split(r'\begin{abstract}')[1].split(r'\keywords')[0].split()))
stage=work/'build'
stage.mkdir()
(stage/(n+'.tex')).write_text(src,encoding='utf8',newline='\n')
shutil.copyfile('manuscript/svproc.cls',stage/'svproc.cls')
def compile_pdf(d):
 subprocess.run(['tectonic','--only-cached','--keep-logs',n+'.tex'],cwd=d,check=True,env=dict(os.environ,SOURCE_DATE_EPOCH='1797292800'))
 log=(d/(n+'.log')).read_text(errors='replace')
 print([l for l in log.splitlines() if re.search('Warning|Overfull|Underfull|undefined|Missing character',l)][:10])
 return (d/(n+'.pdf')).read_bytes()
pdf=compile_pdf(stage)
z=work/(n+'.zip')
with zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED) as f:
 for a in [n+'.tex',n+'.pdf','svproc.cls']:f.write(stage/a,n+'/'+a)
with zipfile.ZipFile(z) as f:
 assert f.testzip() is None
 f.extractall(work/'test')
d=work/'test'/n
(d/(n+'.pdf')).rename(work/'original.pdf')
assert compile_pdf(d)==pdf
subprocess.run(['pdftoppm','-png','-r','105',str(work/'original.pdf'),str(work/'page')],check=True)
for a in [z,stage/(n+'.pdf')]:
 print(a.name,hashlib.sha256(a.read_bytes()).hexdigest())
 shutil.copy2(a,out/a.name)
