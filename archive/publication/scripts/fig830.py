from pathlib import Path
import sys
sys.path.insert(0,'archive/publication/lib31')
from pypdf import PdfReader,PdfWriter
from pypdf.generic import RectangleObject
from PIL import Image,ImageChops
d=Path('archive/publication/final830')
o=d/'Figures'
o.mkdir(exist_ok=True)
a=Image.new('RGB',(750,850),'white')
y=0
for i,page in enumerate(PdfReader(d/'art.pdf').pages,1):
 im=Image.open(d/f'fig-{i}.png').convert('RGB')
 l,t,r,b=ImageChops.difference(im,Image.new('RGB',im.size,'white')).getbbox()
 h=float(page.mediabox.height)
 page.mediabox=page.cropbox=RectangleObject([l/2-3,h-b/2-3,r/2+3,h-t/2+3])
 w=PdfWriter()
 w.add_page(page)
 w.write(o/f'Figure-{i}.pdf')
 print(i,len(page.images),page.mediabox)
 a.paste(im.crop((l,t,r,b)),(10,y+10)); y+=b-t+30
a.crop((0,0,740,y)).save(d/'preview.png')
