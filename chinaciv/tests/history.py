"""Read-only checks of ChinaCiv history and guided tours. See tests/README.md."""
import argparse
from math import cos, radians, sin, sqrt

from pathlib import Path

from regression import check, load_data


def assert_onscreen(world, lon, lat, label):
    # Spherical Albers projection from the declared parameters, in map kilometres.
    proj = world["projection"]
    a, b, lat0, lon0 = [radians(proj[k]) for k in ("lat1", "lat2", "lat0", "lon0")]
    n = (sin(a) + sin(b)) / 2
    c = cos(a) ** 2 + 2 * n * sin(a)
    angle = n * (radians(lon) - lon0)

    def radius(phi):
        return 6371.0088 / n * sqrt(c - 2 * n * sin(phi))

    radius_here = radius(radians(lat))
    x = proj["margin"] - proj["min_x"] + radius_here * sin(angle)
    y = proj["margin"] + proj["max_y"] - radius(lat0) + radius_here * cos(angle)
    check(0 <= x <= world["width"] and 0 <= y <= world["height"], f"Off map: {label}")


def validate(data):
    doc = data["eras"]
    eras, sources = doc["eras"], doc["sources"]
    ids = {item["id"] for item in eras}
    years = [item["year"] for item in eras]
    check(len(ids) == len(eras) >= 33, "Missing snapshot or duplicate id")
    check(0 not in years and years == sorted(set(years)), "Chronological order")
    check(years[0] < -1000 and years[-1] >= 2025, "Historical range")
    totals = {k: sum(len(e[k]) for e in eras) for k in ("events", "places", "routes")}
    totals.update(eras=len(eras), sources=len(sources))
    for key, total in totals.items():
        check(doc["meta"]["counts"][key] == total, f"Incorrect {key} count")
    for source in sources.values():
        check(source["url"].startswith(("http://", "https://")) and source["title"], source)
    for era in eras:
        label = era["name"]
        check(era["sources"] and set(era["sources"]) <= sources.keys(), label + " sources")
        check(era["group"] in doc["meta"]["groups"], label + " group")
        check(era["places"], label + " locations")
        for p in era["places"]:
            check(p["role"] in ("capital", "city", "site") and p["modern"] and p["note"], p["name"])
            assert_onscreen(data["world"], p["lon"], p["lat"], p["name"])
        for route in era["routes"]:
            check(len(route["points"]) >= 2 and route["kind"] in doc["meta"]["kinds"], route["name"])
            for lon, lat in route["points"]:
                assert_onscreen(data["world"], lon, lat, route["name"])
        events = [e["year"] for e in era["events"]]
        check(events == sorted(events) and 0 not in events and max(events) <= era["year"], label + " dates")
    print("History OK:", totals)

    tours = data["tours"]
    cities = {p["id"] for p in data["cities"]}
    check(len(tours) == len({t["id"] for t in tours}) >= 6, "Tour IDs")
    for tour in tours:
        check(tour["title"] and tour["summary"] and len(tour["steps"]) >= 3, tour["id"])
        for step in tour["steps"]:
            check(step["city"] in cities and 1 <= step["zoom"] <= 12, step["title"])
            check(step["layer"] in ("terrain", "rail", "roads", "ports", "wonders", "energy"), step["layer"])
            check(step["url"].startswith(("http://", "https://")) and step["text"], step["title"])
    print(f"Tours OK: {len(tours)} routes, {sum(len(t['steps']) for t in tours)} stops")

