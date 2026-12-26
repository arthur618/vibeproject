"""Re-extract annual GDP & population from a pinned URL inventory.
Usage: python scripts/series.py [--download] [--check] (requires lxml, pymupdf).
The checked-in data/series.json doubles as an index of the exact documents used.
Download only public releases from each row's URL, with a local cache and a polite pause.
Unreachable sources cause a failure instead of silently erasing existing data.
"""
import json, re, time, sys, os, subprocess, unicodedata
from pathlib import Path
from decimal import Decimal
from urllib.parse import urlparse
from lxml import html
import pymupdf
ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'data'
RAW=ROOT/'.raw'/'yearly'
YEARS=list(range(2021,2026))
BASE='https://github.com/threeaus/chinaciv/blob/main/web/data/cities.json'
def normalize(text):
    s=unicodedata.normalize('NFKC',text)
    s=re.sub(r'\s+|[\u200b\ufeff\xad]','',s)
    s=re.sub(r'(?:\[|〔|【)\d{1,2}(?:\]|〕|】)','',s)
    s=re.sub(r'(?<=\d),(?=\d{3}(?:\D|$))','',s)
    return s
def document(path):
    buf=path.read_bytes()
    if buf.startswith(b'%PDF'):
        with pymupdf.open(stream=buf,filetype='pdf') as pdf:
            return normalize(''.join(page.get_text() for page in pdf))
    try:s=buf.decode('utf-8')
    except UnicodeDecodeError:s=buf.decode('gb18030','ignore')
    doc=html.fromstring(s)
    for el in doc.xpath('//script|//style|//sup'):el.drop_tree()
    node=(doc.xpath('//article|//*[@id="text"]')or[doc])[0]
    return normalize(node.text_content())
def unit(n,scale=1):
    return int(Decimal(n)*scale)
# GDP in current-price CNY, as published in each annual bulletin. Never infer from growth.
gdp_re=re.compile(r'(?:生产总值|GDP)(?:\(GDP\)|\(\d\)|\(初步核算数\)|\(现价\)|\(以下简称GDP\)|\(下同\)|\(初步核算\)|2(?=达)|总量|首次迈入千亿大关,|突破四千亿大关、|突破7000亿元,|[达实现完成到为约是:共计]){0,4}(\d{2,6}(?:\.\d+)?)亿元',re.I)
pop_re=re.compile(r'常住(?:总)?人口(?:\(\d\)|总量|总数|人数|为|是|达|到|有|共|约|:|数|规模){0,3}(\d{1,9}(?:\.\d+)?)(万?)人')
def parse(body,city,year):
    gdp=pop=None
    body=body.replace('生产总2值','生产总值').replace('突破500亿元大关,达到','达到')
    province="fips" in city
    for m in gdp_re.finditer(body[:4500]):
        pre=body[max(0,m.start()-10):m.start()]
        if any(a in pre for a in ['人均','上年','港澳','修订后','全国','民营','(含定州)','城区','开发区','县域']) or ('全省' in pre and not province):continue
        val=unit(m[1],100_000_000)
        if city.get('gdp') and not 0.53<val/city['gdp']<1.9:continue
        if val>(22 if province else 7)*1_000_000_000_000:continue
        gdp=val
        break
    if not gdp and (match:=re.search(r'(?:生产总值|GDP)(?:\(GDP\))?(\d{6,9}(?:\.\d+)?)万元',body[:4000])):
        value=unit(match[1],10000)
        if city.get('gdp') and .65<value/city['gdp']<1.5:gdp=value
    for m in pop_re.finditer(body):
        pre=re.split('[,。！？、;]',body[max(0,m.start()-12):m.start()])[-1]
        if any(a in pre for a in ['(含定州)','城区','城镇','农村','乡村','户籍','非本','外来','市区','上年','中心城','新增','市辖区','流动','减少']):continue
        if any(int(y)!=year for y in re.findall('20[12]\\d(?=年)',pre)):continue
        val=unit(m[1],10_000 if m[2] else 1)
        anchor=city.get('pop_census_2020') or city.get('population')
        if not anchor or not .77<val/anchor<1.24:continue
        pop=val
        break
    if province and pop is None:
        for m in re.finditer(r'(?:年末|全省)(?:全省|全区|全省年末|全区年末|常住|总|人口|人数|年末|为|是){1,5}(\d{3,5}(?:\.\d+)?)万人',body):
            val=unit(m[1],10_000)
            anchor=city.get('pop_census_2020') or city.get('population')
            if anchor and .90<val/anchor<1.10 and '人口' in m[0] and '户籍' not in body[max(0,m.start()-8):m.end()]:
                pop=val;break
    return gdp,pop
