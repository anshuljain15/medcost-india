"""
Build the JSON snapshot the Next.js app reads. Both deploy targets (the
GitHub Pages POC and the Vercel full site) consume this file today; a
Postgres data source is added later without changing this script.

Two sources, one directory:

1. The Bajaj Allianz cashless network (enriched per-city CSVs in ../../scrap,
   6 cities, 2,684 rows). Cleans coordinates, drops columns confirmed
   0%-populated. These rows keep their (city, slug) forever: procedure prices,
   reviews and live URLs point at them, and each gets its own page.
2. NABH-accredited / certified hospitals, all India (sources/nabh.py). A NABH
   row that is the same hospital as a Bajaj row is MERGED into it (NABH level,
   certificate, services, Practo rating added); every other NABH row is added
   as its own directory row with hasPage = false (shown on its city page, not
   pre-rendered: ~13k pages would not fit GitHub Pages).

The merge is deliberately strict (see merge_bajaj_nabh): exact name token
sets AND (within MERGE_DISTANCE_M or the same PIN), and anything ambiguous on
either side is not merged. An unmerged pair only costs a duplicate row in a
city list; a wrong merge would put one hospital's accreditation on another.

Writes data/generated/hospitals.json, meta.json and services.json.
"""

import json
import math
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

import pandas as pd

from build_procedures import HOSPITAL_STOPWORDS, tokenize
from sources.nabh import SERVICE_COLUMNS, load_nabh

SCRAP_DIR = Path(__file__).resolve().parent.parent.parent / "scrap"
OUT_DIR = Path(__file__).resolve().parent.parent / "data" / "generated"

CITY_FILE_RE = re.compile(r"bajaj_hospitals_(.+)_(.+)_enriched\.csv$")

LAT_LO, LAT_HI = 6.0, 38.0
LON_LO, LON_HI = 68.0, 98.0

DEAD_COLUMNS = [
    "avg_admission_time", "avg_discharge_time",
    "avg_los_medical_days", "avg_los_surgical_days",
    "c_section_rate", "total_beds",
]


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    text = re.sub(r"[^a-zA-Z0-9]+", "-", text).strip("-").lower()
    return text


def clean_coord_pair(raw_lat, raw_lon):
    def to_float(v):
        try:
            return float(str(v).strip().rstrip(","))
        except (TypeError, ValueError):
            return None

    lat, lon = to_float(raw_lat), to_float(raw_lon)
    if lat is None or lon is None:
        return None, None

    if abs(lat) == 90.0 or abs(lon) in (170.0, 174.0, 180.0):
        return None, None
    if lat < 0 or lon < 0:
        return None, None

    if lat > LAT_HI and lon < LAT_HI:
        lat, lon = lon, lat

    def rescale(v, lo, hi):
        for _ in range(8):
            if lo <= v <= hi:
                return v
            v /= 10
        return None

    lat2 = rescale(lat, LAT_LO, LAT_HI)
    lon2 = rescale(lon, LON_LO, LON_HI)
    if lat2 is None or lon2 is None:
        return None, None
    return lat2, lon2


def clean_str(v):
    if pd.isna(v):
        return None
    v = str(v).strip()
    return v if v and v.lower() != "null" else None


def load_city_csv(path: Path, state: str, city: str) -> list[dict]:
    df = pd.read_csv(path, dtype={"hospital_id": str})
    df = df.drop(columns=[c for c in DEAD_COLUMNS if c in df.columns])

    records = []
    seen_slugs: dict[str, int] = {}
    for _, row in df.iterrows():
        lat, lon = clean_coord_pair(row.get("latitude"), row.get("longitude"))
        name = str(row["hospital_name"]).strip()
        base_slug = slugify(name)
        n = seen_slugs.get(base_slug, 0)
        seen_slugs[base_slug] = n + 1
        slug = base_slug if n == 0 else f"{base_slug}-{n + 1}"

        records.append({
            "id": str(row["hospital_id"]),
            "slug": slug,
            "name": name,
            "address": clean_str(row.get("address")),
            "city": city.title(),
            "state": state.title(),
            "pincode": clean_str(row.get("pincode")),
            "phone": clean_str(row.get("phone")),
            "emails": clean_str(row.get("emails")),
            "networkType": clean_str(row.get("network_type")),
            "bedCount": clean_str(row.get("bed_count")),
            "icuBeds": clean_str(row.get("icu_beds")),
            "rohiniCode": clean_str(row.get("rohini_code")),
            "lat": lat,
            "lon": lon,
            "totalDoctors": clean_str(row.get("total_doctors")),
            "totalNurses": clean_str(row.get("total_nurses")),
            "nabhFlag": clean_str(row.get("accreditation_certification")),
        })
    return records


