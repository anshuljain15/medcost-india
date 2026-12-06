"""
WhatsTheCost.in city estimates for diagnostics.

WhatsTheCost is a WordPress site; each <item>-cost-in-<city>/ page has a
"by type" table of private-price ranges (e.g. "CT Brain (Plain) | Rs 1,500 to
Rs 5,000"). The site itself calls these modelled estimates, not quotes, so
medcost shows them only as "WhatsTheCost estimate" with a link back, and
never mixes them into the lab-price range. Only the numbers and variant labels
are stored -- none of the page's prose.

Two table layouts exist: older pages use "Procedure Type | Cost Range",
revised ones "Type | Private price in <city> | Basis". Rows whose Basis is
something other than "Estimate" are skipped (those are other sources'
tariffs, which we fetch from the source itself).

Usage: python data-pipeline/sources/whatsthecost.py [--time-budget 540]
Output: data-pipeline/output/labs/whatsthecost_cache.jsonl (one record per page)
"""

import argparse
import json
import re
import sys
from datetime import date
from html import unescape

from labs_common import METROS, Budget, Cache, make_session, polite_get

SITEMAPS = ["https://whatsthecost.in/post-sitemap.xml", "https://whatsthecost.in/page-sitemap.xml"]
ITEMS = ["ct-scan", "mri-scan", "ultrasound", "blood-test", "lipid-profile",
         "ecg-test", "holter-monitor"]
RANGE = re.compile(r"Rs\.?\s*([\d,]+)\s*(?:to|-|–)\s*Rs\.?\s*([\d,]+)", re.I)


def cell_text(html: str) -> str:
    return " ".join(unescape(re.sub(r"<[^>]+>", " ", html)).split())


def parse(html: str) -> dict:
    modified = None
    m = re.search(r'"dateModified":"(\d{4}-\d{2}-\d{2})', html)
    if m:
        modified = m.group(1)
    variants = []
    for table in re.findall(r"<table.*?</table>", html, re.S):
        rows = [[cell_text(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)]
                for tr in re.findall(r"<tr.*?</tr>", table, re.S)]
        rows = [r for r in rows if r]
        if not rows:
            continue
        head = [h.lower() for h in rows[0]]
        if head[0] not in ("type", "procedure type", "test type", "scan type") or len(head) < 2:
            continue
        if not ("price" in head[1] or "cost" in head[1]):
            continue
        basis_col = next((i for i, h in enumerate(head) if h == "basis"), None)
        for r in rows[1:]:
            if len(r) < 2:
                continue
            if basis_col is not None and basis_col < len(r) and r[basis_col].lower() != "estimate":
                continue
            rm = RANGE.search(r[1])
            if not rm:
                continue
            low, high = int(rm.group(1).replace(",", "")), int(rm.group(2).replace(",", ""))
            if 0 < low <= high:
                variants.append({"label": r[0], "low": low, "high": high})
        if variants:
            break
    return {"dateModified": modified, "variants": variants}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--time-budget", type=float, default=None)
    args = ap.parse_args()
    cache = Cache("whatsthecost")
    session = make_session()
    budget = Budget(args.time_budget)

    urls = set()
    for sm in SITEMAPS:
        resp = polite_get(session, sm)
        urls.update(re.findall(r"<loc>(.*?)</loc>", resp.text))
    wanted = []
    for item in ITEMS:
        for city, site in METROS.items():
            url = f"https://whatsthecost.in/{item}-cost-in-{site['wtc']}/"
            if url in urls:
                wanted.append((item, city, url))
    todo = [w for w in wanted if f"{w[0]}|{w[1]}" not in cache]
    print(f"{len(wanted)} pages in sitemap, {len(todo)} to fetch")
    for item, city, url in todo:
        if budget.spent():
            print("time budget spent; re-run to continue")
            break
        resp = polite_get(session, url)
        if resp.status_code != 200:
            print(f"  HTTP {resp.status_code} {url}")
            continue
        rec = parse(resp.text)
        cache.put(f"{item}|{city}", {"item": item, "city": city, "url": url,
                                     "fetched": date.today().isoformat(), **rec})
        print(f"  {item} {city}: {len(rec['variants'])} variants")
    print("ALL DONE" if all(f"{w[0]}|{w[1]}" in cache for w in wanted) else "incomplete")


if __name__ == "__main__":
    sys.exit(main())