def base_values(city):
    return (city.get('gdp') if city.get('gdp_year')==2023 else None,
            city.get('population') if city.get('population_year')==2023 else None)
# Manually read General Overview (综合) tables in scanned releases when HTML/PDF
# text was unavailable. Values in 亿元 as printed, including first releases.
# Resolve each document via the matching record's sources[years.index(year)].
SCANNED_GDP = {
    '130200-2021':'8230.6','140100-2021':'5121.61','220200-2021':'1550.0',
    '340300-2021':'1988.97','340400-2021':'1457.1','440800-2021':'3559.93',
    '445200-2021':'2265.43','450400-2021':'1369.37','510700-2021':'3350.29',
    '540200-2021':'348.26','632800-2021':'713.78','653000-2021':'197.84',
    '130200-2022':'8900.7','140100-2022':'5571.17','340600-2022':'1302.8',
    '350100-2022':'12308.23','360100-2022':'7203.50',
    '341800-2022':'1914.4','371000-2022':'3408.18','440800-2022':'3712.56',
    '440900-2022':'3904.63','450400-2022':'1419.67','510700-2022':'3626.94',
    '520300-2022':'4401.26','632800-2022':'842.55','652800-2022':'1519.84',
    '653000-2022':'217.12',
    '340400-2023':'1601.6','340600-2023':'1365.5','433100-2023':'825.85',
    '532600-2023':'1462.32','652800-2023':'1601.20','653000-2023':'232.52',
    '653100-2023':'1508.35',
    '140100-2024':'5418.87','211100-2024':'1413.5','220200-2024':'1633.2',
    '360100-2024':'7800.37','371500-2024':'3167.96','450400-2024':'1622.49',
    '460100-2024':'2470.63','510100-2024':'23511.3','520300-2024':'5027.20',
    '630100-2024':'1862.09','632500-2024':'234.65','653000-2024':'256.66',
    '513300-2024':'580.52','653100-2024':'1626.88','140300-2025':'870.6',
    '140100-2025':'5382.45','210400-2025':'1003.8','211200-2025':'788.9',
    '220200-2025':'1702.3','230700-2025':'380.9','340300-2025':'2421.1',
    '360100-2025':'8141.69','360200-2025':'1189.63','422800-2025':'1741.97',
    '430800-2025':'667.83','441400-2025':'1583.23','445100-2025':'1452.17',
    '460100-2025':'2562.85','460200-2025':'1033.88','510700-2025':'4600.66',
    '520300-2025':'5206.12','530700-2025':'744.27','610700-2025':'2003.89',
    '640500-2025':'633.38','650200-2025':'1303.96','653000-2025':'272.24',
    '653100-2025':'1752.12',
}
# Permanent residents (万人), same sources as above.
SCANNED_POP = {
    '140100-2021':'539.10','140100-2022':'543.50','140300-2025':'128.02',
    '340300-2021':'331.7','440800-2021':'703.09','440800-2022':'703.54',
    '632500-2024':'45.11','360100-2022':'653.81',
}
def result_for(cities,documents):
    out={'years':YEARS,'source':BASE,'cities':{}}
    for code,city in sorted(cities.items()):
        record={'gdp':[],'population':[],'sources':[]}
        for year in YEARS:
            key=f'{code}-{year}'
            gdp=pop=url=None
            if year==2023:
                gdp,pop=base_values(city)
                if city.get('url') and (gdp or pop):url=city['url']
                if key in documents and (gdp is None or pop is None):
                    other_url,path=documents[key]
                    newg,newp=parse(document(path),city,year)
                    if (not gdp and newg) or (not pop and newp):url=other_url
                    gdp,pop=gdp or newg,pop or newp
            elif key in documents:
                url,path=documents[key]
                gdp,pop=parse(document(path),city,year)
            if key in documents:
                if gdp is None and key in SCANNED_GDP:
                    gdp=unit(SCANNED_GDP[key],100_000_000)
                    url=documents[key][0]
                if pop is None and key in SCANNED_POP:
                    pop=unit(SCANNED_POP[key],10_000)
                    url=documents[key][0]
            # Yili bulletins cover both the entire prefecture and the directly
            # administered counties. Map cells exclude Tacheng and Altay.
            if code=='654000' and key in documents:
                amount=['1470.80','1524.17','1646.38','1806.68','1936.27'][year-2021]
                body=normalize(document(documents[key][1]))
                assert re.search('州直.{0,64}'+re.escape(amount),body),key
                gdp=unit(amount,100_000_000)
            if gdp is None and pop is None:url=None
            record['gdp'].append(gdp)
            record['population'].append(pop)
            record['sources'].append(url)
        if any(record['gdp']) or any(record['population']):
            if len(code)==2:out.setdefault('states',{})[code]=record
            else:out['cities'][code]=record
    return out