# One synchronous traversal verifies every selection, independently of transition timing.
NAVIGATION = """({eras, tours}) => {
    const one = selector => document.querySelector(selector);
    const click = (cmd, container = '') => {
        const node = one(container + ' [data-action="' + cmd + '"]');
        if (!node) throw Error('Missing action ' + cmd);
        node.click();
    };
    const assert = (ok, label) => { if (!ok) throw Error('Unexpected ' + label); };
    click('tab:time', '#nav');
    for (const e of eras) {
        click('era:' + e.id, '#ruler');
        const title = one('#panel h1').textContent;
        assert(title === e.name, 'era ' + title);
        assert(document.querySelectorAll('#panel .event').length === e.events.length, 'events ' + e.id);
        assert(document.querySelectorAll('#panel .refs a').length === e.sources.length, 'citation count ' + e.id);
        for (const [k,p] of e.places.entries()) {
            click('spot:' + k, '#panel');
            assert(one('#panel .feature').textContent.includes(p.note), 'site ' + p.name);
        }
        for (const [k,p] of e.routes.entries()) {
            click('route:' + k, '#panel');
            assert(one('#panel .feature').textContent.includes(p.note), 'route ' + p.name);
        }
    }
    click('present', 'footer');
    for (const t of tours) {
        click('tab:tours', '#nav');
        click('tour:' + t.id, '#modal');
        for (const [k,p] of t.steps.entries()) {
            if (k) click('tour:' + t.id + ':' + k, '#panel');
            assert(one('#panel .tourText').textContent === p.text, 'step ' + t.id + '/' + k);
            assert(one('#panel a').getAttribute('href') === p.url, 'source ' + t.id + '/' + k);
        }
    }
}"""


def history_ui(page, data):
    from urllib.parse import parse_qs, urlsplit

    page.emulate_media(reduced_motion="reduce")
    page.set_viewport_size({"width": 1280, "height": 850})
    page.locator("#home").click()
    page.evaluate(NAVIGATION, {"eras": data["eras"]["eras"], "tours": data["tours"]})
    page.locator('#panel [data-action^="city:"]').first.click()
    page.wait_for_timeout(350)
    check("tour" not in parse_qs(urlsplit(page.url).fragment), "City link still carries tour state")
    page.locator('#nav [data-action="tab:time"]').click()
    page.locator('#ruler [data-action="era:tang"]').click()
    page.locator('#panel [data-action="spot:0"]').click()
    page.locator('#panel [data-action="modern"]').click()
    page.wait_for_timeout(350)
    page.reload()
    page.wait_for_selector("#loading", state="hidden")
    check("长安" in page.locator("#panel .feature").inner_text(), "Place link restore")
    page.keyboard.press("]")
    eras = data["eras"]["eras"]
    target = next(i for i, e in enumerate(eras) if e["id"] == "tang") + 1
    check(page.locator("#panel h1").inner_text() == eras[target]["name"], "Next historical snapshot")
    page.set_viewport_size({"width": 390, "height": 844})
    page.locator('#panel [data-action="eraIndex"]').click()
    page.fill("#pastFind", "三国")
    page.locator('#pastList [data-action="era:three"]').click()
    check(page.locator("#panel h1").inner_text() == "三国", "Era search")
    check(page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Timeline overflow")
    page.locator('[data-action="readBoth"]').click()
    page.select_option('#otherEpoch','tang')
    page.locator('[data-action="dual:tang"]').click()
    page.wait_for_timeout(600)
    check("other=tang" in page.url and "盛唐" in page.locator('.paired').inner_text(),"Cross-period overlay")
    page.locator('[data-action="swap"]').click()
    check(page.locator('#panel h1').inner_text() == "盛唐", "Primary / secondary exchange")
    page.locator('[data-action="single"]').click()
    check(not page.locator('.paired').count(), "Remove overlay")
    page.fill("#search", "三国")
    page.press("#search", "Enter")
    check(page.locator('#panel h1').inner_text() == "三国", "Search from header")
    page.locator('#nav [data-action="tab:data"]').click()
    page.locator('#panel [data-action="level:province"]').click()
    page.locator('footer [data-action="year:2025"]').click()
    check(page.locator('.barRow').count() == 31, "31 provinces in 2025")
    page.locator('footer [data-action="animateYears"]').click()
    page.wait_for_timeout(2900)
    check("2022" in page.locator('footer #ruler .active span').inner_text(), "Annual playback")
    page.locator('footer [data-action="animateYears"]').click()
    page.evaluate("location.hash='compare=440300,440100&sector=39'")
    page.wait_for_selector("#modal #对比行业")
    page.wait_for_timeout(350)
    check('compare=' in page.url, "Preserve comparison link")
    page.reload()
    page.wait_for_selector("#modal #对比行业")
    check("4.29" in page.locator('#modal table').inner_text(), "Comparison reload")
    print("History UI OK: all periods, places, connections and tour stops, deep links and search")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()
    validate(load_data(args.root))
