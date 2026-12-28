import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("query", Path(__file__).with_name("query.py"))
query = importlib.util.module_from_spec(spec)
spec.loader.exec_module(query)

class QueryTests(unittest.TestCase):
    def test_city_projection_and_annual_source(self):
        rows = query.city("深圳", requested="gdp,population")["cities"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["id"], "440300")
        self.assertNotIn("footprint", rows[0])
        annual = query.city("440300", year=2025, requested="gdp")["cities"][0]
        series = query.load("series")
        i = series["years"].index(2025)
        self.assertEqual(annual["gdp"], series["cities"]["440300"]["gdp"][i])
        self.assertEqual(annual["source"], series["cities"]["440300"]["sources"][i])
        self.assertNotIn("population", annual)

    def test_corrected_value_and_provenance(self):
        patches = query.load("corrections")
        raw = {x["id"]: x for x in query.load("cities")}
        code, patch = next((c, p) for c, p in patches.items() if "population" in p)
        row = query.city(code, requested="population")["cities"][0]
        self.assertEqual(row["population"], patch["population"])
        self.assertEqual(row["corrections"]["population"]["original"], raw[code].get("population"))
        self.assertEqual(row["correction_source"], patch["url"])

    def test_missing_and_summary(self):
        out = query.missing("gdp", year=2025, limit=2)
        self.assertLessEqual(len(out["cities"]), 2)
        self.assertEqual(out["truncated"], out["count"] > 2)
        for r in out["cities"]:
            self.assertIsNone(query.city(r["id"], year=2025, requested="gdp")["cities"][0]["gdp"])
        self.assertEqual(query.summary()["cities"], len(query.load("cities")))
        self.assertEqual(query.schema("eras")["era_count"], len(query.load("eras")["eras"]))

    def test_bounded_era_search(self):
        out = query.era("tang", detail=True, limit=2)
        self.assertEqual(out["eras"][0]["id"], "tang")
        self.assertLessEqual(len(out["eras"][0]["places"]), 2)
        self.assertGreaterEqual(out["eras"][0]["place" + "s_count"], len(out["eras"][0]["places"]))
        out = query.search("长安", limit=3)
        self.assertGreater(out["count"], 0)
        self.assertLessEqual(len(out["results"]), 3)

    def test_invalid_requests(self):
        with self.assertRaises(ValueError):
            query.city("深圳", year=1900)
        with self.assertRaises(ValueError):
            query.city("深圳", requested="unknown")
        with self.assertRaises(ValueError):
            query.missing("nonsense")
        self.assertEqual(query.city("绝不存在的城市")["count"], 0)

if __name__ == "__main__":
    unittest.main()
