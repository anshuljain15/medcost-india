"use client";

import Link from "next/link";
import { useCallback, useId, useState } from "react";
import UniversalSearch from "@/components/search/UniversalSearch";
import type { SearchScope } from "@/components/search/results";
import { DataText } from "@/components/ui/DataText";
import { Icon } from "@/components/ui/Icon";
import { Illustration } from "@/components/ui/Illustration";
import { Money, ShortRange } from "@/components/ui/Money";
import { PillGroup } from "@/components/ui/PillGroup";
import { SourceNote } from "@/components/ui/SourceNote";
import { cx } from "@/components/ui/href";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { CityGap, PriceCheck } from "@/lib/home";
import type { MedicinesMeta } from "@/lib/types";
import { ILLUSTRATION_BY_SLUG } from "@/lib/visuals";
import { PriceCheckCard } from "./PriceCheckCard";

type Tab = "treatment" | "test" | "medicine" | "hospital";

// Literal keys per tab (the i18n check reads literals).
const TAB: Record<Tab, { label: string; field: string; ph: string; scope: SearchScope }> = {
  treatment: { label: "home.tabTreatment", field: "home.fieldTreatment", ph: "home.phTreatment", scope: "treatment" },
  test: { label: "home.tabTest", field: "home.fieldTest", ph: "home.phTest", scope: "test" },
  medicine: { label: "home.tabMedicine", field: "home.fieldMedicine", ph: "home.phMedicine", scope: "medicine" },
  hospital: { label: "home.tabHospital", field: "home.fieldHospital", ph: "home.phHospital", scope: "hospitals" },
};
const TABS: Tab[] = ["treatment", "test", "medicine", "hospital"];

const BOX = "flex min-h-14 flex-col justify-center gap-0.5 rounded-control border border-hairline bg-surface px-4 py-2 md:min-h-16";

/**
 * Home hero (design-handoff Main.dc.html): a dotted mint band with the badge,
 * the headline (one accent word), the lead and the search card (section tabs,
 * the field, a city and "Find prices"); "Try a popular one" chips switch the
 * price-check receipt in the collage on the right (under the search below
 * 1024px). Every figure comes from lib/home.ts.
 */