# Words that differ between the two lists' spellings of one hospital
# ("Noble Multispeciality Hospital" / "NOBLE MULTI SPECIALITY HOSPITAL PVT LTD").
# Used only here, together with the location check; build_procedures.py's own
# stopwords are untouched.
MERGE_STOPWORDS = HOSPITAL_STOPWORDS | {
    "multispeciality", "multispecialty", "multi", "speciality", "specialty", "specialities",
    "super", "superspeciality", "superspecialty", "care", "healthcare", "health", "unit", "of", "a",
    "llp", "co", "india", "delhi", "new", "mumbai", "chennai", "hyderabad", "pune",
}
MERGE_DISTANCE_M = 1000.0


def merge_tokens(name: str) -> frozenset[str]:
    # "(A unit of XYZ Healthcare Pvt Ltd)" names the operator, not the hospital
    return tokenize(re.sub(r"\(.*?\)", " ", name), MERGE_STOPWORDS)


def haversine_m(lat1, lon1, lat2, lon2) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def same_place(b: dict, n: dict) -> bool:
    if None not in (b["lat"], b["lon"], n["lat"], n["lon"]):
        if haversine_m(b["lat"], b["lon"], n["lat"], n["lon"]) <= MERGE_DISTANCE_M:
            return True
    return bool(b["pincode"]) and b["pincode"] == n["pincode"]


def merge_bajaj_nabh(bajaj: list[dict], nabh: list[dict]) -> dict[int, int]:
    """Bajaj index -> NABH index, only for unambiguous one-to-one pairs."""
    by_tokens: dict[tuple, list[int]] = defaultdict(list)
    for j, n in enumerate(nabh):
        tok = merge_tokens(n["name"])
        if tok:
            by_tokens[(n["state"], tok)].append(j)
    pairs: dict[int, int] = {}
    for i, b in enumerate(bajaj):
        tok = merge_tokens(b["name"])
        cands = [j for j in by_tokens.get((b["state"], tok), []) if same_place(b, nabh[j])] if tok else []
        if len(cands) == 1:
            pairs[i] = cands[0]
    claimed: dict[int, int] = defaultdict(int)
    for j in pairs.values():
        claimed[j] += 1
    return {i: j for i, j in pairs.items() if claimed[j] == 1}


def nabh_fields(n: dict | None) -> dict:
    if n is None:
        return {"nabh": None, "services": [], "practo": None, "website": None}
    return {"nabh": n["nabh"], "services": n["services"], "practo": n["practo"], "website": n["website"]}


def usable_phone(phone: str | None) -> bool:
    return bool(phone) and len(re.sub(r"\D", "", phone)) >= 8


def assign_city_slugs(records: list[dict], keep: set[tuple[str, str]]) -> None:
    """citySlug unique across India: a city name found in two states gets
    "<city>-<state>", except the six original directory cities (live URLs)."""
    states_of: dict[str, set[str]] = defaultdict(set)
    for r in records:
        states_of[slugify(r["city"])].add(r["state"])
    for r in records:
        base = slugify(r["city"])
        if (r["state"], r["city"]) in keep or len(states_of[base]) == 1:
            r["citySlug"] = base
        else:
            r["citySlug"] = slugify(f"{r['city']}-{r['state']}")
        r["stateSlug"] = slugify(r["state"])


