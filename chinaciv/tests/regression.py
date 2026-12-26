"""ChinaCiv data and browser checks. Run from any directory with Python >= 3.10."""

from __future__ import annotations

import argparse
import csv
import json
import mimetypes
import os
import shutil
import tempfile
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit


def check(ok, reason):
    if not ok:
        raise AssertionError(reason)


def load_data(root):
    return {
        path.stem: json.loads(path.read_text(encoding="utf-8"))
        for path in (root / "data").glob("*.json")
    }


def build_reference(data):
    """Recreate the overrides from raw files, without importing any web code."""
    cities = {p["id"]: dict(p) for p in data["cities"] if p["id"][:2] < "71"}
    for code, patch in data["corrections"].items():
        p = cities[code]
        p.update(patch)
        if p["population"] and p["pop_census_2020"] and code not in ("130600", "610400"):
            p["growth"] = p["population"] / p["pop_census_2020"] - 1
    series = data["series"]
    j = series["years"].index(2023)
    for code, rec in series["cities"].items():
        if not rec["sources"][j] or code not in cities:
            continue
        p = cities[code]
        for key in ("gdp", "population"):
            if p.get(key) is None and rec[key][j] is not None:
                p[key] = rec[key][j]
                if key == "population" and p.get("pop_census_2020") and code not in ("130600", "610400"):
                    p["growth"] = p["population"] / p["pop_census_2020"] - 1
    provinces = {p["fips"]: p for p in data["states"] if p["fips"] < "71"}
    return cities, provinces


def check_data(data, cities, provinces):
    w = data["world"]
    grid_size = w["grid"]["cols"] * w["grid"]["rows"]
    for key in ("owner", "county", "elev", "relief", "cover", "water"):
        check(len(w[key]) == grid_size, f"Unexpected grid size for {key}")
    check(set(w["owner"]) >= set(range(34)), "A province is missing from the map")
    check(len(w["inset"]["dashes"]) == 10, "Inset geometry incomplete")
    check(any(p["id"] == "460300" for p in w["inset"]["labels"]), "Missing Sansha")
    check(len(data["states"]) == 34 and len(provinces) == 31, "Province scope")
    rows = data["cities"]
    check(len(rows) == len({c["id"] for c in rows}) == 344, "City IDs or coverage")
    check(len(cities) == 336, "Unexpected mainland sample universe")
    check(len({c["cell"] for c in rows}) == len(rows), "Duplicate banner cell")
    for city in rows:
        owner = w["owner"][city["cell"]]
        check(owner >= 0 and w["states"][owner]["fips"] in city["states"], city["id"])
    for code, city in cities.items():
        if city["gdp_by_industry"]:
            total = sum(city["gdp_by_industry"].values())
            check(abs(total / city["gdp"] - 1) < 0.01, f"{code} GDP subtotal")
        if city["growth"] is not None:
            calc = city["population"] / city["pop_census_2020"] - 1
            check(abs(calc - city["growth"]) < 0.0001, f"{code} population growth")
    for code in ("130600", "610400"):
        check(cities[code]["growth"] is None, f"{code} scope change")

    industry = data["industry"]
    check(industry["nationalTotal"] == 114_289_000, "National industrial workforce")
    check(len(industry["sectors"]) == 41, "Industry classification")
    for code, city in industry["cities"].items():
        jobs = city["jobs"]
        check(code in cities and jobs.keys() <= industry["sectors"].keys(), code)
        check(city["total"] > 0 and min(jobs.values()) >= 0, f"{code} jobs range")
        # Some rows are suppressed. Published totals, not disclosed sums, are the denominator.
        check(sum(jobs.values()) <= city["total"] * 1.01, f"{code} industry sum")
        check(city["source"].startswith(("http://", "https://")), f"{code} industry citation")
    shenzhen = industry["cities"]["440300"]
    check(shenzhen["jobs"]["39"] == 1_550_154, "Shenzhen electronics numerator")
    check(shenzhen["total"] == 3_937_425, "Shenzhen workforce denominator")

    series = data["series"]
    years = series["years"]
    check(years == sorted(set(years)) and 2023 in years, "Series years")
    state_series = series.get("states", {})
    if "states" in series:
        check(state_series.keys() == provinces.keys(), "Province series coverage")
        for muni in ("11", "12", "31", "50"):
            for key in ("gdp", "population"):
                check(state_series[muni][key] == series["cities"][muni + "0000"][key], f"{muni} {key} scope")
        for code, rec in state_series.items():
            for key in ("gdp", "population"):
                check(all(v is not None and v > 0 for v in rec[key]), f"{code} missing {key}")
    for code, rec in (series["cities"] | state_series).items():
        for field in ("population", "gdp", "sources"):
            check(len(rec[field]) == len(years), f"{code} {field} series length")
        for j, year in enumerate(years):
            if year == 2023:
                if "states" in series:
                    current = cities.get(code) or provinces[code]
                    for key in ("gdp", "population"):
                        check(rec[key][j] == current.get(key), f"{code} inconsistent 2023 {key}")
                continue
            if any(rec[k][j] is not None for k in ("population", "gdp")):
                check(rec["sources"][j], f"{code} {year} missing provenance")
    count = sum(len(x["jobs"]) for x in industry["cities"].values())
    print(f"Data OK: {len(rows)} cities, {len(industry['cities'])} industrial samples, {count} sector observations")


