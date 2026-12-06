# CLAUDE.md

Guidance for Claude Code working in this repo.

## What this is

**MedCost India** — a directory of Indian hospitals with a source-cited
procedure-pricing layer on top. ~12.9k hospitals in ~700 cities/districts:
every NABH-accredited or -certified hospital (with its certificate's level,
validity and services, plus a Practo rating where one matches) joined with the
2,684-hospital Bajaj Allianz network list for 6 cities. Treatment pricing is a
Bangalore-only pilot (61 procedures from HexaHealth). `/tests` prices 70 common
lab tests and scans (blood tests, MRI, CT, ultrasound, X-ray, heart tests) in
10 metros from the labs' own listings (Tata 1mg Labs, Redcliffe Labs), with the
CGHS rate and WhatsTheCost's labelled estimate alongside. A national medicine-price layer
(`/medicines`, ~1,400 tablet/capsule compositions) compares brands with the
Jan Aushadhi generic and the NPPA ceiling, and `/kendras` finds Jan Aushadhi
stores by PIN.

The product promise, which constrains most technical decisions: **every price is a
range with a visible source and date, never a single made-up number.** A wrong
price attributed to a named hospital is a factual error about a real business, not
a cosmetic bug. Precision beats coverage everywhere in this codebase.

Note: unlike US price-transparency products, there is **no payer/plan dimension**.
Pricing here is `procedure -> rate`, not `procedure x payer -> negotiated rate`.
Don't introduce a payer axis.

## Architecture

Three layers, deliberately decoupled so the data source can be swapped without
touching page code:

```
  Python scrapers            Python builders           committed snapshot        Next.js app
  ----------------           ---------------           -----------------        -----------
  sources/cghs.py      ->    build_procedures.py  ->   data/generated/     ->   lib/data.ts
  sources/hexahealth.py                                  procedures.json          lib/cghs.ts
  ../scrap/*.csv       ->    build_static_data.py ->     cghs_rates.json          lib/reviews.ts
  sources/google_      ->    build_reviews.py     ->     hospitals.json      ->  app/** (RSC +
    reviews.py               build_review_            + reviews.json              client pages)
                             summaries.py               meta.json
  sources/janaushadhi.py ->  build_medicines.py   ->   medicines.json      ->  lib/medicines.ts (server)
  sources/nppa.py              (+ medicine_parse.py)    kendras.json
  sources/open_medicines.py                           public/data/**      ->  lib/medicineShards.ts
  sources/cdci.py                                       (fetched shards)        (browser fetch)
  sources/onemg.py       ->  build_tests.py       ->   tests.json          ->  lib/tests.ts
  sources/redcliffe.py       (+ test_catalogue.json)
  sources/whatsthecost.py
```

- **The Python pipeline never runs in CI.** Its outputs are committed. CI has no
  access to the sibling `scrap/` repo or to `data-pipeline/output/` (gitignored).
- **`lib/data.ts`, `lib/cghs.ts`, `lib/reviews.ts`, `lib/medicines.ts`,
  `lib/tests.ts` and `lib/medicineShards.ts` are the only data-access seam.** Everything above them
  reads typed functions, not JSON. When a Postgres source lands (planned), it
  replaces those modules and nothing else. Do not import `data/generated/*.json`
  from a component or a page.
- **`lib/types.ts` is the contract** between the Python builders and the app.
  Changing a field name means changing both sides plus the committed JSON.

### Two deploy targets, one codebase

`NEXT_PUBLIC_DEPLOY_TARGET=static` is the only switch (`next.config.ts`):

| | GitHub Pages (POC) | Vercel (full site) |
|---|---|---|
| env | `NEXT_PUBLIC_DEPLOY_TARGET=static` | unset |
| config | `output: 'export'`, `basePath: '/medcost-india'`, unoptimized images | defaults |
| capabilities | fully pre-rendered, no server | SSR/ISR/API routes available |
| trigger | `.github/workflows/deploy-gh-pages.yml` on push to `main` | Vercel on push to `main` |

**Neither target may branch app or page code.** Only `lib/data.ts` (and, later, the
upload/review components) is allowed to differ by target. Anything you add must
survive static export — so no API routes, no server-only runtime, no
`dynamicParams: true` on the paths the POC ships.

