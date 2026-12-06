"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { NabhCertificate, NabhLevel, PractoListing, ServiceType } from "@/lib/types";
import { telHref } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ActionLink } from "@/components/ui/ActionLink";
import { ChipRow, ChoiceChip } from "@/components/ui/ChoiceChip";
import { DataText } from "@/components/ui/DataText";
import { EmptyState } from "@/components/ui/EmptyState";
import { InsetGroup } from "@/components/ui/InsetGroup";
import { ListRow } from "@/components/ui/ListRow";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageNotes } from "@/components/ui/PageNotes";
import { PageShell } from "@/components/ui/PageShell";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";
import { Sheet } from "@/components/ui/Sheet";
import { SourceNote } from "@/components/ui/SourceNote";
import { TextField } from "@/components/ui/TextField";
import { useAnnounce } from "@/components/ui/LiveRegion";
import { cx } from "@/components/ui/href";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import HospitalMapLoader from "@/components/HospitalMapLoader";
import {
  NabhSection,
  PractoSection,
  ServicesSection,
  isFullyAccredited,
  type ServiceRef,
} from "@/components/HospitalFacts";
import { directionsHref, usablePhone, websiteHref } from "@/components/HospitalDetailView";
import { Spot } from "@/components/ui/Spot";

/**
 * One directory row, sliced on the server (app/hospitals/[city]/page.tsx):
 * only what the list, the filters, the map and (for NABH-only hospitals) the
 * sheet show. `beds` is the NABH sanctioned count or the Bajaj bed count,
 * already cleaned; `priced` is the server's Bangalore-only "has linked
 * treatment prices"; `page` false means the hospital opens in a sheet here.
 */
export type CityHospital = {
  slug: string;
  name: string;
  address: string | null;
  pincode: string | null;
  beds: number | null;
  lat: number | null;
  lon: number | null;
  priced: boolean;
  page: boolean;
  level: NabhLevel | null;
  /** Indexes into the city's `terms`. */
  services: number[];
  practoRating: number | null;
  practoCount: number | null;
  doctors: number | null;
  /** Only for NABH-only rows (page false): what the sheet shows. */
  detail: { phone: string | null; website: string | null; nabh: NabhCertificate | null; practo: PractoListing | null } | null;
};

/** A certificate service present in this city, with how many of its hospitals list it. */
export type CityTerm = { slug: string; name: string; type: ServiceType; count: number };

type View = "list" | "map";
type Sort = "name" | "beds" | "rating";

const PAGE = 50;
/** The rating sort ranks only hospitals with at least this many Practo reviews. */
export const MIN_REVIEWS_FOR_RANK = 20;

// The list + map split starts at 1024px (lg). Below it, the map is mounted
// only when "Map" is chosen; from it, after the browser is idle.
const WIDE_QUERY = "(min-width: 64rem)";
function subscribeWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const wideNow = () => window.matchMedia(WIDE_QUERY).matches;
const wideOnServer = () => false;

function normalise(s: string): string {
  return s.toLowerCase().normalize("NFC").replace(/\s+/g, " ").trim();
}

const byName = (a: CityHospital, b: CityHospital) => a.name.localeCompare(b.name, "en", { sensitivity: "base" });

function sortRows(rows: CityHospital[], sort: Sort): CityHospital[] {
  if (sort === "name") return rows; // the server already sends A to Z
  const out = rows.slice();
  if (sort === "beds") {
    out.sort((a, b) => (b.beds ?? -1) - (a.beds ?? -1) || byName(a, b));
  } else {
    const score = (h: CityHospital) =>
      h.practoRating !== null && (h.practoCount ?? 0) >= MIN_REVIEWS_FOR_RANK ? h.practoRating : -1;
    out.sort(
      (a, b) => score(b) - score(a) || (score(a) >= 0 ? (b.practoCount ?? 0) - (a.practoCount ?? 0) : 0) || byName(a, b)
    );
  }
  return out;
}

