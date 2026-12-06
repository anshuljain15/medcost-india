"""
Tata 1mg Labs city prices for the tests in test_catalogue.json.

Each /labs/test/<slug>/<city>/price page is server-rendered with
window.__INITIAL_STATE__; its "price_box" widget carries the city price
(discountedPrice, else mrp), the MRP and labsCount. Scans are booked at a
partner centre, and the box then reads "Starts at ... onwards": that is the
lowest partner price in the city, so it is stored with startsAt=True.
A page without a price_box means 1mg does not offer the test in that city.

Usage: python data-pipeline/sources/onemg.py [--time-budget 540]
Output: data-pipeline/output/labs/onemg_cache.jsonl (resumable)
"""

import argparse
import sys
from datetime import date

from labs_common import (METROS, Budget, Cache, load_catalogue, make_session,
                         polite_get, raw_decode_after, to_int)

BASE = "https://www.1mg.com/labs/test/{slug}/{city}/price"


def find_price_box(obj):
    if isinstance(obj, dict):
        if obj.get("type") == "price_box" and isinstance(obj.get("data"), dict):
            return obj["data"]
        for v in obj.values():
            hit = find_price_box(v)
            if hit:
                return hit
    elif isinstance(obj, list):
        for v in obj:
            hit = find_price_box(v)
            if hit:
                return hit
    return None


def parse(html: str) -> dict | None:
    state = raw_decode_after(html, "window.__INITIAL_STATE__")
    if not state:
        return None
    box = find_price_box(state)
    if not box:
        return {"offered": False}
    price = box.get("price") or {}
    mrp = to_int(price.get("mrp"))
    sale = to_int(price.get("discountedPrice")) or mrp
    if not sale:
        return {"offered": False}
    suffix = str(price.get("priceSuffix") or "")
    title = str(box.get("title") or "")
    return {
        "offered": True,
        "price": sale,
        "mrp": mrp if mrp and mrp > sale else None,
        "labsCount": box.get("labsCount"),
        "startsAt": "onwards" in suffix.lower() or "starts" in title.lower(),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--time-budget", type=float, default=None)
    args = ap.parse_args()

    cache = Cache("onemg")
    session = make_session()
    budget = Budget(args.time_budget)
    todo = [
        (t, city, site["onemg"])
        for t in load_catalogue() if t.get("onemg")
        for city, site in METROS.items()
        if f"{t['onemg']}|{city}" not in cache
    ]
    print(f"{len(todo)} pages to fetch")
    errors = 0
    for i, (t, city, site_city) in enumerate(todo, 1):
        if budget.spent():
            print("time budget spent; re-run to continue")
            break
        url = BASE.format(slug=t["onemg"], city=site_city)
        try:
            resp = polite_get(session, url)
        except Exception as e:  # network: retry next run
            errors += 1
            print(f"  ERROR {url}: {e}")
            continue
        if resp.status_code == 404:
            rec = {"offered": False}
        elif resp.status_code != 200:
            errors += 1
            print(f"  HTTP {resp.status_code} {url}")
            continue
        else:
            rec = parse(resp.text)
            if rec is None:
                errors += 1
                print(f"  unparsed {url}")
                continue
        cache.put(f"{t['onemg']}|{city}", {
            "test": t["slug"], "city": city, "url": url,
            "fetched": date.today().isoformat(), **rec,
        })
        if i % 25 == 0:
            print(f"  [{i}/{len(todo)}]")
    left = sum(1 for t in load_catalogue() if t.get("onemg") for c in METROS
               if f"{t['onemg']}|{c}" not in cache)
    print(f"done; {left} left, {errors} errors")
    if left == 0:
        print("ALL DONE")


if __name__ == "__main__":
    sys.exit(main())
