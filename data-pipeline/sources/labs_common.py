"""
Shared plumbing for the diagnostic-price crawlers (onemg, redcliffe,
thyrocare, whatsthecost): one polite pooled session, a per-source JSONL
cache so every crawl is resumable, and the metro list with each site's own
city slug.

Every crawler only fetches paths its site's robots.txt allows (checked
2026-12-06): Tata 1mg /labs/test/<slug>/<city>/price, Redcliffe
/<city>/tests/<slug>, Thyrocare /diagnostics/all-tests?page=N, WhatsTheCost
/<item>-cost-in-<city>/. Fairmeds' /api/ and Healthians (Disallow: /) are
deliberately not used.
"""

import json
import time
from pathlib import Path

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

OUT_DIR = Path(__file__).resolve().parent.parent / "output" / "labs"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; price-research-bot/1.0)"}
DELAY = 1.0  # seconds between requests, per site

# medcost citySlug -> each site's slug for it. Every medcost slug here is an
# existing /hospitals/<city> page.
METROS = {
    "bangalore": {"onemg": "bangalore", "redcliffe": "bangalore", "wtc": "bangalore"},
    "delhi": {"onemg": "new-delhi", "redcliffe": "delhi", "wtc": "delhi"},
    "mumbai": {"onemg": "mumbai", "redcliffe": "mumbai", "wtc": "mumbai"},
    "hyderabad": {"onemg": "hyderabad", "redcliffe": "hyderabad", "wtc": "hyderabad"},
    "chennai": {"onemg": "chennai", "redcliffe": "chennai", "wtc": "chennai"},
    "pune": {"onemg": "pune", "redcliffe": "pune", "wtc": "pune"},
    "kolkata": {"onemg": "kolkata", "redcliffe": "kolkata", "wtc": "kolkata"},
    "ahmedabad": {"onemg": "ahmedabad", "redcliffe": "ahmedabad", "wtc": "ahmedabad"},
    "jaipur": {"onemg": "jaipur", "redcliffe": "jaipur", "wtc": "jaipur"},
    "lucknow": {"onemg": "lucknow", "redcliffe": "lucknow", "wtc": "lucknow"},
}

CATALOGUE = Path(__file__).resolve().parent.parent / "test_catalogue.json"


def load_catalogue() -> list[dict]:
    return json.loads(CATALOGUE.read_text(encoding="utf-8"))


def make_session() -> requests.Session:
    session = requests.Session()
    retry = Retry(
        total=4,
        backoff_factor=2,
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=("GET",),
        respect_retry_after_header=True,
        raise_on_status=False,
    )
    adapter = HTTPAdapter(max_retries=retry, pool_connections=2, pool_maxsize=2)
    session.mount("https://", adapter)
    session.headers.update(HEADERS)
    return session


class Cache:
    """key -> record, appended as JSONL. Only real answers are cached (a page
    that parsed, or a definite "not offered"); network errors are retried on
    the next run."""

    def __init__(self, name: str):
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        self.path = OUT_DIR / f"{name}_cache.jsonl"
        self.data: dict[str, dict] = {}
        if self.path.exists():
            for line in self.path.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    rec = json.loads(line)
                    self.data[rec["key"]] = rec

    def __contains__(self, key: str) -> bool:
        return key in self.data

    def get(self, key: str):
        return self.data.get(key)

    def put(self, key: str, rec: dict) -> None:
        rec = {"key": key, **rec}
        self.data[key] = rec
        with open(self.path, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")


class Budget:
    """Stop cleanly before a time budget runs out (long jobs get reaped here)."""

    def __init__(self, seconds: float | None):
        self.end = time.time() + seconds if seconds else None

    def spent(self) -> bool:
        return self.end is not None and time.time() > self.end


def polite_get(session: requests.Session, url: str) -> requests.Response:
    resp = session.get(url, timeout=60, allow_redirects=True)
    resp.encoding = "utf-8"  # all four sites serve UTF-8; requests guesses latin-1 for some
    time.sleep(DELAY)
    return resp


def raw_decode_after(html: str, marker: str):
    """The JSON object literal that follows `marker` (e.g. window.__INITIAL_STATE__)."""
    i = html.find(marker)
    if i < 0:
        return None
    j = html.find("{", i)
    if j < 0:
        return None
    try:
        obj, _ = json.JSONDecoder().raw_decode(html[j:])
        return obj
    except json.JSONDecodeError:
        return None


def to_int(v) -> int | None:
    if v is None:
        return None
    digits = "".join(ch for ch in str(v).split(".")[0] if "0" <= ch <= "9")
    return int(digits) if digits else None