def check(out):
    assert out['years']==YEARS
    for c,r in {**out['cities'],**out.get('states',{})}.items():
        assert re.fullmatch(r'(?:\d{6}|\d{2})',c)
        assert all(len(r[k])==len(YEARS) for k in ['gdp','population','sources'])
        for i,y in enumerate(YEARS):
            g,p,u=[r[k][i] for k in ['gdp','population','sources']]
            assert g is None or (isinstance(g,int) and g>0)
            assert p is None or (isinstance(p,int) and p>0)
            if (g or p) and y!=2023:
                assert u and u.startswith(('http://','https://'))
    for group in ['cities','states']:
        if group not in out:continue
        for k in ['gdp','population']:
            print(group,k,dict(zip(YEARS,[sum(bool(r[k][i]) for r in out[group].values()) for i in range(len(YEARS))])))
def cities():
    patch_file=DATA/'corrections.json'
    changes=json.loads(patch_file.read_text()) if patch_file.exists() else {}
    result={}
    for c in json.loads((DATA/'cities.json').read_text()):
        if c['id'][:2]>='70':continue
        patch=changes.get(c['id'],{})
        c.update(patch)
        if not ('population' in patch or 'gdp' in patch):c.pop('url',None)
        result[c['id']]=c
    return result
def provinces():
    return {c['fips']:c for c in json.loads((DATA/'states.json').read_text()) if c['fips']<'70'}
def download(url,path):
    host=urlparse(url).hostname or ''
    if host not in {'www.tjcn.org','tjgb.hongheiku.com'} and not host.endswith('.gov.cn'):raise ValueError(url)
    time.sleep(1.5)
    subprocess.run(['curl','--proto','=https,http','--max-time','40','--max-filesize','18000000','-fsSL',url,'-o',str(path)],check=True)
if __name__=='__main__':
    infile=DATA/'series.json'
    baseline=json.loads(infile.read_text())
    check(baseline)
    if '--check' in sys.argv:sys.exit(0)
    RAW.mkdir(parents=True,exist_ok=True)
    inputs={}
    places={**cities(),**provinces()}
    for code,r in {**baseline['cities'],**baseline.get('states',{})}.items():
        for year,url in zip(YEARS,r['sources']):
            if not url:continue
            if year==2023:
                source=places[code]
                if base_values(source)==(r['gdp'][2],r['population'][2]):continue
            key=f'{code}-{year}'
            file=RAW/key
            if '--download' in sys.argv and not file.exists():download(url,file)
            inputs[key]=url,file
    current=result_for(places,inputs)
    check(current)
    if current!=baseline:
        diff=ROOT/'series-review.json'
        diff.write_text(json.dumps(current,ensure_ascii=False,separators=(',',':'))+'\n')
        raise SystemExit(f'Published figures or sources changed. Inspect {diff} before replacing data.')
