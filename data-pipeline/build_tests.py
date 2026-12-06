"""
Build data/generated/tests.json: what common lab tests and scans cost in the
big metros, from the crawled lab listings plus two reference points.

Inputs (run the crawlers first; all resumable):
    data-pipeline/test_catalogue.json                  curated tests and source ids
    data-pipeline/output/labs/onemg_cache.jsonl        sources/onemg.py
    data-pipeline/output/labs/redcliffe_cache.jsonl    sources/redcliffe.py
    data-pipeline/output/labs/whatsthecost_cache.jsonl sources/whatsthecost.py
    data/generated/cghs_rates.json                     build_procedures.py
    data/generated/meta.json                           build_static_data.py (city names)

Rules:
- A city's range (low/high) comes from lab prices only. WhatsTheCost's
  figures are their own modelled estimates and are carried separately.
- Matching is by the exact source ids in the catalogue; nothing is guessed.
- A city is listed for a test only when at least one lab prices it.
- CGHS is the NABH-hospital rate for the catalogue's code (Tier-I city).

Usage: python data-pipeline/build_tests.py
"""

import json
import sys
from pathlib import Path
from urllib.parse import urlparse

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE / "sources"))
from labs_common import METROS, OUT_DIR, load_catalogue  # noqa: E402

GENERATED = ROOT / "data" / "generated"
ALLOWED_HOSTS = {"www.1mg.com", "redcliffelabs.com", "whatsthecost.in"}
GROUPS = ["blood", "mri", "ct", "ultrasound", "xray", "heart", "other"]
LAB_NAMES = {"onemg": "Tata 1mg Labs", "redcliffe": "Redcliffe Labs"}
# Search-only words a patient might type, per group (never shown). The
# catalogue holds each test's own aliases; these add the plain group word in
# English, Hindi and Hinglish.
GROUP_ALIASES = {
    "blood": ["blood test", "lab test", "खून की जाँच", "ब्लड टेस्ट", "जाँच"],
    "mri": ["mri", "mri scan", "एमआरआई"],
    "ct": ["ct scan", "cat scan", "सीटी स्कैन"],
    "ultrasound": ["ultrasound", "sonography", "अल्ट्रासाउंड", "सोनोग्राफी"],
    "xray": ["x-ray", "xray", "एक्स-रे", "एक्सरे"],
    "heart": ["heart test", "दिल की जाँच", "हार्ट टेस्ट"],
    "other": [],
}


def read_cache(name: str) -> dict:
    path = OUT_DIR / f"{name}_cache.jsonl"
    out = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rec = json.loads(line)
                out[rec["key"]] = rec
    return out


def main():
    catalogue = load_catalogue()
    onemg = read_cache("onemg")
    redcliffe = read_cache("redcliffe")
    wtc = read_cache("whatsthecost")

    cghs = {}
    for r in json.loads((GENERATED / "cghs_rates.json").read_text(encoding="utf-8")):
        slot = cghs.setdefault(r["code"], {"code": r["code"], "name": r["name"]})
        try:
            rate = int(str(r["generalWard"]).replace(",", ""))
        except ValueError:
            continue
        slot["rate" if r["nabh"] else "rateNonNabh"] = rate

    meta = json.loads((GENERATED / "meta.json").read_text(encoding="utf-8"))
    city_names = {c["slug"]: c["city"] for s in meta["states"] for c in s["cities"]}
    for city in METROS:
        assert city in city_names, f"{city} is not a /hospitals city"

    tests = []
    fetched_dates = []
    wtc_dates = []
    missing_wtc = []
    for t in catalogue:
        assert t["group"] in GROUPS, t["slug"]
        cities = []
        for city in METROS:
            offers = []
            for source, cache, sid in (("onemg", onemg, t.get("onemg")),
                                       ("redcliffe", redcliffe, t.get("redcliffe"))):
                if not sid:
                    continue
                rec = cache.get(f"{sid}|{city}")
                if not rec or not rec.get("offered"):
                    continue
                offers.append({
                    "source": source,
                    "lab": LAB_NAMES[source],
                    "price": rec["price"],
                    "mrp": rec.get("mrp"),
                    "startsAt": bool(rec.get("startsAt")),
                    "homeCollectionFee": rec.get("homeCollectionFee"),
                    "url": rec["url"],
                })
                fetched_dates.append(rec["fetched"])
            if not offers:
                continue
            offers.sort(key=lambda o: o["price"])
            estimate = None
            for cand in t.get("wtc") or []:
                page = wtc.get(f"{cand['item']}|{city}")
                if not page:
                    continue
                hit = next((v for v in page["variants"] if v["label"] == cand["label"]), None)
                if hit:
                    estimate = {"label": hit["label"], "low": hit["low"], "high": hit["high"],
                                "url": page["url"], "date": page.get("dateModified")}
                    wtc_dates.append(page["fetched"])
                    break
            if t.get("wtc") and not estimate:
                missing_wtc.append(f"{t['slug']}|{city}")
            prices = [o["price"] for o in offers]
            # The top of the range is a real ceiling only if the dearest
            # listing is a fixed price. A "starts at" price (1mg's cheapest
            # partner centre) has no known top, so high is null: "From ₹X".
            dearest = max(offers, key=lambda o: o["price"])
            cities.append({
                "city": city,
                "cityName": city_names[city],
                "low": min(prices),
                "high": None if dearest["startsAt"] else max(prices),
                "offers": offers,
                "wtc": estimate,
            })
        ref = cghs.get(t["cghs"]) if t.get("cghs") else None
        if t.get("cghs"):
            assert ref and ref.get("rate"), f"CGHS code {t['cghs']} not found"
        tests.append({
            "slug": t["slug"],
            "name": t["name"],
            "group": t["group"],
            "service": t.get("service"),
            "aliases": list(dict.fromkeys((t.get("aliases") or []) + GROUP_ALIASES[t["group"]])),
            "cghs": ref,
            "cities": cities,
        })

    # checks
    assert len({t["slug"] for t in tests}) == len(tests), "duplicate test slug"
    for t in tests:
        for c in t["cities"]:
            for o in c["offers"]:
                assert o["price"] > 0
                assert urlparse(o["url"]).hostname in ALLOWED_HOSTS, o["url"]
            if c["wtc"]:
                assert urlparse(c["wtc"]["url"]).hostname in ALLOWED_HOSTS

    shipped = [t for t in tests if t["cities"]]
    dropped = [t["slug"] for t in tests if not t["cities"]]
    out = GENERATED / "tests.json"
    out.write_text(json.dumps(shipped, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    pairs = sum(len(t["cities"]) for t in shipped)
    print(f"{len(shipped)} tests, {pairs} test-city pages -> {out.relative_to(ROOT)}")
    for city in METROS:
        n = sum(1 for t in shipped if any(c["city"] == city for c in t["cities"]))
        print(f"  {city:10} {n} tests")
    if dropped:
        print(f"  no lab price anywhere (dropped): {dropped}")
    if missing_wtc:
        print(f"  WhatsTheCost estimate missing for {len(missing_wtc)} test-city pairs")
    if fetched_dates:
        print(f"  lab prices fetched {min(fetched_dates)} .. {max(fetched_dates)}")
    if wtc_dates:
        print(f"  WhatsTheCost fetched {max(wtc_dates)}")
    print("  remember: set labs / whatsthecost in data/source-dates.json")


if __name__ == "__main__":
    main()