def main():
    bajaj = []
    stats = []
    for csv_path in sorted(SCRAP_DIR.glob("bajaj_hospitals_*_enriched.csv")):
        m = CITY_FILE_RE.search(csv_path.name)
        if not m:
            continue
        state, city = m.group(1), m.group(2)
        records = load_city_csv(csv_path, state, city)
        mapped = sum(1 for r in records if r["lat"] is not None)
        stats.append((city, len(records), mapped))
        bajaj.extend(records)

    nabh, taxonomy = load_nabh()
    for n in nabh:
        n["lat"], n["lon"] = clean_coord_pair(n["lat"], n["lon"])
    pairs = merge_bajaj_nabh(bajaj, nabh)
    merged_nabh = set(pairs.values())

    all_records = []
    for i, b in enumerate(bajaj):
        n = nabh[pairs[i]] if i in pairs else None
        rec = {**b, "hasPage": True, **nabh_fields(n)}
        if n and not usable_phone(b["phone"]) and usable_phone(n["phone"]):
            rec["phone"] = n["phone"]
        all_records.append(rec)

    seen: dict[tuple[str, str], set[str]] = defaultdict(set)
    for r in all_records:
        seen[(r["state"], r["city"])].add(r["slug"])
    nabh_only = 0
    for j, n in enumerate(nabh):
        if j in merged_nabh:
            continue
        nabh_only += 1
        base = slugify(n["name"]) or "hospital"
        taken = seen[(n["state"], n["city"])]
        slug, k = base, 1
        while slug in taken:
            k += 1
            slug = f"{base}-{k}"
        taken.add(slug)
        all_records.append({
            "id": f"nabh-{n['rowId']}",
            "slug": slug,
            "name": n["name"],
            "address": n["address"],
            "city": n["city"],
            "state": n["state"],
            "pincode": n["pincode"],
            "phone": n["phone"] if usable_phone(n["phone"]) else None,
            "emails": None,
            "networkType": None,
            "bedCount": None,
            "icuBeds": None,
            "rohiniCode": None,
            "lat": n["lat"],
            "lon": n["lon"],
            "totalDoctors": None,
            "totalNurses": None,
            "nabhFlag": None,
            "hasPage": False,
            **nabh_fields(n),
        })

    assign_city_slugs(all_records, {(b["state"], b["city"]) for b in bajaj})

    ids = [r["id"] for r in all_records]
    assert len(ids) == len(set(ids)), "duplicate hospital id"
    city_slugs = [(r["citySlug"], r["slug"]) for r in all_records]
    assert len(city_slugs) == len(set(city_slugs)), "duplicate (citySlug, slug) pair"
    # one citySlug is one (state, city), and static route segments stay free
    owner: dict[str, tuple[str, str]] = {}
    for r in all_records:
        assert owner.setdefault(r["citySlug"], (r["state"], r["city"])) == (r["state"], r["city"]), r["citySlug"]
    assert "state" not in owner, "a city slug would shadow /hospitals/state"

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "hospitals.json").write_text(
        json.dumps(all_records, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    # meta: states -> cities with counts (the /hospitals hub and state pages)
    tree: dict[str, dict] = {}
    for r in all_records:
        st = tree.setdefault(r["stateSlug"], {"state": r["state"], "slug": r["stateSlug"], "count": 0, "cities": {}})
        st["count"] += 1
        c = st["cities"].setdefault(r["citySlug"], {"city": r["city"], "slug": r["citySlug"], "count": 0})
        c["count"] += 1
    states = sorted(tree.values(), key=lambda x: x["state"])
    for st in states:
        st["cities"] = sorted(st["cities"].values(), key=lambda c: c["city"])
    (OUT_DIR / "meta.json").write_text(
        json.dumps({
            "total": len(all_records),
            "withPage": sum(1 for r in all_records if r["hasPage"]),
            "generatedFromRows": {c: t for c, t, _ in stats},
            "nabh": {"rows": len(nabh), "merged": len(pairs), "added": nabh_only},
            "states": states,
        }, indent=1, ensure_ascii=False),
        encoding="utf-8",
    )

    counts: dict[str, int] = defaultdict(int)
    for r in all_records:
        for sv in r["services"]:
            counts[sv] += 1
    order = {typ: k for k, (_, typ) in enumerate(SERVICE_COLUMNS)}
    services = sorted(
        ({**t, "hospitalCount": counts[t["slug"]]} for t in taxonomy.values()),
        key=lambda t: (order[t["type"]], -t["hospitalCount"], t["name"]),
    )
    (OUT_DIR / "services.json").write_text(json.dumps(services, indent=1), encoding="utf-8")

    print(f"{len(all_records)} hospitals -> {OUT_DIR / 'hospitals.json'}")
    for city, total, mapped in stats:
        pct = mapped / total if total else 0
        print(f"  {city:12s} {total:4d} rows, {mapped:4d} mappable ({pct:.1%})")
    practo = sum(1 for r in all_records if r["practo"])
    print(f"  NABH: {len(nabh)} rows, {len(pairs)} merged into Bajaj rows, {nabh_only} added "
          f"| Practo-rated: {practo} | states: {len(states)}, cities: {len(owner)} "
          f"| services: {len(services)}")


if __name__ == "__main__":
    main()
