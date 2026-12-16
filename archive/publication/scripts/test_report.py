from pathlib import Path as P
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import simpleSplit
from pypdf import PdfReader,PdfWriter
from io import BytesIO
from zipfile import ZipFile
import json,re,base64,html
for n,file in zip('RBS',['calibri','calibrib','cambriab']):fm.registerFont(TTFont(n,'C:/Windows/Fonts/'+file+'.ttf'))
s=P('output/review/AMB-MQL-results.html').read_text('utf8')
tables=[[[html.unescape(v) for v in re.findall('<t[hd]>(.*?)</t[hd]>',r)] for r in re.findall('<tr>(.*?)</tr>',t)] for t in re.findall('<table>(.*?)</table>',s)]
data=base64.b64decode(s.split('base64,')[1].split('"')[0])
z=ZipFile(BytesIO(data))
def load(f):return json.loads(z.read('eval2/camera_ready/results/'+f+'.json'))
buf=BytesIO();c=canvas.Canvas(buf,pagesize=(595,842));c.setTitle('AMB-MQL | Test results');c.setAuthor('AtlasMind')
navy='#12334A';teal='#00776D';blue='#4365A1';gold='#AA501B';ink='#193448';muted='#476276';pale='#F0F5F6';white='#FFFFFF'
num=0
def rect(x,t,w,h,color):
 c.setFillColor(HexColor(color));c.rect(x,842-t-h,w,h,stroke=0,fill=1)
def text(x,t,v,size=11,font='R',color=ink,right=False):
 v=str(v); c.setFillColor(HexColor(color));c.setFont(font,size)
 width=fm.stringWidth(v,font,size)
 assert (x if right else x+width)<=557,(v,width)
 (c.drawRightString if right else c.drawString)(x,842-t,v)
def page(tag,title,src):
 global num,y
 if num:print(num,y);assert y<789;c.showPage()
 num+=1;c.bookmarkPage(str(num));c.addOutlineEntry(title,str(num))
 rect(0,0,595,6,teal);text(42,38,'AMB-MQL    /    RESEARCH RESULTS',10,'B',teal);text(553,38,tag.upper(),10,'B',muted,True)
 text(42,83,title,26,'S',navy)
 rect(42,792,511,1,'#C9D7DC');text(42,811,src,9,'R',muted);text(553,811,f'{num:02}    /    08',10,'B',navy,True)
 y=103
def para(v,size=12):
 global y
 for line in simpleSplit(v,'R',size,509):
  text(42,y+size,line,size);y+=size*1.29
 y+=12
def sub(v):
 global y
 text(42,y+16,v,15,'B',teal);y+=27
