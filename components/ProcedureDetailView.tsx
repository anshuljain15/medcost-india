"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { DataText } from "@/components/ui/DataText";
import { Icon } from "@/components/ui/Icon";
import { Illustration } from "@/components/ui/Illustration";
import { InlineLink } from "@/components/ui/InlineLink";
import { LakhCaption, Money, MoneyRange } from "@/components/ui/Money";
import { PageNotes } from "@/components/ui/PageNotes";
import { PrivacyNote } from "@/components/ui/PrivacyNote";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SourceNote } from "@/components/ui/SourceNote";
import { SpanBar } from "@/components/ui/SpanBar";
import { Spot } from "@/components/ui/Spot";
import { cx } from "@/components/ui/href";
import {
  cghsGst,
  formatINR,
  parseCghsAmount,
  splitHospitalName,
} from "@/lib/format";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { procedureGroup } from "@/lib/procedureGroups";
import type { Procedure, ProcedureHospitalPrice } from "@/lib/types";
import { ILLUSTRATION_BY_SLUG, PROCEDURE_GROUP_ICON } from "@/lib/visuals";

/** Hospital rows shown before "Show n more". */
const VISIBLE_HOSPITALS = 8;

type Sort = "typical" | "from" | "name";

const PANEL =
  "flex flex-col gap-2 rounded-card border border-hairline bg-surface p-6 shadow-card";
const PILL =
  "mc-press inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-callout font-semibold transition-colors duration-150";

/** null last, then ascending. */
function asc(a: number | null, b: number | null) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

/** A shared scale for every bar in the list, rounded outward to a step that suits its size. */
function niceScale(values: number[]): { min: number; max: number } | null {
  if (!values.length) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = Math.max(hi - lo, hi * 0.2);
  const step =
    [1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000].find(
      (s) => span / s <= 6,
    ) ?? 1000000;
  return {
    min: Math.max(0, Math.floor(lo / step) * step),
    max: Math.ceil(hi / step) * step,
  };
}

/**
 * One hospital: name and area, the shared-scale span bar, the typical and
 * starting prices and two actions. It links to our directory page only when
 * the name matched with certainty (hospitalSlug): a guessed link would pin a
 * real price on the wrong branch. lib/data.ts drops rows whose typical price
 * falls outside their own range.
 */
