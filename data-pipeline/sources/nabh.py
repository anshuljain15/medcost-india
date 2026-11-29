"""
NABH-accredited / certified hospitals (all India) from the sibling
get_hospital_certificates project.

Input: ../get_hospital_certificates/data/hospital_finder_India.csv, one row per
hospital. It is built by that project's scrape_nabh.py (nabh.co organisation
list) -> extract_services.py (the "Certificate & Scope" PDFs) ->
normalise_services.py (free-text services -> a fixed 137-term taxonomy) ->
scrape_practo.py match (Practo rating columns). See its README.md.

What this module decides, so build_static_data.py doesn't have to:

- **City.** NABH's city field is free text: case variants ("THANE", "thane"),
  districts ("Mumbai Suburban", "Kanpur Nagar"), Delhi's sub-districts, a
  dozen misspellings and ~560 blanks. clean_city() title-cases, applies
  CITY_ALIASES, folds every Delhi row into "Delhi", and for a blank city
  reads the town between the hospital name and the state in the address
  ("Amrutha Hospital Kurnool Andhra Pradesh"). What is left blank becomes
  "<State> (other)". Hospitals are never guessed into a neighbouring city.
- **State.** Andhra Pradesh rows with a Telangana PIN (50xxxx) are moved to
  Telangana (pre-2014 data). "Unknown" and "Nepal" rows are dropped: they
  have no address to place them.
- **Practo.** Only `high` confidence matches are used (precision over
  coverage); `medium` stays in that project's practo_match_India.csv for review.
- **Services** are the taxonomy names, turned into stable slugs.
"""

import csv
import re
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NABH_CSV = ROOT.parent / "get_hospital_certificates" / "data" / "hospital_finder_India.csv"
# Written by scrape_practo.py match on every run (row_id + practo_* columns).
# When present it wins over the practo_* columns inside NABH_CSV, which can be
# stale if that wide CSV was open in Excel during the match.
PRACTO_CSV = ROOT.parent / "get_hospital_certificates" / "data" / "practo_columns_India.csv"

# service column -> taxonomy type, in the order the hospital page shows them
SERVICE_COLUMNS = [
    ("specialties", "specialty"),
    ("capabilities", "capability"),
    ("diagnostics", "diagnostic"),
    ("lab_services", "lab"),
    ("allied_services", "allied"),
]

LEVELS = {"HCO", "SHCO", "Entry-Level HCO", "Entry-Level SHCO"}

# lower-cased, whitespace-collapsed raw value -> canonical city
CITY_ALIASES = {
    "bengaluru": "Bangalore", "bangalore urban": "Bangalore", "bengaluru urban": "Bangalore",
    "bengalurur urban": "Bangalore",
    "gurugram": "Gurgaon",
    "mumbai city": "Mumbai", "mumbai suburban": "Mumbai", "mumbai subarban": "Mumbai",
    "thane west": "Thane",
    "nasik": "Nashik",
    "trivandrum": "Thiruvananthapuram",
    "trichy": "Tiruchirappalli", "thiruchirapalli": "Tiruchirappalli", "tiruchirapalli": "Tiruchirappalli",
    "kancheepuram": "Kanchipuram",
    "chittor": "Chittoor",
    "kamrup": "Kamrup Metropolitan", "kamrup(metro)": "Kamrup Metropolitan",
    "kamrup (metro)": "Kamrup Metropolitan",
    "rangareddy": "Ranga Reddy",
    "yamuna nagar": "Yamunanagar",
    "mahendergarh": "Mahendragarh",
    "kanpur nagar": "Kanpur",
    "kasargod": "Kasaragod",
    "hazaribag": "Hazaribagh",
    "palamau": "Palamu",
    "gir somanth": "Gir Somnath",
    "davangere": "Davanagere",
    "dakshin kannada": "Dakshina Kannada",
    "ghaziyabad": "Ghaziabad",
    "firozabadad": "Firozabad",
    "etawag": "Etawah",
    "shahjanpur": "Shahjahanpur",
    "bathina": "Bathinda",
    "sivagangai": "Sivaganga",
    "tiruppur": "Tirupur",
    "virudhumagar": "Virudhunagar",
    "coimbaotre": "Coimbatore",
    "north 24 pgs": "North 24 Parganas",
    "hoshangabaad": "Hoshangabad",
    "medchal-malkajgiri": "Medchal", "medchal malkajgiri": "Medchal",
    "chengalpet": "Chengalpattu",
    "vijayapur": "Vijayapura", "bijapur": "Vijayapura",
    "sri-gagan-nagar": "Sri Ganganagar",
    "ambala cantt": "Ambala", "ambala city": "Ambala",
    "mirzapur city": "Mirzapur",
    "u t": "Chandigarh",
    "allahabad": "Prayagraj",
}
# values that are not a city at all
NOT_A_CITY = {"cg", "tamilnadu", "tamil nadu", "india", "na", "n a", "null", "-", "state", "city"}

DISTRICT_SUFFIX = re.compile(r"\b(district|dist|dt)\b\.?$", re.I)


def _key(s: str) -> str:
    return " ".join(re.sub(r"[.]", " ", s.lower()).split())


def _title(s: str) -> str:
    # "EAST GODAVARI" / "east godavari" -> "East Godavari"; keeps "24"
    return " ".join(w[:1].upper() + w[1:].lower() if w.isalpha() else w for w in s.split())