def expected(data, region, key, year, sector):
    """One unrounded reference value, expressed in the unit printed by the app."""
    code = region.get("id") or region["fips"]
    if key in ("jobs", "share", "lq"):
        ind = data["industry"]
        city = ind["cities"].get(code)
        if not city or sector not in city["jobs"]:
            return None
        jobs = city["jobs"][sector]
        if key == "jobs":
            return jobs
        share = jobs / city["total"]
        if key == "share":
            return share * 100
        return share * ind["nationalTotal"] / ind["sectors"][sector]["jobs"]

    if key in ("population", "gdp", "per", "census"):
        if year == 2020 or key == "census":
            return region["pop_census_2020"] / 10_000
        pop, gdp = region.get("population"), region.get("gdp")
        rows = data["series"]
        rec = (rows["cities"] if len(code) > 2 else rows.get("states", {})).get(code)
        if len(code) > 2 or rec:
            idx = rows["years"].index(year)
            if year != 2023 or pop is None:
                pop = rec["population"][idx] if rec else None
            if year != 2023 or gdp is None:
                gdp = rec["gdp"][idx] if rec else None
        if key == "gdp":
            return gdp / 1e8 if gdp is not None else None
        if key == "population":
            return pop / 10_000 if pop is not None else None
        return gdp / pop / 10_000 if pop and gdp is not None else None

    va = region.get("gdp_by_industry") or {}
    if key in ("primary", "secondary", "tertiary"):
        return va[key] / 1e8 if key in va else None
    if key in ("p1", "p2", "p3"):
        val = va.get({"p1": "primary", "p2": "secondary", "p3": "tertiary"}[key])
        return val * 100 / region["gdp"] if val is not None else None
    if key in ("forest", "crop", "grass", "wetland", "developed"):
        val = region["land"].get(key)
        return val * 100 if val is not None else None
    if key == "growth":
        return 100 * region["growth"] if region["growth"] is not None else None

    relation = "state" if len(code) == 2 else "cbsa"
    if key in ("wonders", "heritage", "universities"):
        rule = {"heritage": "unesco_whs", "universities": "university"}.get(key)
        return sum(
            1 for x in data["wonders"]["wonders"]
            if x[relation] == code and (not rule or x["rule"] == rule)
        )
    if key in ("power", "resources"):
        energy = data["resources"]
        rows = [x for x in energy["items"] if x[relation] == code]
        if key == "resources":
            return len(rows)
        power = {k["id"] for k in energy["types"] if k["unit"] == "MW"}
        return sum(x["value"] or 0 for x in rows if x["type"] in power) or None
    if key in ("airport", "port", "teu"):
        field = {"airport": "passengers", "port": "cargo_t", "teu": "teu"}[key]
        table = data["infrastructure"]["airports" if key == "airport" else "ports"]
        values = [x[field] for x in table if x[relation] == code and x[field] is not None]
        return sum(values) / 10_000 if values else None
    raise ValueError(f"Define an independent check for new metric: {key}")


COLLECT = """() => {
    const all = sel => [...document.querySelectorAll(sel)];
    const click = cmd => document.querySelector('[data-action="' + cmd + '"]').click();
    const select = (sel, val) => {
        const node = document.querySelector(sel);
        node.value = val;
        node.dispatchEvent(new Event('change', {bubbles:true}));
    };
    const options = sel => all(sel + ' option').map(x => x.value);
    const output = [];
    for (const level of ['city', 'province']) {
        click('level:' + level);
        for (const key of options('#panel #指标')) {
            select('#panel #指标', key);
            const sectors = options('#panel #行业');
            for (const sector of sectors.length ? sectors : ['39']) {
                if (sectors.length) select('#panel #行业', sector);
                const years = all('#panel [data-action^="year:"]').map(x => +x.dataset.action.slice(5));
                for (const year of years.length ? years : [2023]) {
                    if (years.length) click('year:' + year);
                    const values = all('#panel .barRow').map(r => [
                        r.dataset.action.slice(5), r.querySelector('em').textContent
                    ]);
                    output.push([level,key,year,sector,values]);
                }
            }
        }
    }
    return output;
}"""


