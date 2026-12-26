"""Run python3 scripts/audit.py from any directory. No third-party dependencies."""
from collections import Counter
from pathlib import Path
import json, math, re

DATA = Path(__file__).resolve().parents[1] / "data"
def load(name):
    return json.loads((DATA / (name + ".json")).read_text(encoding="utf-8"))

def main():
    w = load("world")
    assert len(w["states"]) == len(load("states")) == 34
    assert len(w["inset"]["dashes"]) == 10
    n = w["grid"]["rows"] * w["grid"]["cols"]
    for field in ("county", "owner", "water", "cover", "relief", "elev"):
        assert len(w[field]) == n, field
    assert all(-1 <= index < len(w["counties"]) for index in w["county"])
    assert all(-2 <= index < 34 for index in w["owner"])
    cities = {o["id"]: o for o in load("cities")}
    assert len(cities) == 344
    assert len(set(x["geoid"] for x in w["counties"])) == 2874
    for k, patch in load("corrections").items():
        assert patch["url"].startswith("https://")
        cities[k].update(patch)
    for code, city in cities.items():
        assert 0 <= city["cell"] < n and re.fullmatch(r"\d{6}", code)
        if city["gdp_by_industry"]:
            assert abs(sum(city["gdp_by_industry"].values()) / city["gdp"] - 1) < .01, city["name"]
        if city["population"]:
            assert city["population_year"] == 2023
    print("All city records", {k:sum(o[k] is not None for o in cities.values()) for k in ["population","gdp","gdp_by_industry"]})
    for group in ("airports", "ports"):
        for site in load("infrastructure")[group]:
            assert 0 <= site["cell"] < n
    for group in ("roads", "rail"):
        assert all(0 <= a < n and 0 <= b < n for a,b,*_ in load("infrastructure")[group])
    assert len(load("resources")["items"]) == 523
    assert len(load("wonders")["wonders"]) == 143
    ind = load("industry")
    assert len(ind["sectors"]) == 41
    assert abs(sum(s["jobs"] for s in ind["sectors"].values()) / ind["nationalTotal"] - 1) < .002
    jobs = 0
    for key, city in ind["cities"].items():
        assert key in cities and city["source"].startswith(("https://","http://"))
        assert .90 < sum(city["jobs"].values()) / city["total"] < 1.02
        for sector, v in city["jobs"].items():
            jobs += 1
            lq = (v / city["total"]) / (ind["sectors"][sector]["jobs"] / ind["nationalTotal"])
            assert math.isfinite(lq) and lq >= 0
            if key == "440300" and sector == "39":
                assert round(lq, 2) == 4.29
    print("Industrial census",len(ind["cities"]),jobs)
    annual = load("series")
    years = annual["years"]
    assert years == sorted(set(years))
    observed = Counter()
    for k, p in cities.items():
        if int(k[:2]) > 65:
            continue
        line = annual["cities"].get(k)
        for j, year in enumerate(years):
            for field in ("gdp","population"):
                v = line[field][j] if line else None
                if year == 2023 and p[field] is not None:
                    v = p[field]
                if v is None:
                    continue
                observed[(year,field)] += 1
                assert v > 0
                if year != 2023:
                    assert line["sources"][j].startswith(("https://","http://"))
    print("Mainland GDP / population",[(y,observed[y,"gdp"],observed[y,"population"]) for y in years])
    print("OK")

if __name__ == "__main__":
    main()