/** ?h=<slug> in the address bar, without a navigation (static export: no server). */
function setHospitalParam(slug: string | null) {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set("h", slug);
  else url.searchParams.delete("h");
  window.history.replaceState(window.history.state, "", url);
}

export default function CityView({
  cityLabel,
  citySlug,
  state,
  hospitals,
  terms,
  dates,
}: {
  cityLabel: string;
  citySlug: string;
  /** The state page to go back to; null for the six network cities (back to /hospitals). */
  state: { slug: string; label: string } | null;
  hospitals: CityHospital[];
  terms: CityTerm[];
  dates: { directory: string | null; nabh: string | null };
}) {
  const { t, cityName } = useTranslation();
  const announce = useAnnounce();
  const [query, setQuery] = useState("");
  const [pricedOnly, setPricedOnly] = useState(false);
  const [nabhOnly, setNabhOnly] = useState(false);
  const [service, setService] = useState("");
  const [sort, setSort] = useState<Sort>("name");
  const [view, setView] = useState<View>("list");
  const [limit, setLimit] = useState(PAGE);
  const [idle, setIdle] = useState(false);
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const isWide = useSyncExternalStore(subscribeWide, wideNow, wideOnServer);
  const listRef = useRef<HTMLDivElement>(null);
  const focusRowRef = useRef<number | null>(null);
  // Set by the filter controls: nothing is announced until someone filters.
  const filteredByUserRef = useRef(false);

  const hasPrices = useMemo(() => hospitals.some((h) => h.priced), [hospitals]);
  const hasAccredited = useMemo(() => hospitals.some((h) => isFullyAccredited(h.level)), [hospitals]);
  const hasRatings = useMemo(
    () => hospitals.some((h) => h.practoRating !== null && (h.practoCount ?? 0) >= MIN_REVIEWS_FOR_RANK),
    [hospitals]
  );
  const hasBeds = useMemo(() => hospitals.some((h) => h.beds !== null), [hospitals]);
  const serviceIndex = useMemo(() => terms.findIndex((x) => x.slug === service), [terms, service]);
  const hays = useMemo(
    () => hospitals.map((h) => normalise([h.name, h.address ?? "", h.pincode ?? ""].join(" "))),
    [hospitals]
  );

  const filtered = useMemo(() => {
    const words = normalise(query).split(" ").filter(Boolean);
    const rows = hospitals.filter(
      (h, i) =>
        (!pricedOnly || h.priced) &&
        (!nabhOnly || isFullyAccredited(h.level)) &&
        (serviceIndex < 0 || h.services.includes(serviceIndex)) &&
        words.every((w) => hays[i].includes(w))
    );
    return sortRows(rows, sort);
  }, [hospitals, hays, query, pricedOnly, nabhOnly, serviceIndex, sort]);

  const visible = filtered.slice(0, limit);
  const remaining = filtered.length - visible.length;
  const unmapped = useMemo(() => filtered.filter((h) => h.lat == null || h.lon == null).length, [filtered]);
  const shownLabel = filtered.length.toLocaleString("en-IN");
  const totalLabel = hospitals.length.toLocaleString("en-IN");
  const open = openSlug ? hospitals.find((h) => h.slug === openSlug && !h.page) ?? null : null;

  // A shared link /hospitals/<city>?h=<slug> opens that hospital's sheet;
  // ?service=<slug> (from a test page's "Hospitals that offer this") pre-selects
  // that service filter.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get("h");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL after mount (static export)
    if (slug && hospitals.some((h) => h.slug === slug && !h.page)) setOpenSlug(slug);
    const wanted = params.get("service");
    if (wanted && terms.some((term) => term.slug === wanted)) setService(wanted);
  }, [hospitals, terms]);

  const openSheet = useCallback((slug: string) => {
    setOpenSlug(slug);
    setHospitalParam(slug);
  }, []);
  const closeSheet = useCallback(() => {
    setOpenSlug(null);
    setHospitalParam(null);
  }, []);

  // The count is announced once typing pauses (600ms, as on every other
  // filter), not on each keystroke; the footnote under the field is not live.
  useEffect(() => {
    if (!filteredByUserRef.current) return;
    const timer = window.setTimeout(() => {
      announce(
        filtered.length === 0 ? t("city.noMatch") : t("city.showing", { shown: shownLabel, total: totalLabel })
      );
    }, 600);
    return () => window.clearTimeout(timer);
  }, [query, pricedOnly, nabhOnly, service, sort, filtered.length, shownLabel, totalLabel, announce, t]);

  // From 1024px the map shares the screen with the list; it waits for an idle
  // moment so the list is usable first on a slow phone or laptop.
  useEffect(() => {
    if (!isWide || idle) return;
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(() => setIdle(true), { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => setIdle(true), 300);
    return () => window.clearTimeout(id);
  }, [isWide, idle]);
  const mountMap = view === "map" || (isWide && idle);

  // "Show more" moves focus to the first newly shown row, so keyboard and
  // screen-reader users continue where the list grew.
  useEffect(() => {
    const index = focusRowRef.current;
    if (index === null) return;
    focusRowRef.current = null;
    listRef.current?.querySelectorAll<HTMLElement>("li > a, li > button")[index]?.focus();
  }, [limit]);

  function showMore() {
    focusRowRef.current = visible.length;
    setLimit((n) => n + PAGE);
  }

  function changed() {
    filteredByUserRef.current = true;
    setLimit(PAGE);
  }

  // The no-match state's next step: back to the whole city, focus in the field.
  function clearFilters() {
    filteredByUserRef.current = true;
    setQuery("");
    setPricedOnly(false);
    setNabhOnly(false);
    setService("");
    setLimit(PAGE);
    document.getElementById("city-filter")?.focus();
  }

  const sortNote =
    sort === "beds"
      ? t("city.sortNoteBeds")
      : sort === "rating"
        ? t("city.sortNoteRating", { n: MIN_REVIEWS_FOR_RANK })
        : t("city.sortNote");

  return (
    <PageShell width="page">
      <PageHeader
        back={
          state
            ? { href: `/hospitals/state/${state.slug}`, label: t("state.title", { state: state.label }), prefetch: "intent" }
            : { href: "/hospitals", label: t("nav.findHospital") }
        }
        title={t("city.title", { city: cityName(cityLabel) })}
        art={<Spot icon="hospital" />}
        lead={t("city.subtitle", { n: hospitals.length.toLocaleString("en-IN") })}
      />

      <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="lg:col-span-5">
          <div className="space-y-4">
            <TextField
              id="city-filter"
              type="search"
              label={t("city.searchLabel")}
              value={query}
              autoComplete="off"
              enterKeyHint="search"
              // Below 768px the field moves under the header on focus, so the
              // list fills the space above the keyboard; Search closes it.
              phoneSearch
              onChange={(e) => {
                changed();
                setQuery(e.target.value);
              }}
            />
            {terms.length > 0 && (
              <Select
                id="city-service"
                label={t("city.serviceLabel")}
                value={service}
                onChange={(e) => {
                  changed();
                  setService(e.target.value);
                }}
              >
                <option value="">{t("city.serviceAny")}</option>
                {terms.map((term) => (
                  <option key={term.slug} value={term.slug} translate="no">
                    {term.name} ({term.count.toLocaleString("en-IN")})
                  </option>
                ))}
              </Select>
            )}
            {(hasBeds || hasRatings) && (
              <Select
                id="city-sort"
                label={t("city.sortLabel")}
                value={sort}
                onChange={(e) => {
                  changed();
                  setSort(e.target.value as Sort);
                }}
              >
                <option value="name">{t("city.sortName")}</option>
                {hasBeds && <option value="beds">{t("city.sortBeds")}</option>}
                {hasRatings && <option value="rating">{t("city.sortRating")}</option>}
              </Select>
            )}
            {(hasPrices || hasAccredited) && (
              <ChipRow wrap>
                {hasAccredited && (
                  <ChoiceChip
                    type="toggle"
                    checked={nabhOnly}
                    onChange={(on) => {
                      changed();
                      setNabhOnly(on);
                    }}
                  >
                    {t("city.filterNabh")}
                  </ChoiceChip>
                )}
                {hasPrices && (
                  <ChoiceChip
                    type="toggle"
                    checked={pricedOnly}
                    onChange={(on) => {
                      changed();
                      setPricedOnly(on);
                    }}
                  >
                    {t("city.filterPrices")}
                  </ChoiceChip>
                )}
              </ChipRow>
            )}
            <div className="lg:hidden">
              <SegmentedControl<View>
                name="city-view"
                legend={t("city.viewLabel")}
                legendHidden
                options={[
                  { value: "list", label: t("city.viewList") },
                  { value: "map", label: t("city.viewMap") },
                ]}
                value={view}
                onChange={setView}
              />
            </div>
            <div className="space-y-1">
              <p className="text-footnote text-label-2">
                {t("city.showing", { shown: shownLabel, total: totalLabel })}
                {" · "}
                {sortNote}
              </p>
              {/* Honest about the rows whose coordinates couldn't be repaired. */}
              {unmapped > 0 && (
                <p className={cx("text-footnote text-label-2", view !== "map" && "hidden lg:block")}>
                  {t(unmapped === 1 ? "city.notOnMapOne" : "city.notOnMap", { n: unmapped })}
                </p>
              )}
            </div>
          </div>

          {/* One page-level list: no nested scroll. Hidden (not unmounted) while the phone map is up. */}
          <div ref={listRef} className={cx("mt-4", view === "map" && "hidden lg:block")}>
            {filtered.length === 0 ? (
              <EmptyState
                icon="search"
                title={t("city.noMatch")}
                action={{ onClick: clearFilters, label: t("city.clearFilters") }}
              />
            ) : (
              <>
                <InsetGroup>
                  {visible.map((h) => (
                    <CityRow key={h.slug} h={h} citySlug={citySlug} onOpen={openSheet} />
                  ))}
                </InsetGroup>
                {remaining > 0 && (
                  <div className="mt-4">
                    <Button variant="tonal" block onClick={showMore}>
                      {t("common.showMore", { n: Math.min(PAGE, remaining) })}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Explicit height in both layouts: MapLibre needs a sized container.
            The map canvas is a keyboard stop (arrow keys pan), but its own ring
            is clipped by overflow-hidden, so this wrapper draws it (TaskTile recipe). */}
        <div className={cx("mt-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:mt-0", view !== "map" && "hidden lg:block")}>
          <div className="h-[70dvh] min-h-[360px] overflow-hidden rounded-card bg-fill has-[.maplibregl-canvas:focus-visible]:outline-3 has-[.maplibregl-canvas:focus-visible]:outline-offset-2 has-[.maplibregl-canvas:focus-visible]:outline-focus lg:h-[calc(100dvh-96px)]">
            {mountMap && <HospitalMapLoader hospitals={filtered} citySlug={citySlug} onOpen={openSheet} />}
          </div>
        </div>
      </div>

      <PageNotes anchor="hospitals">
        <SourceNote compact source={t("source.directory")} date={dates.directory} anchor="hospitals" />
      </PageNotes>

      <Sheet open={open !== null} onClose={closeSheet} label={open?.name ?? ""}>
        {open && <HospitalSheetBody h={open} terms={terms} nabhDate={dates.nabh} />}
      </Sheet>
    </PageShell>
  );
}

function CityRow({
  h,
  citySlug,
  onOpen,
}: {
  h: CityHospital;
  citySlug: string;
  onOpen: (slug: string) => void;
}) {
  const { t } = useTranslation();
  const badges =
    h.priced || h.level ? (
      <>
        {h.level && (
          // Neutral: teal is for pressable things only, and a badge isn't one.
          <Badge icon="check-circle">{isFullyAccredited(h.level) ? t("city.badgeAccredited") : t("city.badgeEntry")}</Badge>
        )}
        {h.priced && <Badge icon="clipboard">{t("city.pricesBadge")}</Badge>}
      </>
    ) : undefined;
  const common = {
    title: <DataText>{h.name}</DataText>,
    subtitle: h.address ? (
      <span className="block truncate">
        <DataText>{h.address}</DataText>
      </span>
    ) : undefined,
    meta: rowMeta(h, t) || undefined,
    badges,
  };

  if (h.page) {
    return (
      <ListRow
        href={`/hospitals/${citySlug}/${h.slug}`}
        // Prefetch on intent only: viewport prefetch would warm up to
        // 50 hospital pages per screenful while scrolling the list.
        prefetch="intent"
        {...common}
      />
    );
  }
  // No page of its own: the row opens the sheet in place.
  return <ListRow onClick={() => onOpen(h.slug)} {...common} />;
}

function rowMeta(h: CityHospital, t: (key: string, vars?: Record<string, string | number>) => string): string {
  const parts: string[] = [];
  if (h.practoRating !== null && h.practoCount !== null) {
    parts.push(
      t("city.practoMeta", {
        rating: h.practoRating.toLocaleString("en-IN", { maximumFractionDigits: 1 }),
        n: h.practoCount.toLocaleString("en-IN"),
      })
    );
  }
  if (h.beds !== null) parts.push(t("city.beds", { n: h.beds.toLocaleString("en-IN") }));
  if (h.doctors !== null) parts.push(t("city.doctorsMeta", { n: h.doctors.toLocaleString("en-IN") }));
  if (h.pincode) parts.push(t("city.pin", { pin: h.pincode }));
  return parts.join(" · ");
}

/** What a NABH-only hospital's sheet shows: the facts its own page would. */
function HospitalSheetBody({ h, terms, nabhDate }: { h: CityHospital; terms: CityTerm[]; nabhDate: string | null }) {
  const { t } = useTranslation();
  const d = h.detail;
  const phone = usablePhone(d?.phone ?? null);
  const tel = telHref(phone);
  const site = websiteHref(d?.website ?? null);
  const services: ServiceRef[] = h.services.flatMap((i) => {
    const term = terms[i];
    return term ? [{ slug: term.slug, name: term.name, type: term.type }] : [];
  });

  return (
    <div className="space-y-8 pt-1">
      <div className="space-y-3">
        {h.address && (
          <p className="text-callout text-label-2">
            <DataText>{h.address}</DataText>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {tel && (
            <ButtonLink variant="tonal" icon="phone" href={tel}>
              {t("common.call")}
            </ButtonLink>
          )}
          <ButtonLink variant="tonal" icon="directions" href={directionsHref(h)} external>
            {t("common.directions")}
          </ButtonLink>
        </div>
      </div>

      {(h.pincode || phone || site) && (
        <InsetGroup heading={t("hospital.about")}>
          {h.pincode && <ListRow title={t("hospital.pincode")} trailing={h.pincode} />}
          {phone && <ListRow layout="stack" title={t("hospital.phone")} trailing={<DataText>{phone}</DataText>} />}
          {site && d?.website && (
            <ListRow href={site} external title={t("hospital.website")} subtitle={<DataText>{d.website}</DataText>} />
          )}
        </InsetGroup>
      )}

      <NabhSection nabh={d?.nabh ?? null} listDate={nabhDate} id={`sheet-nabh-${h.slug}`} />
      <PractoSection practo={d?.practo ?? null} id={`sheet-practo-${h.slug}`} />
      <ServicesSection services={services} id={`sheet-services-${h.slug}`} />

      {h.pincode && (
        <div>
          <ActionLink href={`/kendras?pin=${h.pincode}`}>{t("hospital.kendrasFindMore")}</ActionLink>
        </div>
      )}
    </div>
  );
}