def compare_rankings(data, cities, provinces, tables):
    count = 0
    keys = set()
    for level, key, year, sector, rows in tables:
        scope = provinces if level == "province" else cities
        ref = {code: expected(data, p, key, year, sector) for code, p in scope.items()}
        missing = {code for code, value in ref.items() if value is not None}
        last = float("inf")
        label = f"{level} {key}/{year}/{sector}"
        keys.add((level, key, year, sector))
        # Displayed strings have at most zero, one or two decimals.
        tolerance = 0.005001
        if key in ("p1", "p2", "p3", "airport", "port", "teu", "forest", "crop", "grass", "wetland", "developed"):
            tolerance = 0.050001
        if key == "power":
            tolerance = 0.500001
        for code, text in rows:
            val = float(text.replace(",", "").split()[0])
            check(code in missing, f"{label}: duplicate or unexpected {code}")
            check(abs(val - ref[code]) <= tolerance, f"{label} {code}: {val} vs {ref[code]}")
            check(val <= last, f"{label} ordering at {code}")
            missing.remove(code)
            last = val
            count += 1
        check(not missing, f"{label}: missing {sorted(missing)[:6]}")
    check(len(keys) >= (192 if "states" in data["series"] else 179), "Missing one or more selectors")
    print(f"Rankings OK: {len(keys)} combinations, {count} rows")


URL = "https://chinaciv.test/vibeproject/chinaciv/"


def browser_tests(root, data, cities, provinces):
    from playwright.sync_api import sync_playwright

    # Local-only, intercepting all requests. No running server or external host required.
    def serve(route):
        url = route.request.url
        if not url.startswith(URL):
            route.abort()
            return
        path = unquote(urlsplit(url[len(URL):]).path) or "index.html"
        target = (root / path).resolve()
        if not target.is_relative_to(root) or not target.is_file():
            route.fulfill(status=404)
            return
        mime = "text/javascript" if target.suffix == ".js" else mimetypes.guess_type(path)[0]
        route.fulfill(body=target.read_bytes(), content_type=mime or "application/octet-stream")

    with sync_playwright() as driver:
        exe = os.getenv("CHROMIUM") or shutil.which("chromium") or shutil.which("chromium-browser")
        browser = driver.chromium.launch(executable_path=exe)
        context = browser.new_context(viewport={"width": 1366, "height": 860}, locale="zh-CN")
        context.route("**/*", serve)
        page = context.new_page()
        page.set_default_timeout(60_000)
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
        page.on("requestfailed", lambda r: errors.append(r.url))
        page.goto(URL)
        page.wait_for_selector("#loading", state="hidden")
        check("344" in page.locator("#panel").inner_text(), "National overview")
        click = lambda cmd: page.locator(f'[data-action="{cmd}"]:visible').first.click()
        click("tab:data")
        page.wait_for_selector("#指标")
        tables = page.evaluate(COLLECT)
        compare_rankings(data, cities, provinces, tables)

        click("level:city")
        page.select_option("#指标", "lq")
        page.select_option("#panel #行业", "39")
        click("pick:440300")
        check("4.29" in page.locator(".metricFocus").inner_text(), "Shenzhen LQ")
        with page.expect_download() as pending:
            click("download")
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "ranking.csv"
            pending.value.save_as(path)
            with path.open(encoding="utf-8-sig", newline="") as f:
                rows = list(csv.DictReader(f))
            check(len(rows) == page.locator("#panel .barRow").count(), "CSV row count")
            sz = next(x for x in rows if x["地区代码"] == "440300")
            check(abs(float(sz["数值"]) - 4.2938527) < 0.0001, "CSV numeric fidelity")
        click("tab:compare")
        page.select_option("#对比行业", "36")
        check("0.66" in page.locator("#modal table").inner_text(), "Auto manufacturing LQ")
        page.select_option("#添加城市", "500000")
        check(page.locator("#modal thead th").count() == 5, "Four city comparison")
        click("remove:500000")
        click("close")
        page.wait_for_timeout(350)
        active = page.input_value("#panel #行业")
        check(active == parse_qs(urlsplit(page.url).fragment)["sector"][0], "Sector link mismatch")
        page.select_option("#指标", "population")
        click("year:2023")
        click("change:d")
        sample = page.locator("#panel").inner_text()
        check("咸阳" not in sample and "保定" not in sample, "Cross-scope population delta")
        click("scatter")
        check(page.locator(".scatter button").count() > 200, "Scatter sample")
        click("close")
        page.set_viewport_size({"width": 390, "height": 844})
        page.locator("#home").click()
        page.fill("#search", "shenzhen")
        page.press("#search", "Enter")
        page.wait_for_selector('#panel [data-action="detail:440300:39"]', state="attached")
        click("detail:440300:39")
        check("1,550,154" in page.locator("#modal").inner_text(), "Evidence on mobile")
        check(page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Mobile overflow")
        click("close")
        if 'eras' in data and 'tours' in data:
            from history import history_ui

            history_ui(page, data)
        check(not errors, errors)
        browser.close()
        print("UI OK: CSV export, comparison state, population scope, scatter, mobile search")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    cli.add_argument("--browser", action="store_true", help="Run Chromium checks with Playwright")
    args = cli.parse_args()
    root = args.root.resolve()
    data = load_data(root)
    cities, provinces = build_reference(data)
    check_data(data, cities, provinces)
    if 'eras' in data and 'tours' in data:
        from history import validate

        validate(data)
    if args.browser:
        browser_tests(root, data, cities, provinces)
