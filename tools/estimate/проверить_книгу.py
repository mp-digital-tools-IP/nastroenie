"""Добавляет обычные ссылки Excel, автофильтры и проверку диапазонов. Проверяет сохранённые результаты формул без изменения книги через openpyxl."""
from pathlib import Path
import json,sys,zipfile,os
from lxml import etree as ET
src=Path(__file__).resolve().parent
data=json.loads((src/'data.json').read_text('utf8'))
raw=Path(sys.argv[1])
target=src.parent/'Смета ремонта.xlsx'
ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
office='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
rels='http://schemas.openxmlformats.org/package/2006/relationships'
def tag(s):return '{%s}%s'%(ns,s)
def insert_before(el,node,others):
    for i,c in enumerate(el):
        if ET.QName(c).localname in others:
            el.insert(i,node)
            return
    el.append(node)
def xml(t):return ET.tostring(t,encoding='utf-8',xml_declaration=True,standalone=True)
with zipfile.ZipFile(raw) as z:files={n:z.read(n) for n in z.namelist()}
rows=data['rows']
counts={}
refs={3:[('J'+str(i),data['links'][r['ref']]) for i,r in enumerate(rows,7) if r['ref']],6:[('F'+str(i),data['links'][r[2]]) for i,r in enumerate(data['vendors'],7)]}
for sheet in range(1,7):
    file='xl/worksheets/sheet%d.xml'%sheet
    doc=ET.fromstring(files[file])
    if sheet>1:
        last={2:'Q211',3:'J211',4:'I55',5:'K54',6:'F25'}[sheet]
        flt=ET.Element(tag('autoFilter'),ref='B6:'+last)
        insert_before(doc,flt,['mergeCells','conditionalFormatting','dataValidations','hyperlinks','printOptions','pageMargins','pageSetup'])
        view=doc.find(tag('sheetViews')+'/'+tag('sheetView'))
        pane=view.find(tag('pane'))
        if pane is not None and sheet in (2,3):
            pane.attrib.update({'xSplit':'3','topLeftCell':'D7','activePane':'bottomRight'})
            for sel in list(view.findall(tag('selection'))):view.remove(sel)
            ET.SubElement(view,tag('selection'),pane='topRight',activeCell='D1',sqref='D1')
            ET.SubElement(view,tag('selection'),pane='bottomLeft',activeCell='A7',sqref='A7')
            ET.SubElement(view,tag('selection'),pane='bottomRight',activeCell='D7',sqref='D7')
    nums={1:[('C8','1')],2:[('G7:G211 I7:I211 K7:K211 Q7:Q211','1000000000'),('H7:H211','1')],5:[('F7:H54','1000000000')]}.get(sheet,[])
    if nums:
        dvs=doc.find(tag('dataValidations'))
        if dvs is None:
            dvs=ET.Element(tag('dataValidations'))
            insert_before(doc,dvs,['hyperlinks','printOptions','pageMargins','pageSetup'])
        for rng,lim in nums:
            dv=ET.SubElement(dvs,tag('dataValidation'),type='decimal',operator='between',allowBlank='1',showErrorMessage='1',errorTitle='Проверьте значение',error='Введите число от 0 до '+lim+'.',sqref=rng)
            ET.SubElement(dv,tag('formula1')).text='0'
            ET.SubElement(dv,tag('formula2')).text=lim
        dvs.set('count',str(len(dvs)))
    if sheet in refs:
        relfile='xl/worksheets/_rels/sheet%d.xml.rels'%sheet
        rel=ET.fromstring(files[relfile]) if relfile in files else ET.Element('{%s}Relationships'%rels,nsmap={None:rels})
        hp=ET.Element(tag('hyperlinks'),nsmap={'r':office})
        for i,(cell,url) in enumerate(refs[sheet]):
            assert url.startswith('https://')
            rid='rIdSource%d'%(i+1)
            ET.SubElement(hp,tag('hyperlink'),ref=cell,attrib={'{%s}id'%office:rid})
            ET.SubElement(rel,'{%s}Relationship'%rels,Id=rid,Type=office+'/hyperlink',Target=url,TargetMode='External')
        insert_before(doc,hp,['printOptions','pageMargins','pageSetup','headerFooter','drawing','extLst'])
        files[relfile]=xml(rel)
        counts[sheet]=len(hp)
    files[file]=xml(doc)
with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED) as z:
    for n,b in files.items():z.writestr(n,b)
import openpyxl
wb=openpyxl.load_workbook(target,data_only=True)
ws=wb['Смета']
assert len(wb.worksheets)==6
assert [r['id'] for r in rows]==[ws.cell(i,2).value for i in range(7,212)]
assert all(c.data_type!='e' for w in wb for row in w for c in row)
assert all(ws.cell(i,15).value==r['b'] for i,r in enumerate(rows,7))
assert all(wb['Сверка'][cell].hyperlink.target==url for cell,url in refs[3])
assert all(wb['Исполнители'][cell].hyperlink.target==url for cell,url in refs[6])
assert sum(ws.cell(i,13).value=='Да' for i in range(7,212))==187
for cell,s in [('C18',15596029.92),('C20',17935434.41),('C21',4),('C29',0),('E30',49)]:
    assert abs(wb['Бюджет'][cell].value-s)<.01,(cell,wb['Бюджет'][cell].value)
assert abs(sum((wb['Этапы']['I'+str(i)].value or 0) for i in range(7,56))-15596029.92)<.02
assert len([c for w in openpyxl.load_workbook(target,data_only=False) for x in w for c in x if c.data_type=='f'])>900
print('Готово',target.name,counts,'проверены суммы, ссылки и строки',len(rows))