function HospitalRow({
  price,
  slug,
  scale,
  gov,
}: {
  price: ProcedureHospitalPrice;
  slug: string;
  scale: { min: number; max: number } | null;
  gov: number | null;
}) {
  const { t } = useTranslation();
  const { name, area } = splitHospitalName(price.hospitalName);
  const low = price.min ?? price.avg ?? price.max;
  const high = price.avg ?? price.max ?? price.min;
  const label =
    low !== null && high !== null
      ? gov !== null
        ? t("procedure.barAriaGov", {
            from: formatINR(low),
            typical: formatINR(high),
            gov: formatINR(gov),
          })
        : t("procedure.barAria", {
            from: formatINR(low),
            typical: formatINR(high),
          })
      : "";
  return (
    <li className="grid gap-x-6 gap-y-3 border-b border-hairline py-5 last:border-b-0 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] md:items-center">
      <div className="min-w-0 space-y-1">
        <p className="font-display text-headline text-label">
          <DataText>{name}</DataText>
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-footnote text-label-2">
          {price.hospitalSlug && (
            <Badge tone="accent" icon="check-circle">
              {t("procedure.inDirectory")}
            </Badge>
          )}
          {area && (
            <span className="inline-flex items-center gap-1">
              <Icon name="map-pin" className="size-3.5 shrink-0" />
              <DataText>{area}</DataText>
            </span>
          )}
        </div>
      </div>
      <div className="min-w-0">
        {scale && low !== null && high !== null && (
          <SpanBar
            low={low}
            high={high}
            gov={gov}
            scale={scale}
            label={label}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 md:justify-end">
        <div className="text-right">
          <p className="text-caption font-normal text-label-2">
            {t("procedure.typicalLabel")}
          </p>
          <p className="text-headline font-extrabold text-label">
            <Money value={price.avg} />
          </p>
          {price.min !== null && (
            <p className="text-caption font-normal text-label-2">
              {t("procedure.fromPrice", { min: formatINR(price.min) })}
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-0.5 text-footnote">
          <Link
            href={`/check-quote#${slug}`}
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent underline-offset-4 hover:underline"
          >
            {t("procedure.checkMineShort")}
          </Link>
          {price.hospitalSlug && (
            <Link
              href={`/hospitals/bangalore/${price.hospitalSlug}`}
              className="inline-flex min-h-11 items-center gap-1 text-label-2 underline-offset-4 hover:text-accent hover:underline"
            >
              {t("procedure.viewHospital")}
              <Icon name="chevron-right" className="size-4" />
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * /procedures/[slug] (design-handoff/KneeReplacement.dc.html): a title band,
 * three summary panels (market estimate, typical at these hospitals, govt
 * rate), the sortable hospital list on one shared scale and a right rail
 * (check a quote, what to ask, share a bill, about CGHS). Every price block
 * carries its SourceNote. A missing CGHS match or hospital breakdown stays a
 * visible, quiet state, never a guessed figure (47 of 61 have no CGHS match).
 */
export default function ProcedureDetailView({
  procedure,
  hexahealthDate,
  cghsDate,
  cghsUrl,
}: {
  procedure: Procedure;
  /** Retrieval dates; null renders "date not recorded", never a guess. */
  hexahealthDate: string | null;
  cghsDate: string | null;
  /** The CGHS rate list URL recorded in data-pipeline/sources/cghs.py. */
  cghsUrl: string;
}) {
  const { t, dict, cityName } = useTranslation();
  const uid = useId();
  const {
    slug,
    name,
    cityLow,
    cityHigh,
    sourceUrl,
    hospitalPrices,
    cghsReference,
  } = procedure;
  const [sort, setSort] = useState<Sort>("typical");
  const [more, setMore] = useState(false);
  const n = hospitalPrices.length;
  const illo = ILLUSTRATION_BY_SLUG[slug];
  const gov = parseCghsAmount(cghsReference?.generalWard ?? null);
  const gst = cghsReference
    ? cghsGst(
        cghsReference.generalWard ??
          cghsReference.semiPrivateWard ??
          cghsReference.privateWard,
      )
    : null;
  const cghsHost = new URL(cghsUrl).hostname;

  const avgs = hospitalPrices
    .map((h) => h.avg)
    .filter((v): v is number => v !== null);
  const mins = hospitalPrices
    .map((h) => h.min)
    .filter((v): v is number => v !== null);
  const scale = useMemo(
    () =>
      niceScale(
        [
          ...hospitalPrices.flatMap((h) => [
            h.min,
            h.avg,
            h.min === null && h.avg === null ? h.max : null,
          ]),
          gov,
        ].filter((v): v is number => v !== null),
      ),
    [hospitalPrices, gov],
  );
  const sorted = useMemo(() => {
    const rows = [...hospitalPrices];
    if (sort === "name")
      rows.sort((a, b) => a.hospitalName.localeCompare(b.hospitalName));
    else if (sort === "from")
      rows.sort((a, b) => asc(a.min, b.min) || asc(a.avg, b.avg));
    else rows.sort((a, b) => asc(a.avg, b.avg) || asc(a.min, b.min));
    return rows;
  }, [hospitalPrices, sort]);
  const shown = more ? sorted : sorted.slice(0, VISIBLE_HOSPITALS);
  const hidden = n - VISIBLE_HOSPITALS;
  const anyUnlinked = hospitalPrices.some((h) => !h.hospitalSlug);

  return (
    <>
      {/* Title band */}
      <div className="border-b border-hairline bg-hero-tint bg-[radial-gradient(var(--pattern-dot)_1.3px,transparent_1.3px)] bg-[length:22px_22px]">
        <div className="mx-auto max-w-page px-4 pt-6 pb-10 md:px-6 md:pb-12">
          <Breadcrumb
            label={t("nav.breadcrumb")}
            items={[
              { href: "/", label: t("nav.home") },
              { href: "/procedures", label: t("nav.treatment") },
              { label: <DataText>{name}</DataText> },
            ]}
          />
          <div className="mc-rise mt-5 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-5">
              {illo ? (
                <Illustration
                  eager
                  name={illo}
                  size={96}
                  className="hidden sm:block"
                />
              ) : (
                <span className="hidden sm:block">
                  <Spot
                    icon={PROCEDURE_GROUP_ICON[procedureGroup(slug).group]}
                  />
                </span>
              )}
              <div className="min-w-0 space-y-2">
                <h1 className="text-title1 text-label text-balance">
                  {t("procedure.titleCost", { name: "\u0000" })
                    .split("\u0000")
                    .flatMap((part, i) =>
                      i === 0
                        ? [part]
                        : [<DataText key="n">{name}</DataText>, part],
                    )}
                </h1>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-callout text-label-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1 font-semibold text-label shadow-thumb">
                    <Icon name="map-pin" className="size-4 text-accent" />
                    {cityName("bangalore")}
                  </span>
                  {n > 0 && (
                    <>
                      <span>{t("procedure.metaCount", { n })}</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{t("source.marketQualifier")}</span>
                </p>
              </div>
            </div>
            <Link
              href={`/check-quote#${slug}`}
              className={cx(
                PILL,
                "shrink-0 bg-accent text-accent-fg hover:bg-accent-hover",
              )}
            >
              <Icon name="clipboard" className="size-5" />
              {t("procedure.checkMine")}
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-page px-4 pt-8 pb-20 md:px-6 md:pt-10">
        {/* Three summary panels */}
        <div className="grid gap-5 lg:grid-cols-3">
          <section aria-labelledby="sum-market" className={PANEL}>
            <h2
              id="sum-market"
              className="text-callout font-semibold text-label-2"
            >
              {t("procedure.marketRange")}
            </h2>
            <p className="text-title2 font-extrabold text-label">
              <MoneyRange low={cityLow} high={cityHigh} />
            </p>
            {cityLow !== null && cityHigh !== null && (
              <LakhCaption low={cityLow} high={cityHigh} />
            )}
            <div className="mt-auto">
              <SourceNote
                source="HexaHealth"
                href={sourceUrl || undefined}
                qualifier={t("source.marketQualifier")}
                date={hexahealthDate}
                anchor="market-prices"
                compact
              />
            </div>
          </section>

          <section aria-labelledby="sum-typical" className={PANEL}>
            <h2
              id="sum-typical"
              className="text-callout font-semibold text-label-2"
            >
              {n > 0
                ? t("procedure.typicalAt", { n })
                : t("procedure.typicalLabel")}
            </h2>
            {avgs.length > 0 ? (
              <>
                <p className="text-title2 font-extrabold text-label">
                  <MoneyRange
                    low={Math.min(...avgs)}
                    high={Math.max(...avgs)}
                  />
                </p>
                {mins.length > 0 && (
                  <p className="text-callout text-label-2">
                    {t("procedure.startingFrom", {
                      price: formatINR(Math.min(...mins)),
                    })}
                  </p>
                )}
                <div className="mt-auto">
                  <SourceNote
                    source="HexaHealth"
                    href={sourceUrl || undefined}
                    qualifier={t("source.marketQualifier")}
                    date={hexahealthDate}
                    anchor="market-prices"
                    compact
                  />
                </div>
              </>
            ) : (
              <p className="text-callout text-label-2">
                {t("procedure.noHospitalData")}
              </p>
            )}
          </section>

          <section aria-labelledby="sum-gov" className={PANEL}>
            <h2
              id="sum-gov"
              className="text-callout font-semibold text-label-2"
            >
              {t("procedure.govHeading")}
              {cghsReference?.nabh && ` · ${t("procedure.govTier")}`}
            </h2>
            {cghsReference ? (
              <>
                <dl className="divide-y divide-hairline">
                  {(
                    [
                      ["quote.ward.general", cghsReference.generalWard],
                      ["quote.ward.semiPrivate", cghsReference.semiPrivateWard],
                      ["quote.ward.private", cghsReference.privateWard],
                    ] as const
                  ).map(([key, raw]) => (
                    <div
                      key={key}
                      className="flex items-baseline justify-between gap-3 py-1.5 text-callout"
                    >
                      <dt className="text-label-2">{t(key)}</dt>
                      <dd className="font-semibold text-label">
                        <Money value={parseCghsAmount(raw)} />
                      </dd>
                    </div>
                  ))}
                </dl>
                {gst && (
                  <p className="text-footnote text-label-2">
                    {t(gst === "plus" ? "common.plusGst" : "common.inclGst")}
                  </p>
                )}
                <div className="mt-auto">
                  <SourceNote
                    source={cghsHost}
                    href={cghsUrl}
                    qualifier={t("source.cghs")}
                    date={cghsDate}
                    anchor="govt-rates"
                    compact
                  />
                </div>
              </>
            ) : (
              // No confident match is a real, visible state, never a guessed figure.
              <p className="text-callout text-label-2">
                {t("procedure.noGovPanel")}{" "}
                <InlineLink href="/methodology#govt-rates">
                  {t("procedure.howWeMatch")}
                </InlineLink>
              </p>
            )}
          </section>
        </div>

        <div
          className={cx(
            "mt-10 grid gap-10 lg:mt-12 lg:items-start",
            n > 0 && "lg:grid-cols-[minmax(0,1fr)_22rem]",
          )}
        >
          {n > 0 && (
            <div className="min-w-0">
              {
                // The #hospitals target of the quote result's "See prices at each
                // hospital": tabIndex -1 so Next's hash navigation moves focus here.
                <section
                  id="hospitals"
                  aria-labelledby="hospitals-heading"
                  tabIndex={-1}
                  className="focus:outline-none"
                >
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <h2
                      id="hospitals-heading"
                      className="text-title2 text-label"
                    >
                      {t("procedure.compareHeading", { n })}
                    </h2>
                    {n > 1 && (
                      <SegmentedControl
                        name={`${uid}-sort`}
                        legend={t("procedure.sortLegend")}
                        legendHidden
                        options={[
                          {
                            value: "typical",
                            label: t("procedure.sortTypical"),
                          },
                          { value: "from", label: t("procedure.sortFrom") },
                          { value: "name", label: t("procedure.sortName") },
                        ]}
                        value={sort}
                        onChange={setSort}
                      />
                    )}
                  </div>
                  {scale && (
                    <div
                      aria-hidden="true"
                      className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-footnote text-label-2"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="h-2.5 w-8 rounded-full bg-range-band" />
                        {t("procedure.legendBand")}
                      </span>
                      {gov !== null && (
                        <span className="inline-flex items-center gap-2">
                          <span className="h-4 w-1 rounded-full bg-range-marker" />
                          {t("procedure.legendGov")}
                        </span>
                      )}
                      <span>
                        {t("procedure.legendScale", {
                          low: formatINR(scale.min),
                          high: formatINR(scale.max),
                        })}
                      </span>
                    </div>
                  )}
                  <ul className="mt-4 rounded-card border border-hairline bg-surface px-5 shadow-card md:px-6">
                    {shown.map((h, i) => (
                      <HospitalRow
                        key={`${i}-${h.hospitalName}`}
                        price={h}
                        slug={slug}
                        scale={scale}
                        gov={gov}
                      />
                    ))}
                  </ul>
                  {hidden > 0 && (
                    <button
                      type="button"
                      aria-expanded={more}
                      onClick={() => setMore((m) => !m)}
                      className="mc-press mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-control bg-surface px-5 text-callout font-semibold text-label hover:border-accent"
                    >
                      {more
                        ? t("procedure.showFewer")
                        : t("common.showMore", { n: hidden })}
                      <Icon
                        name="chevron-down"
                        className={cx(
                          "size-4 transition-transform",
                          more && "rotate-180",
                        )}
                      />
                    </button>
                  )}
                  {anyUnlinked && (
                    <p className="mt-4 text-footnote text-label-2">
                      {t("procedure.unlinkedBadgeNote")}
                    </p>
                  )}
                  <SourceNote
                    source="HexaHealth"
                    href={sourceUrl || undefined}
                    qualifier={t("source.marketQualifier")}
                    date={hexahealthDate}
                    anchor="market-prices"
                  />
                </section>
              }
            </div>
          )}

          {/* Right rail */}
          <aside
            className={cx(
              "flex flex-col gap-5",
              n === 0 && "md:grid md:grid-cols-2 lg:grid-cols-3",
            )}
          >
            <div className="on-inverse flex flex-col gap-3 rounded-card p-6">
              <h2 className="font-display text-title3 text-label">
                {t("procedure.railQuoteTitle")}
              </h2>
              <p className="text-callout">{t("procedure.railQuoteBody")}</p>
              <Link
                href={`/check-quote#${slug}`}
                className={cx(
                  PILL,
                  "mt-1 bg-highlight text-highlight-fg hover:opacity-90",
                )}
              >
                {t("procedure.checkMineShort")}
              </Link>
              <PrivacyNote>{t("home.actionPrivate")}</PrivacyNote>
            </div>

            <section
              aria-labelledby="ask-heading"
              className="rounded-card border border-hairline bg-surface p-6"
            >
              <h2
                id="ask-heading"
                className="font-display text-title3 text-label"
              >
                {t("procedure.askHeading")}
              </h2>
              <ul className="mt-3 space-y-3 text-callout text-label">
                {dict.quote.askList.map((q) => (
                  <li key={q} className="flex items-start gap-2.5">
                    <Icon
                      name="check"
                      className="mt-1 size-4 shrink-0 text-accent"
                    />
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 rounded-control bg-highlight-soft p-3.5 text-footnote text-label">
                {t("quote.rights")}
              </p>
            </section>

            <div className="rounded-card border border-hairline bg-surface-2 p-6">
              <h2 className="font-display text-headline text-label">
                {t("procedure.railShareTitle")}
              </h2>
              <p className="mt-1 text-callout text-label-2">
                {t("home.shareBody")}
              </p>
              <Link
                href="/share-bill"
                className="mt-2 inline-flex min-h-11 items-center gap-1 text-callout font-semibold text-accent underline-offset-4 hover:underline"
              >
                {t("procedure.railShareLink")} <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div
              className={cx(
                "text-footnote text-label-2",
                n === 0 && "md:col-span-full",
              )}
            >
              <p>
                <strong className="font-semibold text-label">
                  {t("procedure.cghsAbout")}
                </strong>{" "}
                {t("quote.cghsExplain")}
              </p>
              {cghsReference && (
                <p className="mt-2">
                  {t("procedure.matchedLine")}{" "}
                  <DataText>{cghsReference.name}</DataText> (
                  {cghsReference.code})
                </p>
              )}
            </div>
          </aside>
        </div>

        <PageNotes anchor="market-prices">
          <p>{t("procedure.footerNote")}</p>
        </PageNotes>
      </div>
    </>
  );
}
