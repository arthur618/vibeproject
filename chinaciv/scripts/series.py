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
gdp_re=re.compile(r'(?:生产总值|GDP)(?:\(GDP\)|\(\d\)|\(初步核算数\)|\(现价\)|\(以下简称GDP\)|\(下同\)|\(初步核算\)|2(?=达)|总量|首次迈入千亿大关,|突破四千亿大关、|突破7000亿元,|[达实现完成到为约是:共计]){0,4}(\d{2,5}(?:\.\d+)?)亿元',re.I)
pop_re=re.compile(r'常住(?:总)?人口(?:\(\d\)|总量|总数|人数|为|是|达|到|有|共|约|:|数|规模){0,3}(\d{1,9}(?:\.\d+)?)(万?)人')
def parse(body,city,year):
    gdp=pop=None
    for m in gdp_re.finditer(body[:4500]):
        pre=body[max(0,m.start()-10):m.start()]
        if any(a in pre for a in ['人均','上年','港澳','修订后','全省','全国','民营','(含定州)','城区','开发区','县域']):continue
        val=unit(m[1],100_000_000)
        if city.get('gdp') and not 0.53<val/city['gdp']<1.9:continue
        if val>7_000_000_000_000:continue
        gdp=val
        break
    if not gdp and (match:=re.search(r'(?:生产总值|GDP)(?:\(GDP\))?(\d{6,9})万元',body[:4000])):
        value=unit(match[1],10000)
        if city.get('gdp') and .65<value/city['gdp']<1.5:gdp=value
    for m in pop_re.finditer(body):
        pre=body[max(0,m.start()-12):m.start()]
        if any(a in pre for a in ['(含定州)','城区','城镇','农村','乡村','户籍','非本','外来','市区','上年','中心城','新增','市辖区','流动','减少']):continue
        if any(int(y)!=year for y in re.findall('20[12]\\d(?=年)',pre)):continue
        val=unit(m[1],10_000 if m[2] else 1)
        anchor=city.get('pop_census_2020') or city.get('population')
        if not anchor or not .77<val/anchor<1.24:continue
        pop=val
        break
    return gdp,pop
def base_values(city):
    return (city.get('gdp') if city.get('gdp_year')==2023 else None,
            city.get('population') if city.get('population_year')==2023 else None)
def result_for(cities,documents):
    out={'years':YEARS,'source':BASE,'cities':{}}
    for code,city in sorted(cities.items()):
        record={'gdp':[],'population':[],'sources':[]}
        for year in YEARS:
            key=f'{code}-{year}'
            gdp=pop=url=None
            if year==2023:gdp,pop=base_values(city)
            elif key in documents:
                url,path=documents[key]
                gdp,pop=parse(document(path),city,year)
            if gdp is None and pop is None:url=None
            record['gdp'].append(gdp)
            record['population'].append(pop)
            record['sources'].append(url)
        if any(record['gdp']) or any(record['population']):out['cities'][code]=record
    return out
def check(out):
    assert out['years']==YEARS
    for c,r in out['cities'].items():
        assert re.fullmatch(r'\d{6}',c)
        assert all(len(r[k])==len(YEARS) for k in ['gdp','population','sources'])
        for i,y in enumerate(YEARS):
            g,p,u=[r[k][i] for k in ['gdp','population','sources']]
            assert g is None or (isinstance(g,int) and g>0)
            assert p is None or (isinstance(p,int) and p>0)
            if (g or p) and y!=2023:
                assert u and u.startswith(('http://','https://'))
    for k in ['gdp','population']:
        print(k,dict(zip(YEARS,[sum(bool(r[k][i]) for r in out['cities'].values()) for i in range(len(YEARS))])))
def cities():
    return {c['id']:c for c in json.loads((DATA/'cities.json').read_text()) if c['id'][:2]<'70'}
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
    for code,r in baseline['cities'].items():
        for year,url in zip(YEARS,r['sources']):
            if not url or year==2023:continue
            key=f'{code}-{year}'
            file=RAW/key
            if '--download' in sys.argv and not file.exists():download(url,file)
            inputs[key]=url,file
    current=result_for(cities(),inputs)
    check(current)
    if current!=baseline:
        diff=ROOT/'series-review.json'
        diff.write_text(json.dumps(current,ensure_ascii=False,separators=(',',':'))+'\n')
        raise SystemExit(f'Published figures or sources changed. Inspect {diff} before replacing data.')