def clean_city(raw: str, state: str, name: str, address: str) -> str:
    if state == "Delhi":
        return "Delhi"
    city = re.sub(r"[-–]?\s*\d{6}\s*$", "", raw or "").strip(" ,-–")
    city = DISTRICT_SUFFIX.sub("", city).strip(" ,-–")
    k = _key(city)
    if not city or k in NOT_A_CITY or k == state.lower() or re.search(r"\d", city):
        # blank: NABH rows without an address read "<name> <town> <state>"
        rest = (address or "").strip()
        if rest.startswith(name):
            rest = rest[len(name):]
        if rest.endswith(state):
            rest = rest[: -len(state)]
        rest = rest.strip(" ,")
        city = rest.split(",")[-1].strip() if rest and len(rest.split()) <= 3 and not re.search(r"\d", rest) else ""
        k = _key(city)
        if not city or k in NOT_A_CITY or k == state.lower():
            return f"{state} (other)"
    if k in CITY_ALIASES:
        return CITY_ALIASES[k]
    # a value like "Vijaywada Vijayawada" (town + district) keeps the last word
    words = city.split()
    if len(words) == 2 and words[0].lower()[:4] == words[1].lower()[:4]:
        city = words[1]
    return _title(city)


def clean_state(state: str, pincode: str) -> str:
    state = state.strip()
    if state == "Andhra Pradesh" and pincode.startswith("50"):
        return "Telangana"
    return state


def iso_date(text: str) -> str | None:
    text = (text or "").strip()
    for fmt in ("%B %d, %Y", "%b %d, %Y", "%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(text, fmt).date().isoformat()
        except ValueError:
            pass
    return None


def service_slug(name: str) -> str:
    s = name.lower().replace("&", " and ").replace("/", " ")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def to_int(v: str) -> int | None:
    v = (v or "").strip()
    return int(float(v)) if re.fullmatch(r"\d+(\.0+)?", v) else None


def to_float(v: str) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def load_nabh() -> tuple[list[dict], dict[str, dict]]:
    """Returns (rows, taxonomy). Each row is a plain dict the builder shapes;
    taxonomy maps service slug -> {name, type}."""
    if not NABH_CSV.exists():
        raise SystemExit(f"missing {NABH_CSV}: run the get_hospital_certificates pipeline first")
    rows, taxonomy = [], {}
    practo_cols: dict[str, dict] = {}
    if PRACTO_CSV.exists():
        with open(PRACTO_CSV, encoding="utf-8-sig", newline="") as f:
            practo_cols = {r["row_id"]: r for r in csv.DictReader(f)}
    with open(NABH_CSV, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            if practo_cols:
                r = {**r, **{k: v for k, v in practo_cols.get(r["row_id"], {}).items() if k.startswith("practo_")}}
                if r["row_id"] not in practo_cols:
                    r["practo_match_confidence"] = ""
            pincode = (r["pincode"] or "").strip()
            state = clean_state(r["state"], pincode)
            if state in ("Unknown", "Nepal", ""):
                continue
            name = r["name"].strip()
            services = []
            for col, typ in SERVICE_COLUMNS:
                for term in (r.get(col) or "").split(";"):
                    term = term.strip()
                    if not term:
                        continue
                    slug = service_slug(term)
                    taxonomy.setdefault(slug, {"slug": slug, "name": term, "type": typ})
                    if slug not in services:
                        services.append(slug)
            level = r["hospital_level"].strip()
            practo = None
            if r.get("practo_match_confidence") == "high" and r.get("practo_url"):
                practo = {
                    "url": r["practo_url"],
                    "rating": to_float(r.get("practo_rating")),
                    "reviewCount": to_int(r.get("practo_review_count")),
                    "recommendations": to_int(r.get("practo_recommendations")),
                    "doctors": to_int(r.get("practo_doctors")),
                    "fetchedAt": (r.get("practo_fetched_at") or "")[:10] or None,
                }
            rows.append({
                "rowId": r["row_id"],
                "name": name,
                "address": (r.get("address_full") or "").strip() or None,
                "city": clean_city(r["city"], state, name, r.get("address_full") or ""),
                "state": state,
                "pincode": pincode or None,
                "phone": (r.get("phone") or "").strip() or None,
                "website": (r.get("website") or "").strip() or None,
                "lat": r.get("lat"),
                "lon": r.get("lng"),
                "nabh": {
                    "level": level if level in LEVELS else None,
                    "certificateNo": (r.get("accreditation_no") or "").strip() or None,
                    "validFrom": iso_date(r.get("valid_from")),
                    "validThru": iso_date(r.get("valid_thru")),
                    "pdfUrl": (r.get("pdf_url") or "").strip() or None,
                    "sanctionedBeds": to_int(r.get("sanctioned_beds")),
                },
                "services": services,
                "practo": practo,
            })
    _tidy_long_cities(rows)
    return rows, taxonomy


def _tidy_long_cities(rows: list[dict]) -> None:
    """A free-text value like "Near Hanuman Mandir Varanasi" or "Panchsheel
    Nagar District (Hapur)" becomes the known city it names (one used by at
    least two other rows in the same state); otherwise it is left as is."""
    known: dict[str, dict[str, int]] = {}
    for r in rows:
        known.setdefault(r["state"], {}).setdefault(r["city"], 0)
        known[r["state"]][r["city"]] += 1
    for r in rows:
        city = r["city"]
        if len(city.split()) < 3 and "(" not in city:
            continue
        common = {c for c, n in known[r["state"]].items() if n >= 2 and c != city}
        inner = re.findall(r"\(([^)]+)\)", city)
        for cand in [_title(x.strip()) for x in inner] + [_title(w) for w in reversed(city.replace("(", " ").replace(")", " ").split())]:
            if cand in common:
                r["city"] = cand
                break
