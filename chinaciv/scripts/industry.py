"""Build industrial employment by two-digit category from city fifth economic census tables.
Run python scripts/industry.py [--download] in the atlas directory with lxml and pymupdf installed.
Source documents are cached in .raw/ and are never redistributed by this script.
"""
import json,re,sys,subprocess
from pathlib import Path
from decimal import Decimal
from lxml import html
import pymupdf
ROOT=Path(__file__).resolve().parents[1]
RAW=ROOT/'.raw'
RAW.mkdir(exist_ok=True)
OUT=ROOT/'data'
SOURCES={
    "411600":"https://tjj.zhoukou.gov.cn/sitesources/tjj/page_pc/tjfw/tjsj/tjgb/article5ca8963c01d44ef3a3e2620e7272fc4e.html",
    "540100":"https://tjj.lasa.gov.cn/tjj/tjgb/202506/888b361a806841b984719407c630f7dc/files/4e4a01dba16246b4ae6b02e29bbc6115.doc",
    "350500":"https://tjj.quanzhou.gov.cn/tjzl/tjgb/202505/t20250512_3168260.htm",
    "440500":"https://www.shantou.gov.cn/tjj/tjzl/tjgb/content/post_2444110.html",
    "445300":"https://www.yunfu.gov.cn/attachment/0/111/111583/1927919.pdf",
    "210100": "https://tjj.shenyang.gov.cn/pczl/cgzx/202507/P020250722526840978021.pdf",
    "310000": "https://tjj.sh.gov.cn/cmsres/42/4245ede056ad44d29f7c7410088be277/1fe46fa421193dfbc009dd59490aefdc.pdf",
    "320500": "https://tjj.suzhou.gov.cn/sztjj/tjgb/202507/d25420d616f848a6a7ee5912487be386.shtml",
    "370100": "https://jntj.jinan.gov.cn/cms_files/complat3/1631/attach/20257/6842d12a6f854b389d2634662e8e5cfd.pdf",
    "410100": "https://tjj.zhengzhou.gov.cn/tjgb/9387952.jhtml",
    "420100": "https://tjj.wuhan.gov.cn/tjfw/wjptjgb/202506/t20250618_2596973.shtml",
    "440100": "https://tjj.gz.gov.cn/stats_newtjyw/tjsj/tjgb/glpcgb/content/post_10288835.html",
    "440300": "https://tjj.sz.gov.cn/zwgk/zfxxgkml/tjsj/tjgb/content/post_12249877.html",
    "440400": "https://tjj.zhuhai.gov.cn/attachment/0/405/405446/3801162.pdf",
    "440700": "https://www.jiangmen.gov.cn/attachment/0/343/343150/3311734.pdf",
    "442000": "https://stats.zs.gov.cn/zwgk/tjxx/tjgb/content/post_2521968.html",
    "national": "https://www.stats.gov.cn/sj/zxfb/202412/t20241226_1957895.html"
}
PDF_PAGES={'445300':[2,3],'210100':[13,14],'310000':[2,3],'440400':[3],'370100':[3]}
TABLE={'350500':'表2-2','445300':'表3-1、表3-2','210100':'表8','310000':'表2-2','320500':'表2-2'}
# Manually transcribed last column of image-only tables 3-2. All entries in people.
# Jiangmen page 3 of linked PDF, Zhongshan image https://stats.zs.gov.cn/img/0/417/417804/2521968.png.
# Shantou table 3-2 image https://www.shantou.gov.cn/img/0/578/578909/2444110.png.
# Zhoukou table 3-2 https://tjj.zhoukou.gov.cn/sitesources/tjj/upload/ec010aebfab17e58282b00fdf412b4c5/1748487344961.png.
IMAGE_ROWS={
 '411600':(472140,13,[38935,19257,7507,None,28630,70807,23552,25327,8524,8831,14358,12006,667,13553,8567,574,17653,32719,1605,3424,24377,17343,17214,2473,780,8416,19507,915,18874,4231,2480,12455,1492,5087]),
 '440500':(526623,6,[0,0,0,0,None,None,0,9144,19194,1668,301,46599,119689,2895,575,2952,13464,19836,101088,152,22994,5307,368,46743,12651,398,526,12942,12033,15733,5917,574,13948,18433,1664,3786,2562,1408,6575,516,3861]),
 '440700':(757441,8,[48,0,2140,56,0,15265,22061,3781,None,23697,19999,13523,7687,21105,24087,20825,12529,528,26381,4166,2760,50191,37273,4318,9181,139686,27862,20094,14893,30863,103617,74418,1805,4703,1746,1960,9836,670,3687]),
 '442000':(1326998,13,[6136,12170,4891,None,28108,83712,21616,7328,44301,25238,22099,49273,465,33163,8512,366,103770,31782,3104,5605,148232,70227,47100,18582,2639,372558,123044,19760,15400,513,1716,7211,911,3482])
}
def get_raw(code):
    path=RAW/(code+('.doc' if code=='540100' else '.pdf' if SOURCES[code].endswith('.pdf') else '.html'))
    if '--download' in sys.argv and not path.exists():
        subprocess.run(['curl','-fsSL','--max-time','60',SOURCES[code],'-o',str(path)],check=True)
    return path