Every dynamic route sets `dynamicParams = false` and a `generateStaticParams`.
Keep it that way.

## Data model

`lib/types.ts`:

- `Hospital` — directory row. Almost every field is nullable (`address`, `pincode`,
  `lat`/`lon`, `bedCount`, …); the source CSVs are sparse. Render defensively.
  Numeric-looking fields (`bedCount`, `totalDoctors`, `nabhFlag`) are typed
  `string | null` on purpose — the source is free text.
- `Procedure` — a HexaHealth market range (`cityLow`/`cityHigh`), per-hospital
  prices, and a best-effort `cghsReference`. `hospitalSlug` is `null` when the
  quoted hospital could not be matched to our directory with certainty.
- `CghsRate` — one row per (code, NABH) with all three ward prices. Amounts are
  `string | null` as scraped.
- `Hospital.nabh` / `services` / `practo` / `website` come from the NABH
  register (`sources/nabh.py`); `hasPage` is true only for the Bajaj rows
  (merged with NABH or not). `citySlug` is the URL segment, unique across
  India (`<city>-<state>` when two states share a name); `stateSlug` too.
- `ServiceTerm` (`data/generated/services.json`) — the 137-term taxonomy the
  certificate services were normalised into; hospitals carry slugs.
- `HospitalReviews` — scraped Google rating, review count, top reviews, photos
  and an AI `summary`, keyed by hospital slug. Bangalore only, and present only
  for hospitals that cleared the strict match — an absent slug means "not
  confident", and the UI shows no review section at all.

Identity: a hospital is `(citySlug, slug)`; slugs are de-duplicated with a
`-2` suffix at build time, and `build_static_data.py` asserts uniqueness of
`id` (NABH-only ids are `nabh-<row>`), `(citySlug, slug)`, and that no city
slug is `state` (the `/hospitals/state/[state]` route). The six Bajaj city
slugs and every Bajaj hospital slug are frozen: live URLs, procedure prices
and reviews point at them. A procedure is a bare `slug`.

## The matching rules (read before touching `build_procedures.py`)

These heuristics were tuned against real failures. The comments in the file
record the specific bugs; don't "improve" them into a similarity score.

- **Hospital names — exact token-set equality**, after stripping structural
  stopwords. Never subset, never fuzzy. Chains (Manipal, Apollo, Aster, Sakra,
  Sparsh) have many Bangalore branches; a subset match links a real price to the
  wrong physical branch. Token sets that collide between two hospitals are
  dropped from the index entirely rather than guessed.
- **Procedure names — token subset, stemmed**, against Tier I / NABH / general-ward
  CGHS rows only. Character-similarity ratios previously matched "Angioplasty" to
  "Vaginoplasty" at 0.87.
- **Single-token queries that match several clinically distinct CGHS rows return
  `None`.** Picking the shortest name was wrong twice.
- `CGHS_QUERY_BLOCKLIST` holds hand-verified false positives. Add to it rather
  than loosening the matcher.

Unmatched is a supported, visible state. Prefer `null` over a plausible guess.

## NABH register and Practo (all India)

`../get_hospital_certificates/data/hospital_finder_India.csv` (a sibling repo,
like `../scrap/`; its README documents the nabh.co crawl, the certificate PDF
parsing and the service taxonomy) -> `sources/nabh.py` -> `build_static_data.py`.

- **Merge with the Bajaj rows is strict**: name token sets exactly equal
  (`tokenize` from `build_procedures.py` with a merge-only stopword superset:
  "multi speciality", city words, operator "(A unit of …)" removed) AND within
  1 km or the same PIN; a row with two candidates on either side is not merged.
  Unmerged means a possible duplicate row, never one hospital's certificate on
  another. Baseline: 575 merged, 10,245 NABH-only added.
- **NABH-only hospitals have no page of their own** (`hasPage` false). ~13k
  pre-rendered hospital pages would be ~1.3 GB and ~135k files: over GitHub
  Pages' 1 GB and Cloudflare's file limits. They are rows on their city page
  that open a `Sheet` (`/hospitals/<city>?h=<slug>`, read after mount); the
  map popup and universal search (`page` bit in the hospital index) link the
  same way. `getAllSlugs()` returns `hasPage` rows only. The static export is
  ~460 MB; check it after any change that adds pages or page weight.
