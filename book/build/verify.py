from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import unicodedata
import pymupdf as fitz
from PIL import Image, ImageOps, ImageStat
from pypdf import PdfReader

# Checks the finished PDF against the sources: every text fragment in order, contents links and page
# numbers, footer links, bookmarks, fonts, the cover pixels, and no empty pages.
work = Path(__file__).parent / 'out'
source = Path(__file__).parent.parent
pdf = work/'Peptides - The Complete Guide.pdf'
doc = fitz.open(pdf)
man = json.loads((work/'manifest.json').read_text(encoding='utf8'))
groups = man['groups']
entries = [e for g in groups for e in g['entries']]
folios = json.loads((work/'folios.json').read_text())
hashes = json.loads((work/'source-hashes.json').read_text())
for name, digest in hashes.items():
    assert sha256((source/name).read_bytes()).hexdigest()==digest,name
listed = re.findall(r'<li><a href="([^"]+)"', (source/'index.html').read_text(encoding='utf8'))
assert [e['file'] for e in entries]==[f for f in listed if f!='ketamine.html'],'PDF guides differ from index.html'
def norm(t): return ''.join(unicodedata.normalize('NFKC',t).split()).replace('\u00ad','')
class Pieces(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.pieces=[]
    def handle_data(self,t):
        if t.strip(): self.pieces.append(t.strip())

content = [p.get_text(clip=fitz.Rect(0,35,504,716)) for p in doc]
source_tables = sum(e['tables'] for e in entries)
block_count = sum(len(e['blocks']) for e in entries)
pieces_count = 0
starts = list(folios.values())+[len(doc)+1]
for file,first,last in [('index.html',2,4)]+[(e['file'],a,b) for e,a,b in zip(entries,starts,starts[1:])]:
    parser=Pieces()
    parser.feed((source/file).read_text(encoding='utf8').split('<div class="page">',1)[1])
    rendered=norm(''.join(content[first-1:last-1]))
    pos=0
    for piece in parser.pieces:
        at=rendered.find(norm(piece),pos)
        assert at!=-1,(file,piece[:120])
        pos=at+len(norm(piece))
        pieces_count+=1

assert 'ketamine' not in ''.join(content).casefold()
assert 'ketamine' not in str(doc.get_toc()).casefold()
assert all(p.rect==fitz.Rect(0,0,504,756) for p in doc)
assert len(doc[0].get_images())==1
cover=fitz.Pixmap(doc,doc[0].get_images()[0][0])
assert cover.samples==Image.open(source/'book_cover.png').convert('RGB').tobytes()
cover_rect,=doc[0].get_image_rects(doc[0].get_images()[0][0])
assert max(abs(a-b) for a,b in zip(cover_rect,doc[0].rect))<0.05
assert doc[0].get_links()[0]['page']==1
links_checked=1
for i in [1,2]:
    rows=[l for l in doc[i].get_links() if l.get('nameddest')]
    split=man['split']
    expected=[e for g in (groups[:split] if i==1 else groups[split:]) for e in g['entries']]
    for row,e in zip(rows,expected,strict=True):
        key=e['file'][:-5]
        assert row['nameddest']=='ch-'+key and row['page']+1==folios[key]
        text=doc[i].get_textbox(row['from']+(-1,-2,1,2))
        assert norm(e['name']) in norm(text) and norm(e['description']) in norm(text),(key,text)
        num=doc[i].get_textbox(fitz.Rect(435,row['from'].y0-2,464,row['from'].y1+2)).strip()
        assert num==str(row['page']+1),(e['name'],num,row['page']+1)
        assert norm(e['title']) in norm(content[row['page']])
        links_checked+=1

switch_page=folios[groups[man['split']]['entries'][0]['file'][:-5]]
for i in range(1,len(doc)):
    page=doc[i]
    footer_links=[l for l in page.get_links() if l['from'].y0>715]
    assert len(footer_links)==1
    target=2 if i==1 or i+1>=switch_page else 1
    assert footer_links[0]['page']==target
    folio=page.get_textbox(fitz.Rect(430,715,470,750)).strip()
    assert folio==str(i+1),(i,folio)
    links_checked+=1

for level,title,number,options in doc.get_toc(False):
    assert number-1==options['page'] and options['kind']==fitz.LINK_GOTO
    y=options['to'].y
    if y>0:
        near=doc[number-1].get_text(clip=fitz.Rect(0,max(0,y-4),504,min(756,y+86)))
        assert norm(title) in norm(near),(number,title,round(y),near[:70])

reader=PdfReader(pdf,strict=True)
assert len(reader.pages)==len(doc) and reader.trailer['/Root']['/MarkInfo']['/Marked']
assert reader.trailer['/Root']['/Lang']=='en'
fonts={r[0]:r for p in doc for r in p.get_fonts()}
for ref,r in fonts.items():
    if r[2]=='Type3':
        assert doc.xref_get_key(ref,'CharProcs')[0] in ('xref','dict')
    else: assert len(doc.extract_font(ref)[3])>0
for n,page in enumerate(doc):
    pix=page.get_pixmap(matrix=fitz.Matrix(620/756,620/756),alpha=False)
    im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
    cropped=ImageOps.grayscale(im).crop((25,31,389,585))
    assert ImageStat.Stat(cropped).stddev[0]>10,(n+1,'empty rendered page')
print(f'{len(doc)} pages rendered and reopened in two PDF libraries; {len(entries)} guides, {source_tables} tables, {block_count} print blocks, {pieces_count} original HTML text fragments verified in order.')
print(f'Checked {links_checked} links, every contents page number, all {len(doc.get_toc())} bookmark destinations, every running folio, full-color cover pixels and all {len(fonts)} embedded font resources.')
print('Verified source checksums, current index, and absence of ketamine.')