def pdf_rows(code,file):
    with pymupdf.open(file) as doc:
        s='\n'.join(doc[p-1].get_text() for p in PDF_PAGES[code])
    if code=='445300':
        total=re.search(r'合\s+计\s+4495\s+(\d+)',s)[1]
        s='合\n计\n4495\n'+total+'\n'+'黑色金属矿采选业'+s.split('黑色金属矿采选业')[1]
    else:
        s=re.split(r'按行业大类分组的工业企业法人单位数和从业人员',s)[1].split('（二）主要经济指标')[0]
    s=re.sub(r'[—-] \d+ [—-]','',s).replace('合\n计','合计')
    lines=[a.strip('# \t') for a in s.splitlines() if a.strip()]
    units=10000 if '（万人）' in lines else 1
    lines=lines[lines.index('合计'):]
    rows=[]
    for i in range(0,len(lines)-2,3):
        rows.append((lines[i],lines[i+2]))
    return units,rows

def web_rows(code,file):
    doc=html.fromstring(file.read_text(encoding='utf-8'))
    for t in doc.xpath('//table'):
        rows=[[re.sub(r'\s+','',c.text_content()).lstrip('#') for c in r.xpath('./td|./th')] for r in t.xpath('.//tr')]
        if len(rows)<30 or '从业人员' not in str(rows[:3]) or '汽车制造业' not in str(rows):continue
        return 10000 if '万人' in str(rows[:3]) else 1,[(r[0],r[-1]) for r in rows if len(r)==3 and r[0]]
    raise ValueError(code)

def parse(code):
    f=get_raw(code)
    if code=='540100':
        s=f.read_bytes().decode('utf-16le','ignore').split('表3-2　按行业大类分组')[1]
        rows=s.split('总计')[1].split('注：')[0].strip('\x07').split('\x07\x07')
        return 1,[('合计' if i==0 else r.split('\x07')[0],r.split('\x07')[-1]) for i,r in enumerate(rows)]
    return pdf_rows(code,f) if f.suffix=='.pdf' else web_rows(code,f)

def build():
    units,rows=parse('national')
    assert units==10000 and len(rows)==42 and rows[0][0]=='合计'
    base={'year':2023,'source':SOURCES['national'],'nationalTotal':int(Decimal(rows[0][1])*units),'sectors':{},'cities':{}}
    for k,(name,n) in enumerate(rows[1:],6):
        base['sectors'][f'{k:02d}']={'name':name,'jobs':int(Decimal(n)*units)}
    assert base['sectors']['39']['jobs']==10479000
    cats={v['name']:k for k,v in base['sectors'].items()}
    names={r['id']:r['name'] for r in json.loads((OUT/'cities.json').read_text())}
    for code,src in SOURCES.items():
        if code=='national':continue
        if code in IMAGE_ROWS:
            total,start,values=IMAGE_ROWS[code]
            jobs={f'{i:02d}':v for i,v in enumerate(values,start) if v is not None}
            # Zhongshan published rows sum to 3,984 fewer than the official total. Do not rebalance.
            assert total-sum(jobs.values())=={'442000':3984,'440700':0,'440500':127,'411600':0}[code]
        else:
            units,items=parse(code)
            assert items[0][0]=='合计'
            total=int(Decimal(items[0][1])*units)
            jobs={}
            for name,value in items[1:]:
                # Exclude aggregated categories, suppressed or rounded-to-zero values.
                if name not in cats:
                    print(code,'skipped',name,value)
                    continue
                if not re.fullmatch(r'\d+(?:\.\d+)?',value):continue
                n=int(Decimal(value)*units)
                if n or units==1: jobs[cats[name]]=n
        print(code,names[code],total,len(jobs),round(sum(jobs.values())/total,5))
        assert 0.90*total<sum(jobs.values())<1.02*total and len(jobs)>24
        base['cities'][code]={'name':names[code],'source':src,'table':TABLE.get(code,'表3-2'),'total':total,'jobs':jobs}
    base['cities']['442000']['note']='表3-2列示的行业人数之和比公布合计少3984人。采用公报合计作分母，差额不分摊。'
    base['cities']['540100']['note']='公报正文电力等门类合计有排印疑问，采用表3-2的行业大类和工业合计。'
    sz=base['cities']['440300']
    assert round(sz['jobs']['39']/sz['total']/(base['sectors']['39']['jobs']/base['nationalTotal']),2)==4.29
    (OUT/'industry.json').write_text(json.dumps(base,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':build()
