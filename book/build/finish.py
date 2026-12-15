import json
from pathlib import Path
import pymupdf as pdf

# Last step of the book build: bookmarks for every guide and section, Contents links in each footer, the
# cover linked to the contents, metadata. Writes out/Peptides - The Complete Guide.pdf.
base = Path(__file__).parent / 'out'
doc = pdf.open(base/'printed.pdf')
manifest = json.loads((base/'manifest.json').read_text(encoding='utf-8'))
folios = json.loads((base/'folios.json').read_text())
original = doc.get_toc(False)
outline = []
contents_page = {}

def mark(level, title, page, y=0):
    outline.append([level,title,page,{'kind':pdf.LINK_GOTO, 'page':page-1,'to':pdf.Point(0,y),'zoom':0}])

mark(1,'Cover',1)
mark(1,'Contents',2)
for level,title,page,dest in original[1:]:
    if level==1: break
    mark(2,title,page,max(0,dest['to'].y-14))

for group_number,group in enumerate(manifest['groups']):
    mark(1,group['title'],folios[group['entries'][0]['file'][:-5]])
    for entry in group['entries']:
        page = folios[entry['file'][:-5]]
        assert doc.resolve_names()['ch-'+entry['file'][:-5]]['page']==page-1
        contents_page[page]=1 if group_number<manifest['split'] else 2
        mark(2,entry['title'],page)
        start = next(i for i,row in enumerate(original) if row[0]==1 and row[2]==page)
        stop = next((i for i in range(start+1,len(original)) if original[i][0]==1),len(original))
        headings = [b['s'] for b in entry['blocks'] if b['t'] in ('H2','H3','H4')]
        for (level,title,at,dest), source_title in zip(original[start+1:stop],headings,strict=True):
            label = ''.join(source_title.split())
            assert ''.join(title.split()) in (label, label*2),(title,source_title)
            mark(level+1,source_title,at,max(0,dest['to'].y-14))
doc.set_toc(outline, collapse=1)

def link(page, rect, dest):
    page.insert_link({'kind':pdf.LINK_GOTO,'from':rect,'page':dest,'to':pdf.Point(0,0),'zoom':0})

link(doc[0],doc[0].rect,1)
chapter_menu = 1
for number in range(1,len(doc)):
    page = doc[number]
    chapter_menu=contents_page.get(number+1,chapter_menu)
    target = 2 if number==1 else 1 if number==2 else chapter_menu
    label = 'Contents, continued' if number==1 else 'Contents'
    rects = page.search_for(label,clip=pdf.Rect(0,715,250,756))
    assert len(rects)==1,(number,label)
    box = rects[0] + (-4,-5,5,5)
    link(page,box,target)
guides = sum(len(g['entries']) for g in manifest['groups'] if g['title'] != 'How-to')
doc.set_metadata({**doc.metadata, 'title':'Peptides — The Complete Guide',
                  'subject':f'{guides} guides and a how-to, with linked contents and section bookmarks',
                  'keywords':'peptides, reference guide'})
doc.xref_set_key(doc.pdf_catalog(),'PageLayout','/SinglePage')
doc.xref_set_key(doc.pdf_catalog(),'OpenAction',f'[{doc.page_xref(0)} 0 R /Fit]')
path=base/'Peptides - The Complete Guide.pdf'
doc.save(path,garbage=3,deflate=True,use_objstms=1)
print('Pages',len(doc),'bookmarks',len(outline),'bytes',path.stat().st_size)
