"""Bounded, read-only queries over the existing ChinaCiv data (Python 3.10+)."""
import argparse
from collections import Counter
import json
from pathlib import Path
import sys
import unicodedata

DATA = Path(__file__).resolve().parents[1] / "data"
DATASETS = ("cities", "corrections", "series", "industry", "eras")
DEFAULT_CITY_FIELDS = ("id", "name", "full", "kind", "population", "population_year",
                       "gdp", "gdp_year", "currency", "note")
ANNUAL = ("gdp", "population", "sources")

def load(name):
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))

def key(value):
    return unicodedata.normalize("NFKC", str(value)).casefold().strip()

def cap(value):
    n = int(value)
    if not 1 <= n <= 1000:
        raise argparse.ArgumentTypeError("limit must be in 1..1000")
    return n

def emit(value):
    print(json.dumps(value, ensure_ascii=False, indent=2))

def city_records():
    raw, corrections = load("cities"), load("corrections")
    return [(r, {**r, **corrections.get(r["id"], {})}, corrections.get(r["id"], {})) for r in raw]

def match_cities(term, records):
    q = key(term)
    if not q:
        raise ValueError("empty city query")
    exact = [r for r in records if q in [key(r[1].get(f, "")) for f in ("id", "name", "full")]]
    return exact or [r for r in records if any(q in key(r[1].get(f, "")) for f in ("id", "name", "full"))]

def fields_for(value, default, valid):
    fields = tuple(dict.fromkeys(f.strip() for f in value.split(",") if f.strip())) if value else default
    unknown = set(fields) - set(valid)
    if unknown or not fields:
        raise ValueError(f"Unknown/empty fields: {', '.join(sorted(unknown))}; available: {', '.join(sorted(valid))}")
    return fields

def select(row, fields):
    return {f: row.get(f) for f in fields}

def annual_row(series, code, year):
    years = series["years"]
    if year not in years:
        raise ValueError(f"Year {year} unavailable; valid years: {years}")
    i = years.index(year)
    row = series["cities"].get(code, {})
    def at(field):
        values = row.get(field) or []
        return values[i] if i < len(values) else None
    return {"gdp": at("gdp"), "population": at("population"), "source": at("sources")}

def city(term, year=None, requested=None, limit=10):
    records = city_records()
    hits = match_cities(term, records)
    if not hits:
        return {"query": term, "count": 0, "cities": []}
    if year is not None:
        series = load("series")
        # Validate even if a city lacks an annual series.
        if year not in series["years"]:
            raise ValueError(f"Year {year} unavailable; valid years: {series['years']}")
        fields = fields_for(requested, ("gdp", "population"), ("gdp", "population"))
        return {"query": term, "dataset": "series.json (年度序列，非城市档案)",
                "year": year, "count": len(hits), "truncated": len(hits) > limit,
                "cities": [{"id": effective["id"], "name": effective["name"],
                            **select(annual_row(series, effective["id"], year), fields),
                            "source": annual_row(series, effective["id"], year)["source"]}
                           for _, effective, _ in hits[:limit]]}
    valid = set().union(*(r[1].keys() for r in records))
    fields = fields_for(requested, DEFAULT_CITY_FIELDS, valid | set(DEFAULT_CITY_FIELDS))
    cities = []
    for raw, effective, patch in hits[:limit]:
        result = {"id": effective["id"], "name": effective["name"], **select(effective, fields)}
        applied = {f: {"original": raw.get(f), "corrected": patch[f]} for f in fields if f in patch}
        if applied:
            result["corrections"] = applied
        if patch.get("url"):
            result["correction_source"] = patch["url"]
        cities.append(result)
    return {"query": term, "dataset": "cities.json + corrections.json (校订覆盖)",
            "count": len(hits), "truncated": len(hits) > limit, "cities": cities}

def schema(name):
    data = load(name)
    if name == "cities":
        counts = Counter(k for row in data for k in row)
        return {"dataset": name, "records": len(data), "field_counts": dict(sorted(counts.items()))}
    if name == "corrections":
        return {"dataset": name, "records": len(data),
                "field_counts": dict(sorted(Counter(k for row in data.values() for k in row).items()))}
    if name == "series":
        return {"dataset": name, "years": data["years"], "city_count": len(data["cities"]),
                "state_count": len(data["states"]), "metric_fields": list(ANNUAL)}
    if name == "industry":
        return {"dataset": name, "year": data["year"], "city_count": len(data["cities"]),
                "sector_count": len(data["sectors"]), "fields": list(data)}
    return {"dataset": name, "era_count": len(data["eras"]), "source_count": len(data["sources"]),
            "era_fields": sorted(set().union(*(r.keys() for r in data["eras"])))}

