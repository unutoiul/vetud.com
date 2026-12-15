import collections
import json
import sys
import unicodedata
from pathlib import Path
import pymupdf as fitz
from PIL import Image, ImageDraw

# Pass 2 of the book build: checks every source block made it into out/printed.pdf in order, text stays
# inside the margins, and writes out/folios.json (the first page of each guide) plus out/review.jpg.
base = Path(__file__).parent / 'out'
source = Path(__file__).parent.parent
doc = fitz.open(sys.argv[1] if len(sys.argv) > 1 else base / 'printed.pdf')
manifest = json.loads((base / 'manifest.json').read_text(encoding='utf-8'))
entries = [e for g in manifest['groups'] for e in g['entries']]
def norm(text):
    return ''.join(unicodedata.normalize("NFKC", text).split()).replace('\u00ad', '')
def spans(page):
    return [s for b in page.get_text('dict')['blocks'] if 'lines' in b for l in b['lines'] for s in l['spans']]
def body(page):
    return page.get_text(clip=fitz.Rect(0,35,504,717))
by_page = [body(p) for p in doc]
dests = doc.resolve_names()
folio = {e['file'][:-5]:dests['ch-'+e['file'][:-5]]['page']+1 for e in entries}
(base / 'folios.json').write_text(json.dumps(folio))
starts = list(folio.values()) + [len(doc)+1]
issues = []
tails = []
bad_boxes = []
seen_section = set()
for i,e in enumerate(entries):
    start, end = starts[i]-1, starts[i+1]-1
    text = norm(''.join(by_page[start:end]))
    pos = 0
    count_skip = 0
    for block in e['blocks']:
        part = norm(block['s'])
        at = text.find(part,pos)
        if at<0:
            issues.append([e['file'],block['t'],block['s'][:190],text.find(part)])
        else:
            pos = at + len(part)
    tops = [s['bbox'][3] for s in spans(doc[end-1]) if 35 < s['bbox'][1] < 717]
    tails.append((e['file'][:-5],end-start,round(max(tops,default=0))))
for page in doc:
    for s in spans(page):
        x,y,r,b = s['bbox']
        if x<40 or r>464 or y<10 or b>743:
            bad_boxes.append((page.number+1,[round(z,1) for z in (x,y,r,b)],s['text'][:80]))
print('Chapter tails (name, pages, bottom y)', tails)
print('Out-of-margin text',len(bad_boxes),ascii(bad_boxes[:12]))
print('Sequential source block comparison',sum(len(e['blocks']) for e in entries),'blocks;',len(issues),'issues')
print(ascii(issues[:12]))
(base / 'audit-issues.json').write_text(json.dumps(issues,ensure_ascii=False),encoding='utf8')
print('Cover RGB:',Image.open(source/'book_cover.png').tobytes()==fitz.Pixmap(doc,doc[0].get_images()[0][0]).samples)

def contact(numbers,name,width=244,cols=4):
    height=round(width*1.5)
    out=Image.new('RGB',(cols*(width+12),((len(numbers)+cols-1)//cols)*(height+26)), '#d4d9d9')
    draw=ImageDraw.Draw(out)
    for i,number in enumerate(numbers):
        pix=doc[number-1].get_pixmap(matrix=fitz.Matrix(width/504,width/504),alpha=False)
        img=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
        x=(i%cols)*(width+12)+6
        y=(i//cols)*(height+26)+5
        out.paste(img,(x,y));draw.text((x,y+height+2),str(number),fill='#244249')
    out.save(base/name)
contact([1,2,3,4,5,6,starts[1]-1,starts[1],starts[-2],len(doc)-2,len(doc)-1,len(doc)],'review.jpg')