- **City names follow NABH**, which sometimes gives a district. `clean_city()`
  folds case variants, misspellings (`CITY_ALIASES`), Delhi's sub-districts
  and blanks ("<State> (other)"). City and state names are data text.
- **Practo**: read from that repo's `data/practo_columns_India.csv` (written
  on every match run; it wins over the wide CSV, which Excel may hold
  locked). Only `high` matches from that repo's `scrape_practo.py match`
  (name + distance/PIN) reach the app; rating, review count and doctor count
  are shown with a link to Practo and the fetch date, never review text
  (Practo's terms). The rating sort ranks only hospitals with >= 20 reviews
  (`MIN_REVIEWS_FOR_RANK`): a listing is facts plus a user-chosen sort, not
  our verdict ("being listed is not a recommendation").
- `build_procedures.py`, `build_reviews.py` and `sources/google_reviews.py`
  skip `hasPage` false rows: a price or review needs a page to live on.

## Google reviews (Bangalore)

`data-pipeline/sources/google_reviews.py` -> `build_reviews.py` ->
`data/generated/reviews.json` -> `lib/reviews.ts`.

**Why a scraping vendor and not the Places API.** Google's Places policy forbids
pre-fetching, caching or storing Places content; place IDs may be stored
indefinitely, but ratings, review text, photos and phone numbers must be fetched
live with attribution. A committed JSON snapshot pre-rendered to static HTML is
the opposite of that, so the official API cannot feed `data/generated/`. Using a
vendor instead was a deliberate, documented decision — it breaches Google's ToS
and republishing review text carries copyright exposure. Read the module
docstring before changing anything here.

Because of that, four things are load-bearing and must not be quietly dropped:
author attribution on every review, a link back to the review on Google Maps,
photos **hotlinked and never re-hosted**, and a visible fetch date.

**Matching is name AND location, both required** (`build_reviews.py`):

- Name token sets **exactly equal** — `tokenize()` and `HOSPITAL_STOPWORDS` are
  imported from `build_procedures.py`, not re-implemented. Don't fork them. But
  that module's "at least 2 tokens" guard is deliberately **not** carried over:
  78 of 362 Bangalore hospitals (21.5%) are one brand word plus "hospital"
  (`ZYMUS HOSPITAL` -> `{zymus}`), and the guard drops every one of them
  silently. The mandatory coordinate check is what makes that safe.
- Coordinates within `MAX_DISTANCE_M` (150 m); pincode-in-address is the fallback
  for the 2 Bangalore rows with no coordinates.
- Location is what makes the name rule safe. `build_procedures.py` has to discard
  hospitals whose name tokens collide, because HexaHealth gives it only a name;
  here distance separates two branches of a chain, so those 19 Bangalore
  hospitals stay in.
- Two hospitals resolving to the **same** `placeId` is real ambiguity — both are
  dropped, the same call `build_hospital_index` makes.

Summaries come from `build_review_summaries.py` (Claude via the Message Batches
API). They must always render with the AI-generated label and disclaimer.

## Medicine prices and Jan Aushadhi stores (national)

Modelled on fairmeds.in, but **not built from it**: its terms forbid scraping,
so we use the primary sources it cites. All four inputs are manual downloads
into `medcost_fairprice/` (gitignored; each loader's docstring says where from).

| Loader | Source | Gives | Licence / caveat |
|---|---|---|---|
| `sources/janaushadhi.py` | PMBJP product CSV + state-wise Kendra PDFs | generic MRPs, ~19.7k stores | Gov't. Operator's personal name is dropped on purpose |
| `sources/nppa.py` | NPPA "All Drugs Ceiling Prices.xlsx" | per-unit legal ceiling | Excludes GST, so the UI says so |
| `sources/open_medicines.py` | Kaggle A-Z Medicine Dataset of India | brand MRPs | **CC BY-SA 4.0, Nov 2022 snapshot**. Our medicine data inherits CC BY-SA |
| `sources/cdci.py` | NRCeS CDCI flat files | salt vocabulary only | CC BY 4.0; not republished |

**Matching is exact composition equality**: `(form, release, ((salt, strength), …))`.
Every decision is in the `medicine_parse.py` docstring and pinned by its
self-checks (`python data-pipeline/medicine_parse.py`). The ones that bite:

- **The Kaggle dataset keeps at most two salts.** A 3-salt brand is cut to
  two (Zerodol-SP reads exactly like Zerodol-P). A trailing space on
  `short_composition2` is the tell; those rows are `truncated` and never grouped.
  Don't "fix" the whitespace handling.
- Release is part of the key (SR ≠ IR). Gastro-resistant/enteric is collapsed to
  standard, because the brand source never says it for PPIs. "OD" is ambiguous and unparsed.
  For brands, release must agree between the pack label and the whole name.
- Salt forms collapse to the active moiety except in `NEVER_STRIP`
  (metoprolol succinate/tartrate, …). Spelling variants go in `SALT_ALIASES`;
  real substances missing from CDCI go in `EXTRA_VOCAB`. **Every salt must pass
  the vocabulary gate.** Add aliases rather than loosening it.
- Tablets and capsules only. v1 groups are those with a Jan Aushadhi product or
  an NPPA ceiling; brands outside them are not searchable (coverage, not error).

Baseline counts (Oct 2026 inputs): Jan Aushadhi 1265/1418 tablet/capsule
products parsed, 357 NPPA ceilings, 1,403 groups, 107k brand listings. A jump
in these after a parser change means the parser got looser.

**Two read paths, by design.** Group pages are pre-rendered from
`medicines.json` via `lib/medicines.ts` (server only). The search box and the
Kendra finder **fetch** shards from `public/data/medicines/search/q-<abc>.json`
(3-letter prefix; a per-shard slug table) and `public/data/kendras/<pin3>.json`
through `lib/medicineShards.ts`, which adds the static `basePath`. Never import
the medicine or Kendra JSON into a client component. That would put about
10 MB in the bundle.

Prescription photos are read **in the browser** by `tesseract.js`
(`components/PrescriptionScan.tsx`, lazy `import()`). The image is never
uploaded, so no API route is needed on either target. OCR words are only
offered as chips that hit the index, never auto-searched.

## Quote and bill checkers

`/check-quote` places a typed procedure quote against the HexaHealth range,
hospital-wise prices and the CGHS ward rate. `/check-bill` reads a bill photo
in the browser (`lib/ocr.ts`, shared with `PrescriptionScan`), pre-fills
editable rows, and compares each **person-picked** medicine with its NPPA
ceiling and Jan Aushadhi price. Logic lives in `lib/billCheck.ts`; the
bill page gets only `getMedicineRefs()` (a ~1,400-row slice) as props.

- Results are worded "above / within the reference", never "overcharged".
  Flags use the `warn-*` role tokens (amber); "within/below" is neutral, never
  teal or green.
- NPPA ceilings exclude GST, so a line is flagged only above ceiling × 1.12
  (`MAX_GST`). Far above the ceiling (`STRIPS_SUSPECT`) means "check you
  entered tablets, not strips", not a flag.
- Medicine matches are offered as chips, never auto-picked. Nothing typed or
  photographed leaves the browser; no API route is involved.

## Patient-reported bills (Supabase)

`/share-bill` is five one-question screens plus "Check your answers"
(procedure, city, optional hospital, stay, quoted vs final amount, payment,
optional charge breakdown and "surprising charges"); the browser back button
steps back through them. Hospitals and procedures come from the static search
indexes on demand, never as page props. It writes to Supabase through `lib/billReports.ts`, the one
data-access module that talks to a live backend. The schema, RLS and both
RPCs are in `supabase/migrations/0001_bill_reports.sql`.

- **The browser can only call `submit_bill()` and `bill_stats()`.** The table
  has RLS on, no policies and no grants to `anon`, so the public key can't
  read or change rows. Every submission is `pending` until approved by hand in
  the Supabase Table Editor.
- **Hospitals are collected, never shown.** `bill_stats()` returns only
  city + procedure aggregates of approved rows with >= 5 bills from >= 3
  browser ids (`UNLOCK_BILLS` / `UNLOCK_BROWSERS` mirror it). Don't add a
  hospital dimension to it: an unverified price must not become a public
  claim about a named hospital.
- **Patient-reported numbers are a separate layer.** Never mix them into the
  sourced ranges (HexaHealth, CGHS, NPPA) or present them as a source.
- `browser_id` is a random id in localStorage, used for rate limits (3 per
  browser per 7 days, 30 site-wide per 10 minutes) and the distinct-submitter
  count. It is not a person, and it is easy to reset; moderation is the gate.
- Build-time env `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  (repo Variables in GitHub Actions). Unset, the form renders with
  submissions disabled. The SQL was tested against PGlite; there's no Supabase
  project in CI.

## Frontend conventions

- **Next.js 16 App Router, React 19, Tailwind v4, TypeScript strict.** Path alias
  `@/*` -> repo root.
- **Design system ("Calm Ledger" + the Dec 2026 teal redesign)**:
  `docs/design-system.md` is the spec — IA, tokens, type scale, component
  recipes, page layouts, do-not-break list. Read its "Teal redesign" section
  first (teal accent, `.on-inverse` deep-teal bands, amber `highlight`, Plus
  Jakarta Sans headings over Inter with one Instrument Serif accent word,
  pill buttons, static SVG illustrations from `design-handoff/` via
  `Illustration`, `mc-*` motion only under `prefers-reduced-motion:
  no-preference`, home data from `lib/home.ts`), then "Visual refresh", §3.3
  and §5 before adding UI. `npm run lint` also runs
  `scripts/check-design.cjs` (no hex in TSX, no banned classes).
- **Theming**: CSS custom properties in `app/globals.css`, surfaced through
  `@theme inline`, which starts with `--color-*: initial` — Tailwind's stock
  palette and the old `brand-*` / `ink-*` / `bg-background` / `bg-contrast`
  utilities **no longer compile**. Use the role tokens: `bg-canvas`, `bg-surface`,
  `bg-fill`, `text-label` / `-2` / `-3`, `border-hairline`, `border-control`,
  `bg-accent text-accent-fg` (pressable things and selected state only),
  `warn-*` (only "above"), `danger-*` (only form errors), `success-*` (only
  confirmations). No raw hex, `dark:`, `text-white`, gradients, blur,
  `uppercase`/`tracking-*`/`text-xs`/`text-sm`/`font-bold` in components; use the
  type tokens (`text-title1`, `text-body`, `text-footnote`, …). Unicode glyphs
  (→ ✓ ×) are never UI — use `<Icon>`.
- **Primitives**: `components/ui/*` (Button, TaskTile, InsetGroup/ListRow,
  PriceFigure/MoneyRange/SourceNote, VerdictCard, form fields, Sheet, …). Build
  pages from them rather than hand-rolled markup. Chrome (header, bottom tab
  bar, footer, search sheet) is `components/chrome/*`; navigation sections and
  the three focus routes (`/check-quote`, `/check-bill`, `/share-bill`) are
  defined once in `lib/nav.ts`.
- **No-flash theme**: `NO_FLASH_THEME_SCRIPT` in `lib/theme/ThemeProvider.tsx` is
  inlined by `app/layout.tsx` and sets `data-theme` before hydration. If you change
  the storage key or the resolution order, change both places.
- **i18n**: `useTranslation()` from `lib/i18n/LanguageProvider`; keys are dotted
  paths into `lib/i18n/translations.ts` with `{var}` interpolation. All user-facing
  chrome goes through `t()` and needs both `en` and `hi` — a type-level parity
  check at the end of `translations.ts` fails the build if a key exists in only
  one locale, and `node scripts/check-i18n.cjs` checks every `t()` call's key and
  placeholders. `NO_FLASH_LOCALE_SCRIPT` sets `lang="hi"` before hydration;
  Noto Sans Devanagari loads only under `html:lang(hi)`. **Data text is never
  translated** — hospital names, addresses, procedure names, CGHS line items stay
  in the source language, for the same reason the matchers are conservative.
- **Money** always renders through `formatINR()` / `formatINRUnit()`, normally via
  the `Money` / `MoneyRange` / `PriceFigure` primitives. CGHS amounts are strings:
  parse them with `parseCghsAmount()`, never `Number()`. Every price block is
  followed by a `SourceNote`; dates come only from `data/source-dates.json` /
  the medicines meta — null renders "date not recorded", never a guess.
- Server components hold the routing and data lookup; the interactive view is a
  sibling `components/*View.tsx` or `*Client.tsx` marked `"use client"`. Follow
  that split for new routes.

### The map

`components/HospitalMap.tsx` (MapLibre GL, OpenFreeMap tiles) is loaded only
through `HospitalMapLoader.tsx` with `next/dynamic` + `ssr: false` — it touches
`window` and WebGL. Two hard-won details, both already fixed:

- A **`ResizeObserver` calls `map.resize()`**. Without it the map can construct
  against a 0x0 flex parent and paint into an invisible canvas — the "blank white
  box" bug. Don't remove it.
- Map construction and `map.on("error")` both fall back to a visible message; the
  hospital list must keep working when the map doesn't (no WebGL, tiles blocked).

Its container needs an explicit height (`h-[70dvh] min-h-[360px]` in `CityView`).
Pin and cluster colours come from the `--map-*` CSS variables; popups are built
with `document.createElement`, never `innerHTML`.

## Commands

```bash
npm run dev                                       # full mode (default)
npm run build                                     # Vercel-shaped build
NEXT_PUBLIC_DEPLOY_TARGET=static npm run build    # static-export smoke test
npm run lint

python data-pipeline/sources/cghs.py              # -> data-pipeline/output/ (gitignored)
python data-pipeline/sources/hexahealth.py [city] # resumable via JSONL cache
python data-pipeline/build_static_data.py         # needs sibling ../scrap/*.csv
python data-pipeline/build_procedures.py          # needs data-pipeline/output/

python data-pipeline/sources/google_reviews.py --limit 10  # smoke test FIRST (costs money)
python data-pipeline/sources/google_reviews.py             # needs OUTSCRAPER_API_KEY
python data-pipeline/build_reviews.py                      # strict name+location match
python data-pipeline/build_review_summaries.py             # needs ANTHROPIC_API_KEY

python data-pipeline/sources/janaushadhi.py   # + nppa.py, open_medicines.py, cdci.py
python data-pipeline/medicine_parse.py        # parser self-checks — run after any parser edit
python data-pipeline/build_medicines.py       # -> medicines.json, kendras.json, public/data/**

# Lab tests and scans. Each crawler is resumable; run in foreground chunks.
python data-pipeline/sources/onemg.py --time-budget 530      # ~700 pages, repeat until ALL DONE
python data-pipeline/sources/redcliffe.py --time-budget 530  # ~300 pages
python data-pipeline/sources/whatsthecost.py                 # ~60 pages
python data-pipeline/build_tests.py           # -> tests.json; then set labs/whatsthecost in source-dates.json
```

### Lab test and scan prices (`/tests`)

- `data-pipeline/test_catalogue.json` is hand-curated: each test names the exact
  page id on each source (1mg slug, Redcliffe slug, CGHS code, WhatsTheCost
  variant label). Nothing is fuzzy-matched; a source without an id for a test
  is simply not shown for it. Add tests there, never by name matching.
- Only robots-allowed paths are crawled, with an honest bot user agent.
  Fairmeds' `/api/` is disallowed; Healthians disallows everything; Thyrocare
  answers that user agent with 403. Do not switch to a browser user agent to
  get around a refusal.
- A city's range is lab listings only. WhatsTheCost's numbers are its own
  modelled estimates: shown separately, labelled, linked, never mixed into
  `low`/`high`. Only its numbers and variant labels are stored, never its prose.
- 1mg scan prices are "starts at" (the lowest partner centre in the city); the
  page says so per row (`startsAt`).
- `/tests/[test]/[city]` exists only where a lab lists the test in that city;
  related-test links on a city page are filtered to the same city.

There is no test suite. The available checks — run all of them before calling
a change done:

```bash
npx tsc --noEmit
npm run lint
node scripts/check-i18n.cjs                     # every t() key in en + hi, placeholders filled
NEXT_PUBLIC_DEPLOY_TARGET=static npm run build  # prebuild also writes public/data/search/*.json
```

`scripts/build-search-index.mjs` (run by `predev`/`prebuild`) projects the
committed snapshot into `public/data/search/{procedures,hospitals,cghs}.json`
(gitignored) for the universal search, `/rates` and the share-bill pickers.
Change it together with `lib/data.ts` / `lib/staticData.ts`.

After re-running a builder, **commit `data/generated/*.json`** or neither deploy
target sees the change. Check the builder's printed match counts before
committing: a sudden jump in matched hospitals usually means the matcher got
looser, not better.

## Gotchas

- **The pipeline is not reproducible in CI or from a clean clone.**
  `build_static_data.py` reads `../scrap/bajaj_hospitals_*_enriched.csv` (a sibling
  repo, not vendored) and `build_procedures.py` reads `data-pipeline/output/`
  (gitignored). Regenerating data requires both. The committed JSON is the
  source of truth for anyone else.
- **`data/generated/` is statically imported, so a client import ships it.**
  `hospitals.json` is ~14 MB and `cghs_rates.json` 1.0 MB. Every page is now a
  server component that passes only the slice its client view needs, and
  browser-side lookups go through `lib/staticData.ts` / `lib/medicineShards.ts`.
  Never import `lib/data.ts`, `lib/cghs.ts`, `lib/medicines.ts`, `lib/reviews.ts`
  or `data/generated/*` from a `"use client"` file.
- **Coordinates are dirty.** `clean_coord_pair` in `build_static_data.py` rejects
  out-of-India values, swaps transposed lat/lon, and rescales by powers of ten.
  It repairs most of them: 2,659 / 2,684 rows (99.1%) end up mappable, so a
  null `lat`/`lon` is the rare case (25 rows), not the norm.
- **Reviews must be read in a server component.** `app/hospitals/[city]/[slug]/page.tsx`
  calls `getReviewsForHospital()` and passes one record down as a prop. Importing
  `lib/reviews.ts` from a `"use client"` component ships every hospital's reviews
  to every visitor — the same trap as `hospitals.json` above. Verified by seeding
  one record and grepping `.next/static/` for it; keep that invariant. The same
  holds for `lib/medicines.ts`. Check with a brand name (e.g. `Pantoflam CT`)
  or Kendra code (`PMBJK00258`) against `out/_next/static`.
- **Re-running `build_medicines.py` also rewrites `public/data/`** (it deletes and
  regenerates the shard folders). Commit `public/data/` together with
  `data/generated/medicines.json`, or search and the group pages will disagree.
- `.env` holds a GitHub token and is gitignored. Never read it into app code,
  echo it, or commit it.
- The `eslint-disable react-hooks/set-state-in-effect` lines in the providers
  are deliberate — they hydrate `localStorage` state after mount to avoid a
  hydration mismatch.
- **Google Fonts is blocked on the dev machine's network**, so `next build`
  fails fetching Inter / Noto Sans Devanagari. CI has internet and builds
  normally. For a local static-export check, point next/font's test hook at a
  stub and use the webpack path (Turbopack's mock needs exact URLs):
  `NEXT_FONT_GOOGLE_MOCKED_RESPONSES=<abs path to a module exporting a Proxy
  that returns an @font-face CSS for any URL> NEXT_PUBLIC_DEPLOY_TARGET=static
  npx next build --webpack`. That output has placeholder fonts: never deploy it.
- **No browser automation on the dev machine.** Group policy blocks headless and
  remote-debugged Edge, so visual checks are manual; don't try to work around it.

## Adding things

- **A new city's hospitals** — NABH cities arrive with the NABH CSV. A new
  Bajaj city: add its CSV to `scrap/`, re-run `build_static_data.py`, commit
  the JSON. Routes and `generateStaticParams` pick it up with no code change.
- **Refreshing NABH / Practo** — re-run the sibling repo's pipeline, then
  `build_static_data.py`; update `nabh` / `practo` in `data/source-dates.json`
  by hand to the real crawl dates.
- **Pricing for a second city** — `build_procedures.py` currently hard-codes
  `city == "Bangalore"` in `build_hospital_index`, and
  `app/hospitals/[city]/[slug]/page.tsx` gates the procedure section on
  `city === "bangalore"`. Both must change together.
- **A new page** — server component for params and data, client view component for
  interaction built from `components/ui/*`, a place in the IA (`lib/nav.ts`
  section, footer link, `lib/search/routes.ts` entry), every string through `t()`
  in both locales, and verify it under `NEXT_PUBLIC_DEPLOY_TARGET=static npm run build`.

See `README.md` for a short overview and `DEPLOY.md` for the deploy runbook.