def summary():
    records = city_records()
    series = load("series")
    industry, eras = load("industry"), load("eras")
    coverage = {}
    for i, y in enumerate(series["years"]):
        coverage[str(y)] = {f: sum(i < len(r.get(f) or []) and r[f][i] is not None
                                  for r in series["cities"].values()) for f in ("gdp", "population")}
    return {"cities": len(records), "corrected_cities": sum(bool(patch) for _, _, patch in records),
            "annual_city_records": len(series["cities"]), "annual_coverage": coverage,
            "industry_city_records": len(industry["cities"]), "industry_year": industry["year"],
            "historical_eras": len(eras["eras"]), "historical_sources": len(eras["sources"]),
            "note": "覆盖统计按原数据集记录计算，未对外部来源进行复核。"}

def missing(field, year=None, limit=20):
    records = city_records()
    if year is None:
        if field not in set().union(*(r[1].keys() for r in records)):
            raise ValueError(f"unknown city field: {field}")
        hits = [{"id": r["id"], "name": r["name"]} for _, r, _ in records if r.get(field) is None]
    else:
        if field not in ("gdp", "population"):
            raise ValueError("annual metrics: gdp, population")
        series = load("series")
        if year not in series["years"]:
            raise ValueError(f"Year {year} unavailable; valid years: {series['years']}")
        hits = [{"id": r["id"], "name": r["name"]} for _, r, _ in records
                if r["id"] in series["cities"] and annual_row(series, r["id"], year)[field] is None]
    return {"field": field, "year": year, "count": len(hits), "truncated": len(hits) > limit,
            "note": "年度缺失仅统计已有年度序列的城市；档案缺失统计所有档案。",
            "cities": hits[:limit]}

def era(term, detail=False, limit=10):
    data = load("eras")
    q = key(term)
    if not q:
        raise ValueError("empty era query")
    rows = data["eras"]
    exact = [r for r in rows if q in [key(r.get(f, "")) for f in ("id", "name", "year")]]
    hits = exact or [r for r in rows if any(q in key(r.get(f, "")) for f in ("id", "name", "label", "period"))]
    results = []
    for r in hits[:limit]:
        item = select(r, ("id", "name", "year", "label", "period", "title", "summary"))
        item.update({f + "_count": len(r.get(f, [])) for f in ("places", "events", "routes", "sources")})
        if detail:
            for f in ("places", "events", "routes"):
                item[f] = r.get(f, [])[:limit]
            item["sources"] = [{"id": s, **data["sources"].get(s, {})} for s in r.get("sources", [])[:limit]]
        results.append(item)
    return {"query": term, "count": len(hits), "truncated": len(hits) > limit,
            "detail_limit_per_section": limit if detail else None, "eras": results}

def search(term, limit=10):
    q = key(term)
    if not q:
        raise ValueError("empty search query")
    hits = []
    for _, r, _ in match_cities(term, city_records()):
        hits.append({"kind": "city", "id": r["id"], "name": r["name"]})
    for r in load("eras")["eras"]:
        for field in ("name", "title", "summary"):
            if q in key(r.get(field, "")):
                hits.append({"kind": "era", "id": r["id"], "name": r["name"], "match": str(r[field])[:200]})
                break
        for place in r.get("places", []):
            if any(q in key(place.get(f, "")) for f in ("name", "modern", "note")):
                hits.append({"kind": "historical_place", "era": r["id"],
                             "name": place.get("name"), "modern": place.get("modern")})
        for event in r.get("events", []):
            if q in key(event.get("text", "")):
                hits.append({"kind": "historical_event", "era": r["id"], "year": event.get("year"),
                             "text": str(event.get("text", ""))[:200]})
    return {"query": term, "count": len(hits), "truncated": len(hits) > limit, "results": hits[:limit]}

def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    s = sub.add_parser("schema")
    s.add_argument("dataset", choices=DATASETS)
    sub.add_parser("summary")
    p = sub.add_parser("city")
    p.add_argument("term"); p.add_argument("--year", type=int); p.add_argument("--fields")
    p.add_argument("--limit", type=cap, default=10)
    p = sub.add_parser("era")
    p.add_argument("term"); p.add_argument("--detail", action="store_true")
    p.add_argument("--limit", type=cap, default=10)
    p = sub.add_parser("search")
    p.add_argument("term"); p.add_argument("--limit", type=cap, default=10)
    p = sub.add_parser("missing")
    p.add_argument("--field", required=True); p.add_argument("--year", type=int)
    p.add_argument("--limit", type=cap, default=20)
    a = parser.parse_args(argv)
    if a.command == "schema":
        result = schema(a.dataset)
    elif a.command == "summary":
        result = summary()
    elif a.command == "city":
        result = city(a.term, a.year, a.fields, a.limit)
    elif a.command == "era":
        result = era(a.term, a.detail, a.limit)
    elif a.command == "search":
        result = search(a.term, a.limit)
    else:
        result = missing(a.field, a.year, a.limit)
    emit(result)
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError, KeyError) as e:
        print(f"ERROR: {e}", file=sys.stderr)
        sys.exit(1)
