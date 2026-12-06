"""
Redcliffe Labs city prices for the blood/urine tests in test_catalogue.json.

/<city>/tests/<slug> is a Next.js page; __NEXT_DATA__.props.pageProps
.intialState.packageDetails holds offer_price (what you pay), package_price
(the listed MRP) and phlebo_cost (home-collection fee), for the city in
pageProps.city. A page whose city does not match, or with no offer_price, is
recorded as not offered.

Usage: python data-pipeline/sources/redcliffe.py [--time-budget 540]
Output: data-pipeline/output/labs/redcliffe_cache.jsonl (resumable)
"""

import argparse
import json
import re
import sys
from datetime import date

from labs_common import (METROS, Budget, Cache, load_catalogue, make_session,
                         polite_get, to_int)

BASE = "https://redcliffelabs.com/{city}/tests/{slug}"
NEXT_DATA = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.S)


def parse(html: str, site_city: str) -> dict | None:
    m = NEXT_DATA.search(html)
    if not m:
        return None
    try:
        props = json.loads(m.group(1))["props"]["pageProps"]
    except (ValueError, KeyError):
        return None
    pkg = (props.get("intialState") or {}).get("packageDetails") or {}
    page_city = str(props.get("city") or "").strip().lower().replace(" ", "-")
    price = to_int(pkg.get("offer_price"))
    if not price or page_city != site_city:
        return {"offered": False}
    mrp = to_int(pkg.get("package_price"))
    return {
        "offered": True,
        "price": price,
        "mrp": mrp if mrp and mrp > price else None,
        "listedName": pkg.get("name"),
        "homeCollectionFee": to_int(pkg.get("phlebo_cost")),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--time-budget", type=float, default=None)
    args = ap.parse_args()

    cache = Cache("redcliffe")
    session = make_session()
    budget = Budget(args.time_budget)
    cat = [t for t in load_catalogue() if t.get("redcliffe")]
    todo = [(t, city, site["redcliffe"]) for t in cat for city, site in METROS.items()
            if f"{t['redcliffe']}|{city}" not in cache]
    print(f"{len(todo)} pages to fetch")
    errors = 0
    for i, (t, city, site_city) in enumerate(todo, 1):
        if budget.spent():
            print("time budget spent; re-run to continue")
            break
        url = BASE.format(city=site_city, slug=t["redcliffe"])
        try:
            resp = polite_get(session, url)
        except Exception as e:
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
            rec = parse(resp.text, site_city)
            if rec is None:
                errors += 1
                print(f"  unparsed {url}")
                continue
        cache.put(f"{t['redcliffe']}|{city}", {
            "test": t["slug"], "city": city, "url": url,
            "fetched": date.today().isoformat(), **rec,
        })
        if i % 25 == 0:
            print(f"  [{i}/{len(todo)}]")
    left = sum(1 for t in cat for c in METROS if f"{t['redcliffe']}|{c}" not in cache)
    print(f"done; {left} left, {errors} errors")
    if left == 0:
        print("ALL DONE")


if __name__ == "__main__":
    sys.exit(main())