export function HomeHero({
  checks,
  gap,
  testCities,
  partialTests,
  dates,
  medicinesDate,
}: {
  checks: PriceCheck[];
  gap: CityGap | null;
  testCities: string[];
  /** Tests not listed in every test city: slug → the cities it has. */
  partialTests: Record<string, string[]>;
  dates: { hexahealth: string | null; labs: string | null };
  medicinesDate: string | null;
  medicinesBrands?: MedicinesMeta["brands"] | null;
}) {
  const { t, cityName } = useTranslation();
  const uid = useId();
  const [tab, setTab] = useState<Tab>("treatment");
  const [city, setCity] = useState(testCities.includes("bangalore") ? "bangalore" : (testCities[0] ?? ""));
  const [pick, setPick] = useState(checks[0]?.id ?? "");
  const check = checks.find((c) => c.id === pick) ?? checks[0];

  const testHref = useCallback(
    (slug: string) => {
      const has = partialTests[slug];
      return !city || (has && !has.includes(city)) ? `/tests/${slug}` : `/tests/${slug}/${city}`;
    },
    [city, partialTests]
  );

  const fallbackHref =
    tab === "treatment" ? "/procedures" : tab === "test" ? "/tests" : tab === "medicine" ? "/medicines" : `/hospitals/${city}`;

  const [titleBefore, titleAfter = ""] = t("home.titleParts", { accent: "\u0000" }).split("\u0000");

  const cityBox =
    tab === "test" || tab === "hospital" ? (
      <div className={cx(BOX, "md:w-48 md:flex-none")}>
        <label htmlFor={`${uid}-city`} className="text-caption text-label-2">
          {t("home.cityLabel")}
        </label>
        <div className="flex items-center gap-2">
          <Icon name="map-pin" className="size-4 shrink-0 text-label-2" />
          <select
            id={`${uid}-city`}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="min-w-0 flex-1 cursor-pointer bg-transparent text-callout text-label focus-visible:outline-none"
          >
            {testCities.map((c) => (
              <option key={c} value={c}>
                {cityName(c)}
              </option>
            ))}
          </select>
        </div>
      </div>
    ) : (
      <p className={cx(BOX, "text-footnote text-label-2 md:w-48 md:flex-none")}>
        <span className="flex items-center gap-2">
          <Icon name="map-pin" className="size-4 shrink-0" />
          {tab === "treatment" ? t("home.cityTreatmentNote") : t("home.cityMedicineNote")}
        </span>
      </p>
    );

  return (
    <section
      aria-labelledby="home-title"
      className="relative overflow-hidden border-b border-hairline bg-hero-tint bg-[radial-gradient(var(--pattern-dot)_1.3px,transparent_1.3px)] bg-[length:22px_22px]"
    >
      <div className="mx-auto grid max-w-page items-center gap-14 px-4 pt-12 pb-16 md:px-6 md:pt-14 md:pb-22 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="mc-rise flex min-w-0 flex-col gap-6">
          <Link
            href="/methodology"
            className="inline-flex items-center gap-2.5 self-start rounded-full border border-hairline bg-surface py-2 pr-4 pl-3 text-footnote font-semibold text-accent-strong shadow-card hover:border-accent"
          >
            <span aria-hidden="true" className="mc-pulse inline-block size-2.5 rounded-full bg-accent" />
            {t("home.badge")}
            <Icon name="arrow-right" className="size-4" />
          </Link>

          <h1 id="home-title" className="max-w-[16ch] text-display text-label text-balance">
            {titleBefore}
            <span className="font-accent text-accent [font-size:1.12em] [font-weight:400] [letter-spacing:-0.01em] [html:lang(hi)_&]:font-display [html:lang(hi)_&]:[font-size:1em] [html:lang(hi)_&]:[font-weight:800]">
              {t("home.titleAccent")}
            </span>
            {titleAfter}
          </h1>
          <p className="max-w-[34rem] text-lead text-label-2">{t("home.leadLong")}</p>

          <div className="rounded-[20px] bg-surface p-2 shadow-pop">
            <PillGroup
              name={`${uid}-tab`}
              legend={t("home.tabsLegend")}
              tone="tabs"
              options={TABS.map((v) => ({ value: v, label: t(TAB[v].label) }))}
              value={tab}
              onChange={setTab}
              className="p-1"
            />
            <div className="p-2">
              <UniversalSearch
                key={tab}
                variant="hero"
                homeHero
                hideTry
                scope={TAB[tab].scope}
                label={t(TAB[tab].field)}
                placeholder={t(TAB[tab].ph)}
                medicinesDate={medicinesDate}
                testHref={testHref}
                hospitalCity={tab === "hospital" ? city : null}
                beside={cityBox}
                submit={{ label: t("home.findPrices"), fallbackHref }}
              />
            </div>
          </div>

          {checks.length > 1 && (
            <div className="flex flex-col gap-2.5">
              <p id={`${uid}-try`} className="text-footnote font-semibold text-label-2">
                {t("home.tryPopular")}
              </p>
              <div role="group" aria-labelledby={`${uid}-try`} className="flex flex-wrap gap-2.5">
                {checks.map((c) => {
                  const on = c.id === check?.id;
                  const illo = ILLUSTRATION_BY_SLUG[c.slug];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPick(c.id)}
                      className={cx(
                        "mc-chip flex min-h-13 items-center gap-2.5 rounded-2xl border-2 bg-surface py-2 pr-4 pl-2 text-left",
                        on ? "border-accent shadow-card-hover" : "border-hairline hover:border-control"
                      )}
                    >
                      {illo && <Illustration eager name={illo} size={34} className="mc-hop" />}
                      <span className="flex flex-col leading-tight">
                        <span className="text-footnote font-semibold text-label">
                          <DataText>{c.name}</DataText>
                        </span>
                        <span className="text-caption font-normal text-label-2">
                          <ShortRange low={c.hint.low} high={c.hint.high} />
                        </span>
                      </span>
                      {on && <Icon name="check" className="size-4 shrink-0 text-accent" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* The collage. Decorative stickers are aria-hidden; the two cards are real content. */}
        <div className="relative flex min-w-0 flex-col gap-6 py-6 lg:grid lg:gap-0">
          <span aria-hidden="true" className="pointer-events-none absolute -top-4 -left-3 z-30 hidden lg:block">
            <Illustration eager name="knee" size={84} className="mc-float drop-shadow-lg" />
          </span>
          <span aria-hidden="true" className="pointer-events-none absolute top-[46%] -left-8 z-30 hidden lg:block">
            <Illustration eager name="eye" size={64} className="mc-float-2 drop-shadow-lg" />
          </span>
          <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-[8%] z-30 hidden lg:block">
            <Illustration eager name="heart" size={72} className="mc-float-3 drop-shadow-lg" />
          </span>
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-3 right-[18%] z-30 hidden lg:block">
            <Illustration eager name="blood" size={56} className="mc-float-2 drop-shadow-lg" />
          </span>

          {gap && (
            <div className="z-10 w-full max-w-[24rem] lg:col-start-1 lg:row-start-1 lg:mt-4 lg:w-[min(300px,78%)] lg:-rotate-[7deg] lg:self-start lg:justify-self-start">
              <div className="rounded-[20px] border border-hairline bg-highlight-soft p-4 shadow-card">
                <p className="text-caption text-highlight-strong">{t("home.gapEyebrow")}</p>
                <p className="mt-1 font-display text-callout font-extrabold text-label">
                  <DataText>{gap.name}</DataText> · {t("home.gapTitle")}
                </p>
                <dl className="mt-2 space-y-1.5 text-footnote">
                  {gap.cities.map((c) => (
                    <div key={c.city} className="flex justify-between gap-2 border-b border-hairline pb-1.5 last:border-b-0">
                      <dt className="text-label-2">{cityName(c.city)}</dt>
                      <dd className="font-semibold text-label">
                        <Money value={c.low} />
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-2">
                  <SourceNote
                    source="Tata 1mg Labs, Redcliffe Labs"
                    qualifier={t("source.labsQualifier")}
                    date={dates.labs}
                    anchor="lab-prices"
                    compact
                  />
                </div>
              </div>
            </div>
          )}

          {check && (
            <PriceCheckCard
              key={check.id}
              check={check}
              dates={dates}
              className="z-20 order-first w-full max-w-[26rem] lg:order-none lg:col-start-1 lg:row-start-1 lg:mt-[20.5rem] lg:w-[min(400px,100%)] lg:rotate-2 lg:self-start lg:justify-self-end"
            />
          )}

          {gap && (
            <div
              aria-hidden="true"
              className="z-30 col-start-1 row-start-1 mt-6 mr-1 hidden size-32 lg:grid rotate-[7deg] place-items-center self-start justify-self-end rounded-full bg-highlight p-3 text-center text-highlight-fg shadow-card"
            >
              <span className="flex flex-col items-center leading-tight">
                <span className="font-display text-title2 font-extrabold tabular-nums">{gap.ratio}×</span>
                <span className="text-[0.6875rem] font-semibold">{t("home.gapSticker")}</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
