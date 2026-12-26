"""Build static search aliases from the snapshot. Run from chinaciv/ after pip install pypinyin."""
import json
from pypinyin import lazy_pinyin
def read(k):
    return json.load(open("data/"+k+".json", encoding="utf-8"))
records = read("cities")+read("states")+read("world")["counties"]
out={}
for rec in records:
    name=rec["name"]
    words=lazy_pinyin(name)
    if name.startswith("重庆"): words[0]="chong"
    if name.startswith("长"): words[0]="chang"
    if name.startswith("厦门"): words[0]="xia"
    out[rec.get("id") or rec.get("geoid") or rec["fips"]]="".join(words)+" "+"".join(w[0] for w in words)
json.dump(out,open("data/search.json","w", encoding="utf-8"), ensure_ascii=False,separators=(',',':'))
