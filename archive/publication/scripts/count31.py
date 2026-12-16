import sys,re
sys.path.insert(0,'archive/publication/lib31')
from pypdf import PdfReader
p=[x.extract_text() for x in PdfReader(sys.argv[1]).pages]
for i,t in enumerate(p):print(i+1,len(t.split()),ascii(t[:35]),ascii(t[-30:]))
s=re.sub(r'-\n','', '\n'.join(p).split('References\n')[0])
print(len(s.split()),len(s[s.find('Introduction'):].split()))