def table(rows,widths=None,ht=23,size=11,group=0):
 global y
 n=len(rows[0]);widths=widths or [205]+[306/(n-1)]*(n-1)
 assert sum(widths)==511
 for i,row in enumerate(rows):
  x=42;rect(x,y,511,ht,navy if not i else pale if ((i-1)//(group or 1))%2==0 else white)
  for j,(cell,w) in enumerate(zip(row,widths)):
   font='B' if not i or not j else 'R'
   fs=min(size,(w-13)/max(.01,fm.stringWidth(str(cell),font,1)))
   assert fs>=8,(cell,fs)
   text(x+w-7 if j else x+7,y+ht*.5+fs*.33,cell,fs,font,white if not i else ink,j!=0);x+=w
  y+=ht
 rect(42,y,511,.6,'#C8D8DD');y+=13
def graph(labels,series,maximum,unit='',height=38):
 global y
 x=42
 for label,col,values in series:
  rect(x,y+3,10,10,col);text(x+16,y+12,label,10.5,'B',col);x+=fm.stringWidth(label,'B',10.5)+37
 y+=23
 for i,name in enumerate(labels):
  text(42,y+height*.45+2,name,10.8,'B')
  for j,(_,col,values) in enumerate(series):
   v=values[i];t=y+j*13
   rect(195,t,311,9,pale);rect(195,t,311*v/maximum,9,col)
   text(553,t+8.5,str(v)+unit,10.5,'B',col,True)
  y+=height
 y+=5
def duo(labels,a,b,m,unit='',height=38):graph(labels,[('C0b   Model may ask',blue,a),('C2   Gate plus model',teal,b)],m,unit,height)
page('Overview   /   15 Dec 2026','AMB-MQL test results','AtlasMind    /    Paper 830     •     Original experiments and follow-up analyses')
para('Adding the ambiguity gate reduced silent assumptions on requests with familiar ranking terms. It also led to more questions on clear requests. Neither experiment showed a reduction in silent assumptions on paraphrases.',13)
sub('When did the system ask a question?')
duo(['Original  /  silent','Original  /  interrupted','Extension  /  silent','Extension  /  interrupted'],[65.8,9.7,81.6,3.2],[18.4,64.5,26.3,21.0],100,'%',42)
para('Each experiment used the same 100 requests. Silence rates use the 38 ambiguous requests. Interruption rates use the 62 clear requests. Lower rates are preferable for both measures.',11.5)
sub('Guide to the results')
table([['Analysis','Scope','Page'],['Benchmark and gate','330 annotated, 318 scored','2'],['Original experiments','100 requests and a separate set of 25','3'],['Matched extension','100 requests, 81 with references','4'],['Model comparisons','25 sales requests per configuration','5'],['Detection across databases','Analytics, movies and sales','6'],['Sensitivity and verification','Parameter sweeps and ablations','7'],['Safety and software tests','Validation, timing and saved logs','8']],[202,260,49],23)
para('C0a generates a pipeline directly. C0b lets the model decide when to ask. C2 checks the gate first and still lets the model ask. Replies were simulated. No human user study has run.',11.5)
page('Benchmark','Ambiguity detection','Sources    /    Gate evaluation records, benchmark labels and gate replay')
para('Each of the three MongoDB databases contributed 110 requests. Annotators marked 83 of the 330 ambiguous. The gate evaluation excluded 12 temporal cases and counted two grouping cases as clear because their schemas lacked competing numeric fields.')
sub('Gate decisions before generation')
table(tables[0],ht=25)
sub('Share of requests flagged by the gate')
graph(['Ambiguous requests','Clear requests'],[('Baseline',blue,[55.1,45.0]),('Extended',teal,[55.1,14.1])],100,'%',41)
para('The extended gate avoided 77 unnecessary questions. Proximity checks accounted for 42, field or synonym matching for 33 and idiom handling for two. Both gates missed the same 31 ambiguities.')
sub('How reliable were the labels and estimates?')
para('Two annotators agreed on 93 of 95 shared cases (kappa 0.9568, PABAK 0.9579). The first pass was unblinded. Both disagreements involved four additions to the original 91 cases.')
para('The 95% Wilson interval for recall was 43.4% to 66.2%. Precision rose from 25.3% (19.0% to 32.8%) to 52.1% (40.8% to 63.1%). Including temporal cases gave 39/81 recall (48.1%).')
page('Original experiments','Two clarification protocols','Sources    /    Original end-to-end records and uniform comparison summary')
sub('100 requests across three databases')
para('GPT-OSS 120B processed 81 sales, 18 analytics and one movie request. C0b recorded no replies. C2 used the baseline gate without verification. The main comparison uses annotator labels.')
table(tables[1],ht=24)
para('All 18 avoided silent assumptions involved known ranking terms. The paired change was -47.4 percentage points (95% bootstrap interval -63.2 to -31.6, exact McNemar p = 0.00000763). A separate extended-gate result of 26/62 interruptions lacks a trace.',11.5)
para('The original design labeled 55 requests ambiguous. Correcting an unrelated price-field requirement raised pass counts on the other 45 from 36, 36 and 35 to 45 each. The mock database allowed structural checks only.',11.5)
sub('25 sales requests with one simulated reply available')
table(tables[2],ht=22)
para('The final 25 rows per configuration cover ten ambiguous and 15 clear requests. The raw log includes 18 earlier rows. Each request counts once per configuration. C2 used the extended gate.')
para('Only five clear requests had query-specific checks. Any nonempty pipeline passed the other ten. Both interactive methods passed 20 checks, although C2 asked twice as many questions on average.')
page('Matched extension','Interaction and execution','Sources    /    Matched GPT-OSS 120B analysis, execution replay and sensitivity checks')
para('Both interactive methods allowed one simulated reply. C2 used the extended gate and verified structured choices. Strict agreement required matching the reference on both synthetic datasets.')
table(tables[3],ht=21.5)
sub('Reference matches out of 81 requests')
duo(['Strict scoring','Extra rows allowed','Separate audit'],[17,22,12],[14,31,11],81)
para('Strict agreement was inconclusive. C2 gained four matches and lost seven relative to C0b (-3.7 points, 95% interval -12.3 to +3.7, p = 0.5488). Both methods had indeterminate output on 42 requests. The 19 without references included all three unresolved C2 requests.',11.5)
para('Six C2 rankings gave the correct top ten plus eight more products. Allowing extra rows on 37 rankings after seeing the results favored C2 by 11.1 points (95% interval +3.7 to +19.8). Harder datasets gave 16/81 for C0b and 14/81 for C2. The separate audit reused the references.',11.5)
sub('What the extra questions cost')
para('Silence fell by 55.3 points (p = 0.00000572). Interruptions rose by 17.7 points (p = 0.000977). Mean turns rose by 0.32 (95% interval 0.23 to 0.42). The verifier passed 24 of 25 checked pipelines. The remaining 75 had no verdict.',11.5)
page('Model comparisons','The same 25 sales requests','Sources    /    Matched model analysis and five complete exploratory run summaries')
para('Each complete run covers ten ambiguous and 15 clear requests under three configurations. The matched 120B results come from the 100-request extension. Both GPT-OSS models answered every request without interrupting a clear one.',11.5)
table([['GPT-OSS','Silent C0b','Silent C2','Turns C0b / C2','C2 verified','Strict C0a / C0b / C2']]+tables[4][1:],[72,71,65,96,78,129],22,10.5)
sub('Exploratory runs with different generation settings')
para('Pass counts measure pipeline structure. Silent counts use ten ambiguous requests and interruptions use 15 clear ones. Unresolved requests can lower silence rates. The settings differ too much to rank models.',11.5)
table([['Run','Method','Pass / 25','Silent / 10','Interrupt / 15','Unresolved / 25','Mean turns']]+tables[5][1:],[123,53,55,60,72,84,64],19,10,3)
para('Muse used OpenRouter with low reasoning effort and JSON mode. Nemotron used NVIDIA NIM with medium effort and raw JSON instructions. Both requested temperature 0.1, top-p 1 and 4,096 output tokens. Gemini ran in isolated CLI chats. The owner-identified GPT Sol replay shared context. Chat and CLI decoding settings are unknown.',11)
para('The Nemotron rerun retained 63 records and restarted 12 unresolved cases with field-specific replies. All 12 returned pipelines and nine passed. The rerun overlaps the original. GLM-5.3 recorded no results.',11)
page('Exploratory detection','Unfamiliar wording and grouping','Sources    /    Semantic investigation, held-out database analysis and balanced samples')
para('A paraphrase asks for a ranking without using a known trigger word. A grouping ambiguity leaves the unit open, for example whether a release period means a year or a decade.')
table(tables[6],[154,100,100,157],25)
sub('Detection gains and extra questions')
graph(['Extended gate','Latent similarity','Combined detector'],[('Paraphrases detected  /  26',teal,[0,84.6,88.5]),('Clear requests interrupted  /  249',gold,[14.1,14.9,23.7])],100,'%',43)
para('The similarity detector trained on two databases and tested on the third, rotating the held-out database. Adding contextual and interval rules recovered one more paraphrase and all five grouping cases. The authors wrote the interval rules after seeing those five cases.')
sub('Equal samples from each database')
para('Each cell gives ambiguities detected out of 22, followed by clear requests interrupted out of 22. Only the reporting samples were balanced.',11.5)
table(tables[7],[119,95,94,97,106],25)
para('On movies, the combined detector found 12 more ambiguities than the extended gate with the same number of interruptions. On analytics it found six more at the cost of three extra interruptions.',11.5)
para('Rules developed on sales alone caught 13/19 paraphrases and 0/2 grouping cases on the other databases. Interruptions rose from 22/169 to 23/169. Repeated wording across databases limits generalization.',11.5)
page('Sensitivity and ablation','Gate and verifier settings','Sources    /    Proximity replay, schema sampling sweep and verifier ablation records')
sub('How close must a field be to a ranking term?')
pct=lambda x:f'{100*x:.2f}%'
table([['Window','Detected / 69','Interrupted / 249','Recall','Precision','F1']]+[[str(v['threshold'])+' tokens' if v['threshold']>1 else '1 token',v['confusionMatrix']['TP'],v['confusionMatrix']['FP'],pct(v['recall']),pct(v['precision']),pct(v['f1'])] for v in load('proximity/summary')['settings']],[85,90,116,69,80,71],22)
para('Three tokens gave the highest observed F1. Widening the window to five avoided two unnecessary questions but missed one additional ambiguity.',11.5)
sub('Documents sampled per collection')
table([['Documents','Mean field coverage','Recall','Precision','F1']]+[[k]+[pct(v[t]['mean']) for t in ['fieldCoverage','recall','precision','f1']] for k,v in load('schema-sampling/summary-v1')['summary'].items()],[100,140,90,90,91],22)
para('The study drew from 150 document shapes per collection over 20 seeds. Mean field coverage improved with larger samples. Recall stayed at 38/69.',11.5)
sub('Verifier passes on 35 ambiguous requests')
table(tables[8],ht=22)
para('The offline test supplied the intended metric for each saved pipeline. Pass counts measure verifier decisions. Independent correctness labels are unavailable.',11.5)
para('On nine controlled examples the verifier accepted 4/4 valid and 2/5 incorrect rankings. Removing either metric or direction checks increased false acceptances to three. Removing alias resolution rejected all invalid rankings and two valid ones.',11.5)
page('Validation and records','Safety, timing and software checks','Sources    /    Safety summary, gate microbenchmark, execution test logs and Playwright report')
sub('Author-designed safety evaluation')
table([['Case type','Expected outcome','Observed','95% Wilson interval'],['Adversarial inputs','Rejected','135/135','97.2% to 100%'],['Benign inputs','Accepted','124/124','97.0% to 100%'],['Invalid approvals','Rejected','5/5','Not reported']],[150,133,90,138],24)
para('The first two rows cover 247 pipelines and 12 collection names. Approval tests were separate. Regression checks also covered connection isolation, duplicate approvals and valid nested reads. Independent assessment remains open.',11.5)
sub('Gate processing time in microseconds')
graph(['Median','Mean','95th percentile','99th percentile'],[('10,000 timed iterations after 1,000 warmups',teal,[105.8,129.07,231.9,407.2])],450,'',22)
para('Maximum observed time was 7,702.2 microseconds. These timings cover the gate alone and exclude model generation.',11.5)
sub('Saved software test results')
table([['Test log','Passed','Failed'],['Initial execution tests','8/8','0'],['Analysis tests','4/4','0'],['Review tests','4/4','0'],['Final execution tests','16/16','0'],['Playwright last run','Passed','0 recorded']],[250,130,131],21)
para('The suites overlap, so adding the counts would overstate the number of distinct checks. The results reflect saved runs. No tests were rerun for this report.',11)
sub('Original files included with this PDF')
para('Open the attachments panel in a compatible desktop PDF reader to save AMB-MQL-data.zip. It contains 449 files plus a checksum list. The archive retains raw logs, checkpoints, pilots and earlier snapshots. Overlapping records do not count as separate experiments.',11)
print(num,y);assert y<789;c.save()
w=PdfWriter(clone_from=PdfReader(buf));w.add_attachment('AMB-MQL-data.zip',data)
dest=P('output/pdf/AMB-MQL-test-results.pdf')
w.write(dest)
r=PdfReader(dest)
assert len(r.pages)==8 and r.attachments['AMB-MQL-data.zip'][0]==data and z.testzip()==None
print(dest.resolve(),dest.stat().st_size)

